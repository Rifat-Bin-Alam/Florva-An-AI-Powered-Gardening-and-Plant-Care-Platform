import mongoose, { type ClientSession, type Types } from 'mongoose';
import { env } from '../../config/environment.js';
import { AppError } from '../../utils/appError.js';
import { Product } from '../product/product.model.js';
import { InvoiceService } from '../invoice/invoice.service.js';
import type { IUserDocument } from '../user/user.interface.js';
import { Order } from './order.model.js';
import {
  CUSTOMER_CANCELLATION_REASONS,
  type CancelOrderPayload,
  type CreateOrderPayload,
  type IOrderItem,
  type OrderStatus,
  type PaymentMethod,
} from './order.interface.js';

const ALLOWED_PAYMENTS: readonly PaymentMethod[] = [
  'Cash on Delivery',
  'Online Payment (Stripe)',
];

const normalizePaymentMethod = (raw?: string): PaymentMethod => {
  const cleaned = (raw || 'Cash on Delivery').trim();
  if (cleaned === 'Cash on Delivery' || cleaned === 'COD') {
    return 'Cash on Delivery';
  }
  if (
    cleaned === 'Online Payment (Stripe)' ||
    cleaned === 'Online Payment' ||
    cleaned === 'Stripe'
  ) {
    return 'Online Payment (Stripe)';
  }
  throw new AppError(
    'Unsupported payment method. Please select Cash on Delivery (COD) or Online Payment (Stripe).',
    400
  );
};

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
  const { items, shippingAddress } = payload;
  const paymentMethod = normalizePaymentMethod(payload.paymentMethod);

  if (!ALLOWED_PAYMENTS.includes(paymentMethod)) {
    throw new AppError(
      'Unsupported payment method. Please select Cash on Delivery (COD) or Online Payment (Stripe).',
      400
    );
  }

  // Reject Stripe orders upfront before touching stock or creating an order
  if (paymentMethod === 'Online Payment (Stripe)' && !env.isStripeConfigured) {
    throw new AppError(
      'Stripe Test Mode is not configured yet. Please set a valid STRIPE_SECRET_KEY in backend/.env and restart the backend server.',
      503
    );
  }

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

  // Merge duplicate product lines so combined quantity is validated together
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

      // Both COD and Online Payment (Stripe) ALWAYS start as unpaid.
      // Stripe orders become paid ONLY after verified backend API / webhook confirmation.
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
        paymentMethod,
        paymentStatus: 'unpaid' as const,
        orderStatus: 'pending' as const,
        stripeSessionId: '',
        stripePaymentIntentId: '',
        paidAt: null,
        confirmedAt: null,
        completedAt: null,
        deliveredAt: null,
        stockDeducted: true,
        stockRestored: false,
        cancellationReason: '',
        cancellationCustomReason: '',
        cancelledBy: null,
        cancelledByRole: '' as const,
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

  let order;
  if (supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        order = await executeOrderPlacement(session);
      });
    } finally {
      await session.endSession();
    }
  } else {
    order = await executeOrderPlacement(null);
  }

  // Generate persistent unique invoice code immediately after order creation
  const invoice = await InvoiceService.ensureOrderInvoice(order!._id);
  order!.invoiceId = invoice._id;
  order!.invoiceCode = invoice.invoiceCode;

  return order!;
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
  payload?: CancelOrderPayload | string
) => {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format', 400);
  }

  const existing = await Order.findById(orderId);
  if (!existing) {
    throw new AppError('Order not found', 404);
  }

  const isCustomerOwner =
    user.role === 'customer' &&
    existing.customer.toString() === user._id.toString();
  const isInvolvedGardener =
    user.role === 'gardener' &&
    existing.items.some(
      (item) => item.gardener.toString() === user._id.toString()
    );

  if (!isCustomerOwner && !isInvolvedGardener) {
    throw new AppError(
      'Access denied: Only the customer or involved shop gardener can cancel this order.',
      403
    );
  }

  if (existing.orderStatus === 'cancelled' || existing.stockRestored) {
    throw new AppError(
      'Order is already cancelled and its inventory has already been restored.',
      409
    );
  }

  if (['completed', 'delivered', 'refunded'].includes(existing.orderStatus)) {
    throw new AppError(
      `Orders with status "${existing.orderStatus}" cannot be cancelled.`,
      400
    );
  }

  // Customers may ONLY cancel orders while the status is Pending
  if (isCustomerOwner && existing.orderStatus !== 'pending') {
    throw new AppError(
      'Customers can only cancel orders while the status is Pending.',
      400
    );
  }

  // Normalize & validate cancellation reason and optional custom explanation
  const normalizedPayload: CancelOrderPayload =
    typeof payload === 'string' ? { reason: payload } : payload || {};
  const rawReason =
    typeof normalizedPayload.reason === 'string'
      ? normalizedPayload.reason.trim()
      : '';
  const rawCustomReason =
    typeof normalizedPayload.customReason === 'string'
      ? normalizedPayload.customReason.trim()
      : '';

  let finalReason = '';
  let finalCustomReason = '';

  if (isCustomerOwner) {
    if (
      !rawReason ||
      !(CUSTOMER_CANCELLATION_REASONS as readonly string[]).includes(rawReason)
    ) {
      throw new AppError(
        'Please select a valid cancellation reason before cancelling your order.',
        400
      );
    }

    if (rawReason === 'Other') {
      if (rawCustomReason.length < 3) {
        throw new AppError(
          'Please provide a custom explanation (at least 3 characters) when selecting "Other".',
          400
        );
      }
      if (rawCustomReason.length > 500) {
        throw new AppError(
          'Custom cancellation explanation must be 500 characters or fewer.',
          400
        );
      }
      finalCustomReason = rawCustomReason;
    }

    finalReason = rawReason;
  } else {
    finalReason = rawReason || 'Cancelled by nursery staff';
    if (rawCustomReason.length > 500) {
      throw new AppError(
        'Custom cancellation explanation must be 500 characters or fewer.',
        400
      );
    }
    finalCustomReason = rawCustomReason;
  }

  const allowedStatuses: OrderStatus[] = isCustomerOwner
    ? ['pending']
    : ['pending', 'confirmed'];

  const runCancel = async (session: ClientSession | null) => {
    const updateFields: Record<string, unknown> = {
      orderStatus: 'cancelled',
      cancelledAt: new Date(),
      cancellationReason: finalReason,
      cancellationCustomReason: finalCustomReason,
      cancelledBy: user._id,
      cancelledByRole: user.role,
    };

    if (existing.stockDeducted) {
      updateFields.stockRestored = true;
      updateFields.stockRestoredAt = new Date();
    }

    // Never falsely mark a paid order as refunded during cancellation —
    // refunds must go through the explicit refundOrder workflow.
    if (
      existing.paymentStatus === 'pending' ||
      existing.paymentStatus === 'unpaid' ||
      existing.paymentStatus === 'failed'
    ) {
      updateFields.paymentStatus = 'cancelled';
    }

    const options = session ? { new: true, session } : { new: true };

    const updatedOrder = await Order.findOneAndUpdate(
      {
        _id: orderId,
        orderStatus: { $in: allowedStatuses },
        stockRestored: false,
      },
      { $set: updateFields },
      options
    );

    if (!updatedOrder) {
      throw new AppError(
        'Order can no longer be cancelled because its status changed or it was already cancelled.',
        409
      );
    }

    if (updatedOrder.stockDeducted) {
      for (const item of updatedOrder.items) {
        await restoreProductStock(item.product, item.quantity, session);
      }
    }

    return updatedOrder;
  };

  let order;
  if (supportsTransactions()) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        order = await runCancel(session);
      });
    } finally {
      await session.endSession();
    }
  } else {
    order = await runCancel(null);
  }

  await InvoiceService.syncOrderInvoice(order!);
  return order!;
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

  await InvoiceService.syncOrderInvoice(updatedOrder);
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

  const currentStatus = order.orderStatus;
  const updateFields: Record<string, unknown> = {
    orderStatus: requestedStatus as OrderStatus,
  };
  const tsField = ORDER_STATUS_TIMESTAMP_FIELD[requestedStatus];
  if (tsField && !order[tsField]) {
    updateFields[tsField] = new Date();
  }

  // Only Cash on Delivery marks itself paid upon delivery.
  // Confirming a COD order does NOT mark it paid.
  // Online Payment (Stripe) orders are paid strictly through verified Stripe confirmation.
  if (
    requestedStatus === 'delivered' &&
    order.paymentMethod === 'Cash on Delivery' &&
    order.paymentStatus !== 'paid'
  ) {
    updateFields.paymentStatus = 'paid';
    updateFields.paidAt = new Date();
  }

  // Atomic transition prevents simultaneous cancel & confirm from both succeeding
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: orderId,
      orderStatus: currentStatus,
    },
    { $set: updateFields },
    { new: true }
  );

  if (!updatedOrder) {
    throw new AppError(
      'Order status changed concurrently (for example, it may have been cancelled). Please refresh and try again.',
      409
    );
  }

  await InvoiceService.syncOrderInvoice(updatedOrder);
  return updatedOrder;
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
