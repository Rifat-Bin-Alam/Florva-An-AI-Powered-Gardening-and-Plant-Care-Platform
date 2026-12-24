import mongoose, { type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { Order } from '../order/order.model.js';
import type { IOrderDocument } from '../order/order.interface.js';
import { ServiceBooking } from '../service-booking/service-booking.model.js';
import type { IServiceBookingDocument } from '../service-booking/service-booking.interface.js';
import { User } from '../user/user.model.js';
import type { IUserDocument } from '../user/user.interface.js';
import { generateNextInvoiceCode } from './counter.model.js';
import { Invoice } from './invoice.model.js';
import type { IInvoiceDocument } from './invoice.interface.js';

const PLATFORM_NAME = 'Florva — Botanical Plant Care & Gardening Platform';

/**
 * Idempotently create (or return existing) invoice for a product Order.
 * Uses only trusted database records for pricing, items, and contact details.
 */
const ensureOrderInvoice = async (
  orderId: string | Types.ObjectId
): Promise<IInvoiceDocument> => {
  const existing = await Invoice.findOne({ order: orderId });
  if (existing) {
    return existing;
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError('Order not found for invoice generation.', 404);
  }

  const customer = await User.findById(order.customer).select('name email phone');

  const items = order.items.map((item) => ({
    name: item.name,
    description: `${item.category} specimen`,
    quantity: item.quantity,
    unitPrice: item.price,
    lineTotal: item.price * item.quantity,
  }));

  const addr = order.shippingAddress;
  const formattedAddress = [addr.street, addr.city, addr.postalCode]
    .filter(Boolean)
    .join(', ');

  const invoiceCode = await generateNextInvoiceCode();

  try {
    const invoice = await Invoice.create({
      invoiceCode,
      targetType: 'order',
      order: order._id,
      booking: null,
      referenceNumber: order.orderNumber,
      customer: order.customer,
      gardener: null,
      platformName: PLATFORM_NAME,
      issuedAt: order.createdAt || new Date(),
      customerSnapshot: {
        name: addr.fullName || customer?.name || 'Customer',
        email: customer?.email || '',
        phone: addr.phone || customer?.phone || '',
        address: formattedAddress,
      },
      gardenerSnapshot: null,
      items,
      subtotal: order.subtotal,
      deliveryFee: order.shippingFee,
      totalAmount: order.totalAmount,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.orderStatus,
      stripeSessionId: order.stripeSessionId || '',
      stripePaymentIntentId: order.stripePaymentIntentId || '',
      paidAt: order.paidAt || null,
    });

    await Order.updateOne(
      { _id: order._id },
      { $set: { invoiceId: invoice._id, invoiceCode: invoice.invoiceCode } }
    );

    return invoice;
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr.code === 11000) {
      const winner = await Invoice.findOne({ order: order._id });
      if (winner) return winner;
    }
    throw err;
  }
};

/**
 * Idempotently create (or return existing) invoice for a Gardening Service Booking.
 */
const ensureBookingInvoice = async (
  bookingId: string | Types.ObjectId
): Promise<IInvoiceDocument> => {
  const existing = await Invoice.findOne({ booking: bookingId });
  if (existing) {
    return existing;
  }

  const booking = await ServiceBooking.findById(bookingId).populate(
    'service',
    'name category description estimatedDuration'
  );
  if (!booking) {
    throw new AppError('Service booking not found for invoice generation.', 404);
  }

  const [customer, gardener] = await Promise.all([
    User.findById(booking.customer).select('name email phone'),
    User.findById(booking.gardener).select(
      'name email phone specialty shopInfo.shopName'
    ),
  ]);

  const serviceDoc = booking.service as unknown as {
    description?: string;
    category?: string;
    estimatedDuration?: string;
  } | null;

  const descriptionParts = [
    serviceDoc?.category,
    booking.serviceDuration || serviceDoc?.estimatedDuration,
    `Scheduled: ${new Date(booking.preferredDate).toLocaleDateString()} at ${booking.preferredTime}`,
  ].filter(Boolean);

  const invoiceCode = await generateNextInvoiceCode();

  try {
    const invoice = await Invoice.create({
      invoiceCode,
      targetType: 'booking',
      order: null,
      booking: booking._id,
      referenceNumber: booking.bookingNumber,
      customer: booking.customer,
      gardener: booking.gardener,
      platformName: PLATFORM_NAME,
      issuedAt: booking.createdAt || new Date(),
      customerSnapshot: {
        name: customer?.name || 'Customer',
        email: customer?.email || '',
        phone: customer?.phone || '',
        address: booking.serviceAddress || '',
      },
      gardenerSnapshot: gardener
        ? {
            name: gardener.name || '',
            email: gardener.email || '',
            phone: gardener.phone || '',
            shopName: gardener.shopInfo?.shopName || '',
            specialty: gardener.specialty || '',
          }
        : null,
      items: [
        {
          name: booking.serviceName,
          description: descriptionParts.join(' • '),
          quantity: 1,
          unitPrice: booking.servicePrice,
          lineTotal: booking.servicePrice,
        },
      ],
      subtotal: booking.servicePrice,
      deliveryFee: 0,
      totalAmount: booking.servicePrice,
      paymentMethod: booking.paymentMethod || 'Online Payment (Stripe)',
      paymentStatus: booking.paymentStatus || 'unpaid',
      fulfillmentStatus: booking.status,
      stripeSessionId: booking.stripeSessionId || '',
      stripePaymentIntentId: booking.stripePaymentIntentId || '',
      paidAt: booking.paidAt || null,
    });

    await ServiceBooking.updateOne(
      { _id: booking._id },
      { $set: { invoiceId: invoice._id, invoiceCode: invoice.invoiceCode } }
    );

    return invoice;
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr.code === 11000) {
      const winner = await Invoice.findOne({ booking: booking._id });
      if (winner) return winner;
    }
    throw err;
  }
};

/**
 * Sync status & payment references on an Order's invoice (never mutates prices or invoiceCode).
 */
const syncOrderInvoice = async (order: IOrderDocument): Promise<void> => {
  await Invoice.updateOne(
    { order: order._id },
    {
      $set: {
        paymentStatus: order.paymentStatus,
        fulfillmentStatus: order.orderStatus,
        stripeSessionId: order.stripeSessionId || '',
        stripePaymentIntentId: order.stripePaymentIntentId || '',
        paidAt: order.paidAt || null,
      },
    }
  );
};

/**
 * Sync status & payment references on a Service Booking's invoice.
 */
const syncBookingInvoice = async (
  booking: IServiceBookingDocument
): Promise<void> => {
  await Invoice.updateOne(
    { booking: booking._id },
    {
      $set: {
        paymentStatus: booking.paymentStatus,
        fulfillmentStatus: booking.status,
        stripeSessionId: booking.stripeSessionId || '',
        stripePaymentIntentId: booking.stripePaymentIntentId || '',
        paidAt: booking.paidAt || null,
      },
    }
  );
};

const assertInvoiceAccess = async (
  invoice: IInvoiceDocument,
  user: IUserDocument
): Promise<void> => {
  if (user.role === 'admin') return;

  const userId = user._id.toString();
  if (user.role === 'customer' && invoice.customer.toString() === userId) {
    return;
  }

  if (user.role === 'gardener') {
    if (invoice.targetType === 'booking' && invoice.gardener) {
      if (invoice.gardener.toString() === userId) return;
    }
    // Allow a gardener to view a product order invoice only if their products are in that order
    if (invoice.targetType === 'order' && invoice.order) {
      const involved = await Order.exists({
        _id: invoice.order,
        'items.gardener': user._id,
      });
      if (involved) return;
    }
  }

  throw new AppError(
    'Access denied: You are not authorized to view this invoice.',
    403
  );
};

const getCustomerInvoices = async (
  customerId: Types.ObjectId,
  targetType?: string
) => {
  const filter: Record<string, unknown> = { customer: customerId };
  if (targetType === 'order' || targetType === 'booking') {
    filter.targetType = targetType;
  }
  return Invoice.find(filter).sort({ issuedAt: -1 });
};

const getGardenerInvoices = async (gardenerId: Types.ObjectId) => {
  return Invoice.find({
    targetType: 'booking',
    gardener: gardenerId,
  }).sort({ issuedAt: -1 });
};

const getAdminInvoices = async (targetType?: string) => {
  const filter: Record<string, unknown> = {};
  if (targetType === 'order' || targetType === 'booking') {
    filter.targetType = targetType;
  }
  return Invoice.find(filter).sort({ issuedAt: -1 });
};

const getInvoiceByIdOrCode = async (
  idOrCode: string,
  user: IUserDocument
): Promise<IInvoiceDocument> => {
  let invoice: IInvoiceDocument | null = null;
  if (mongoose.Types.ObjectId.isValid(idOrCode)) {
    invoice = await Invoice.findById(idOrCode);
  }
  if (!invoice) {
    invoice = await Invoice.findOne({ invoiceCode: idOrCode });
  }
  if (!invoice) {
    throw new AppError('Invoice not found.', 404);
  }
  await assertInvoiceAccess(invoice, user);
  return invoice;
};

const getInvoiceByOrderId = async (
  orderId: string,
  user: IUserDocument
): Promise<IInvoiceDocument> => {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format.', 400);
  }
  const invoice = await ensureOrderInvoice(orderId);
  await assertInvoiceAccess(invoice, user);
  return invoice;
};

const getInvoiceByBookingId = async (
  bookingId: string,
  user: IUserDocument
): Promise<IInvoiceDocument> => {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError('Invalid booking ID format.', 400);
  }
  const invoice = await ensureBookingInvoice(bookingId);
  await assertInvoiceAccess(invoice, user);
  return invoice;
};

export const InvoiceService = {
  ensureOrderInvoice,
  ensureBookingInvoice,
  syncOrderInvoice,
  syncBookingInvoice,
  getCustomerInvoices,
  getGardenerInvoices,
  getAdminInvoices,
  getInvoiceByIdOrCode,
  getInvoiceByOrderId,
  getInvoiceByBookingId,
};
