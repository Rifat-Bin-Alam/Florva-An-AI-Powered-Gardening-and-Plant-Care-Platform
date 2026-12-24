import mongoose, { type ClientSession, type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { Product } from '../product/product.model.js';
import type { IUserDocument } from '../user/user.interface.js';
import { Order } from './order.model.js';
import type {
  CreateOrderPayload,
  IOrderItem,
  OrderStatus,
  PaymentMethod,
} from './order.interface.js';

const ALLOWED_PAYMENTS: readonly PaymentMethod[] = [
  'Cash on Delivery',
  'bKash',
  'Nagad',
  'Card',
];

const NEXT_ORDER_STATUS: Record<string, OrderStatus> = {
  pending: 'confirmed',
  confirmed: 'completed',
  completed: 'delivered',
};

const ORDER_STATUS_TIMESTAMP_FIELD: Record<
  string,
  'confirmedAt' | 'completedAt' | 'deliveredAt'
> = {
  confirmed: 'confirmedAt',
  completed: 'completedAt',
  delivered: 'deliveredAt',
};

/**
 * Replica sets / sharded clusters support multi-document transactions.
 * Standalone local MongoDB uses atomic conditional updates + compensating rollback.
 */
const supportsTransactions = (): boolean => {
  try {
    const client = mongoose.connection.getClient() as {
      topology?: { description?: { type?: string } };
    };
    const topologyType = client?.topology?.description?.type || '';
    return topologyType.includes('ReplicaSet') || topologyType === 'Sharded';
  } catch {
    return false;
  }
};

const restoreProductStock = async (
  productId: Types.ObjectId,
  quantity: number,
  session: ClientSession | null = null
) => {
  const options = session ? { new: true, session } : { new: true };

  return Product.findOneAndUpdate(
    { _id: productId },
    [
      {
        $set: {
          stock: { $add: ['$stock', quantity] },
          inStock: {
            $cond: [{ $eq: ['$status', 'discontinued'] }, false, true],
          },
          status: {
            $cond: [
              { $eq: ['$status', 'discontinued'] },
              'discontinued',
              'in_stock',
            ],
          },
        },
      },
    ],
    options
  );
};

const deductProductStockAtomically = async (
  productId: string,
  quantity: number,
  session: ClientSession | null = null
) => {
  const options = session ? { new: true, session } : { new: true };

  return Product.findOneAndUpdate(
    {
      _id: productId,
      status: 'in_stock',
      inStock: true,
      stock: { $gte: quantity },
    },
    [
      {
        $set: {
          stock: { $subtract: ['$stock', quantity] },
          inStock: { $gt: [{ $subtract: ['$stock', quantity] }, 0] },
          status: {
            $cond: [
              { $gt: [{ $subtract: ['$stock', quantity] }, 0] },
              'in_stock',
              'out_of_stock',
            ],
          },
        },
      },
    ],
    options
  );
};

const rollbackDeductedItems = async (
  deductedItems: Array<{ product: Types.ObjectId; quantity: number }>
): Promise<void> => {
  for (const item of deductedItems) {
    try {
      await restoreProductStock(item.product, item.quantity);
    } catch (rollbackErr) {
      const msg =
        rollbackErr instanceof Error ? rollbackErr.message : 'Unknown error';
      console.error(
        `Failed to rollback stock for product ${item.product}:`,
        msg
      );
    }
  }
};

const createOrder = async (
  customerId: Types.ObjectId,
  payload: CreateOrderPayload
) => {
  const {
    items,
    shippingAddress,
    paymentMethod = 'Cash on Delivery',
    simulatePaymentFailure,
  } = payload;

  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError('Your order must include at least one product.', 400);
  }

  if (
    !shippingAddress ||
    !shippingAddress.fullName?.trim() ||
    !shippingAddress.phone?.trim() ||
    !shippingAddress.street?.trim() ||
    !shippingAddress.city?.trim()
  ) {
    throw new AppError(
      'Please provide complete delivery details (full name, phone, street, and city).',
      400
    );
  }

  if (!ALLOWED_PAYMENTS.includes(paymentMethod as PaymentMethod)) {
    throw new AppError('Unsupported payment method selected.', 400);
  }

  // Merge duplicate product lines so combined quantity is checked against stock
  const mergedQuantities = new Map<string, number>();
  for (const rawItem of items) {
    const productId = rawItem?.productId || rawItem?.product;
    const qty = Number(rawItem?.quantity);

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      throw new AppError(
        'One or more products have an invalid product ID.',
        400
      );
    }

    if (!Number.isInteger(qty) || qty < 1) {
      throw new AppError(
        'Product quantity must be a whole number of at least 1.',
        400
      );
    }

    const key = String(productId);
    mergedQuantities.set(key, (mergedQuantities.get(key) || 0) + qty);
  }

  if (simulatePaymentFailure === true) {
    throw new AppError(
      'Payment authorization failed. No stock was deducted and no order was created.',
      402
    );
  }

  const executeOrderPlacement = async (session: ClientSession | null) => {
    const deductedItems: Array<{ product: Types.ObjectId; quantity: number }> =
      [];
    const orderItems: IOrderItem[] = [];
    let subtotal = 0;

    try {
      for (const [productId, quantity] of mergedQuantities.entries()) {
        const updatedProduct = await deductProductStockAtomically(
          productId,
          quantity,
          session
        );

        if (!updatedProduct) {
          const current = await Product.findById(productId).select(
            'name stock status inStock'
          );

          if (!current) {
            throw new AppError(
              'One of the selected products no longer exists.',
              404
            );
          }
          if (
            !current.inStock ||
            current.status !== 'in_stock' ||
            current.stock <= 0
          ) {
            throw new AppError(
              `"${current.name}" is currently out of stock or unavailable.`,
              400
            );
          }
          throw new AppError(
            `Insufficient stock for "${current.name}". Requested ${quantity}, but only ${current.stock} available.`,
            400
          );
        }

        deductedItems.push({ product: updatedProduct._id, quantity });
        const linePrice = Number(updatedProduct.price);
        subtotal += linePrice * quantity;

        orderItems.push({
          product: updatedProduct._id,
          gardener: updatedProduct.gardener,
          name: updatedProduct.name,
          image: updatedProduct.image,
          category: updatedProduct.category,
          price: linePrice,
          quantity,
        });
      }

      const shippingFee = subtotal >= 2500 ? 0 : 80;
      const totalAmount = subtotal + shippingFee;
      const orderNumber = `FLV-${Date.now().toString().slice(-6)}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;
      const isPrepaid = paymentMethod !== 'Cash on Delivery';

      const orderPayload = {
        orderNumber,
        customer: customerId,
        items: orderItems,
        subtotal,
        shippingFee,
        totalAmount,
        shippingAddress: {
          fullName: shippingAddress.fullName!.trim(),
          phone: shippingAddress.phone!.trim(),
          street: shippingAddress.street!.trim(),
          city: shippingAddress.city!.trim(),
          postalCode: shippingAddress.postalCode
            ? shippingAddress.postalCode.trim()
            : '',
        },
        paymentMethod: paymentMethod as PaymentMethod,
        paymentStatus: isPrepaid ? 'paid' : 'pending',
        orderStatus: 'pending',
        confirmedAt: null,
        completedAt: null,
        deliveredAt: null,
        stockDeducted: true,
        stockRestored: false,
      };

      if (session) {
        const [created] = await Order.create([orderPayload], { session });
        return created;
      }
      return Order.create(orderPayload);
    } catch (err) {
      if (!session && deductedItems.length > 0) {
        await rollbackDeductedItems(deductedItems);
      }
      throw err;
    }
  };

  if (supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      let createdOrder;
      await session.withTransaction(async () => {
        createdOrder = await executeOrderPlacement(session);
      });
      return createdOrder!;
    } finally {
      await session.endSession();
    }
  }

  return executeOrderPlacement(null);
};

const getCustomerOrders = async (customerId: Types.ObjectId) => {
  return Order.find({ customer: customerId }).sort({ createdAt: -1 });
};

const getPlatformOrShopOrders = async (user: IUserDocument, status?: string) => {
  const filter: Record<string, unknown> = {};

  if (user.role === 'gardener') {
    filter['items.gardener'] = user._id;
  }

  if (status && status !== 'all') {
    filter.orderStatus = status;
  }

  const orders = await Order.find(filter)
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 })
    .lean();

  if (user.role !== 'gardener') {
    return orders;
  }

  // Gardeners only see items belonging to their own shop
  return orders.map((ord) => {
    const shopItems = (ord.items || []).filter(
      (item) => item.gardener.toString() === user._id.toString()
    );
    const shopSubtotal = shopItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    return {
      ...ord,
      items: shopItems,
      shopSubtotal,
    };
  });
};

const getOrderById = async (orderId: string, user: IUserDocument) => {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format', 400);
  }

  const order = await Order.findById(orderId).populate(
    'customer',
    'name email phone'
  );
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  const customerRef = order.customer as unknown as { _id: Types.ObjectId };
  const isOwner = customerRef._id.toString() === user._id.toString();
  const isAdmin = user.role === 'admin';
  const isInvolvedGardener =
    user.role === 'gardener' &&
    order.items.some((item) => item.gardener.toString() === user._id.toString());

  if (!isOwner && !isAdmin && !isInvolvedGardener) {
    throw new AppError('Access denied to this order', 403);
  }

  const orderObj = order.toObject() as unknown as Record<string, unknown>;
  if (isInvolvedGardener) {
    const shopItems = order.items.filter(
      (item) => item.gardener.toString() === user._id.toString()
    );
    orderObj.items = shopItems;
    orderObj.shopSubtotal = shopItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
  }

  return orderObj;
};

const cancelOrder = async (
  orderId: string,
  user: IUserDocument,
  reason?: string
) => {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format', 400);
  }

  const existing = await Order.findById(orderId);
  if (!existing) {
    throw new AppError('Order not found', 404);
  }

  const isOwner = existing.customer.toString() === user._id.toString();
  const isInvolvedGardener =
    user.role === 'gardener' &&
    existing.items.some(
      (item) => item.gardener.toString() === user._id.toString()
    );

  if (!isOwner && !isInvolvedGardener) {
    throw new AppError(
      'Access denied: Only the customer or involved shop gardener can cancel this order.',
      403
    );
  }

  if (existing.orderStatus === 'cancelled' || existing.stockRestored) {
    throw new AppError(
      'Order is already cancelled and its inventory has already been restored.',
      400
    );
  }

  if (['completed', 'delivered', 'refunded'].includes(existing.orderStatus)) {
    throw new AppError(
      `Orders with status "${existing.orderStatus}" cannot be cancelled.`,
      400
    );
  }

  const runCancel = async (session: ClientSession | null) => {
    const updateFields: Record<string, unknown> = {
      orderStatus: 'cancelled',
      cancelledAt: new Date(),
      cancellationReason: reason?.trim() || 'Cancelled by user',
    };

    if (existing.stockDeducted) {
      updateFields.stockRestored = true;
      updateFields.stockRestoredAt = new Date();
    }

    if (existing.paymentStatus === 'paid') {
      updateFields.paymentStatus = 'refunded';
      updateFields.refundedAt = new Date();
    }

    const options = session ? { new: true, session } : { new: true };

    // Atomic guard ensures concurrent cancel calls cannot restore stock twice
    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: orderId,
        orderStatus: { $in: ['pending', 'confirmed'] },
        stockRestored: false,
      },
      { $set: updateFields },
      options
    );

    if (!updatedOrder) {
      throw new AppError(
        'Order has already been cancelled or cannot be cancelled in its current state.',
        400
      );
    }

    if (updatedOrder.stockDeducted) {
      for (const item of updatedOrder.items) {
        await restoreProductStock(item.product, item.quantity, session);
      }
    }

    return updatedOrder;
  };

  if (supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      let updatedOrder;
      await session.withTransaction(async () => {
        updatedOrder = await runCancel(session);
      });
      return updatedOrder!;
    } finally {
      await session.endSession();
    }
  }

  return runCancel(null);
};

const refundOrder = async (orderId: string, user: IUserDocument) => {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format', 400);
  }

  const existing = await Order.findById(orderId);
  if (!existing) {
    throw new AppError('Order not found', 404);
  }

  if (
    user.role === 'gardener' &&
    !existing.items.some(
      (item) => item.gardener.toString() === user._id.toString()
    )
  ) {
    throw new AppError('Access denied to refund this order', 403);
  }

  if (
    existing.orderStatus === 'refunded' ||
    existing.paymentStatus === 'refunded'
  ) {
    throw new AppError('This order has already been refunded.', 400);
  }

  if (existing.paymentStatus !== 'paid') {
    throw new AppError('Only paid orders can be refunded.', 400);
  }

  const shouldRestoreStock = existing.stockDeducted && !existing.stockRestored;

  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: orderId,
      paymentStatus: 'paid',
      orderStatus: { $ne: 'refunded' },
    },
    {
      $set: {
        orderStatus: 'refunded',
        paymentStatus: 'refunded',
        refundedAt: new Date(),
        ...(shouldRestoreStock
          ? { stockRestored: true, stockRestoredAt: new Date() }
          : {}),
      },
    },
    { new: true }
  );

  if (!updatedOrder) {
    throw new AppError(
      'Order could not be refunded or was already refunded.',
      400
    );
  }

  if (shouldRestoreStock) {
    for (const item of updatedOrder.items) {
      await restoreProductStock(item.product, item.quantity);
    }
  }

  return { order: updatedOrder, shouldRestoreStock };
};

const updateOrderStatus = async (
  orderId: string,
  user: IUserDocument,
  status?: string
) => {
  const requestedStatus =
    typeof status === 'string' ? status.trim().toLowerCase() : '';

  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format', 400);
  }

  if (!['confirmed', 'completed', 'delivered'].includes(requestedStatus)) {
    throw new AppError(
      'Invalid order status. Allowed progression targets: confirmed, completed, delivered.',
      400
    );
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (
    user.role === 'gardener' &&
    !order.items.some((item) => item.gardener.toString() === user._id.toString())
  ) {
    throw new AppError('Access denied to update this order', 403);
  }

  if (['delivered', 'cancelled', 'refunded'].includes(order.orderStatus)) {
    throw new AppError(
      `Orders with status "${order.orderStatus}" cannot be advanced further.`,
      400
    );
  }

  const expectedNext = NEXT_ORDER_STATUS[order.orderStatus];
  if (!expectedNext || expectedNext !== requestedStatus) {
    throw new AppError(
      expectedNext
        ? `Invalid transition from "${order.orderStatus}" to "${requestedStatus}". Next allowed status is "${expectedNext}".`
        : `Order in status "${order.orderStatus}" cannot transition to "${requestedStatus}".`,
      400
    );
  }

  order.orderStatus = requestedStatus as OrderStatus;
  const tsField = ORDER_STATUS_TIMESTAMP_FIELD[requestedStatus];
  if (tsField && !order[tsField]) {
    order[tsField] = new Date();
  }

  if (
    requestedStatus === 'delivered' &&
    order.paymentMethod === 'Cash on Delivery'
  ) {
    order.paymentStatus = 'paid';
  }

  await order.save();
  return order;
};

export const OrderService = {
  createOrder,
  getCustomerOrders,
  getPlatformOrShopOrders,
  getOrderById,
  cancelOrder,
  refundOrder,
  updateOrderStatus,
};
