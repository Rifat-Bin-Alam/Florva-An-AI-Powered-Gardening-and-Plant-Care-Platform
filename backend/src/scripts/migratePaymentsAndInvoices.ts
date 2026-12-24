import mongoose from 'mongoose';
import { env } from '../config/environment.js';
import { Order } from '../modules/order/order.model.js';
import '../modules/gardening-service/gardening-service.model.js';
import { ServiceBooking } from '../modules/service-booking/service-booking.model.js';
import { InvoiceService } from '../modules/invoice/invoice.service.js';

/**
 * Safe, idempotent migration script for existing `florva` database records.
 * - Never deletes documents or drops collections.
 * - Backfills payment & statusHistory defaults on existing bookings.
 * - Ensures every existing Order and ServiceBooking has a unique persistent Invoice.
 */
const runMigration = async (): Promise<void> => {
  await mongoose.connect(env.databaseUrl);
  console.log(`Connected to ${mongoose.connection.name} for safe migration...`);

  // 1. Backfill orders (missing Stripe/invoice fields only)
  const orders = await Order.find({});
  let orderInvoicesCreated = 0;
  for (const order of orders) {
    let dirty = false;
    if (order.stripeSessionId === undefined) {
      order.stripeSessionId = '';
      dirty = true;
    }
    if (order.stripePaymentIntentId === undefined) {
      order.stripePaymentIntentId = '';
      dirty = true;
    }
    if (order.paidAt === undefined) {
      order.paidAt = order.paymentStatus === 'paid' ? order.updatedAt || order.createdAt || new Date() : null;
      dirty = true;
    }
    if (order.cancellationCustomReason === undefined) {
      order.cancellationCustomReason = '';
      dirty = true;
    }
    if (order.cancelledBy === undefined) {
      order.cancelledBy = null;
      dirty = true;
    }
    if (order.cancelledByRole === undefined) {
      order.cancelledByRole = '';
      dirty = true;
    }
    if (dirty) {
      await order.save({ validateModifiedOnly: true });
    }

    const hadInvoice = Boolean(order.invoiceId);
    const inv = await InvoiceService.ensureOrderInvoice(order._id);
    if (!hadInvoice && inv) {
      orderInvoicesCreated += 1;
    }
  }

  // 2. Backfill service bookings (missing payment fields & initial statusHistory)
  const bookings = await ServiceBooking.find({});
  let bookingInvoicesCreated = 0;
  for (const booking of bookings) {
    let dirty = false;
    if (!booking.paymentMethod) {
      booking.paymentMethod = 'Online Payment (Stripe)';
      dirty = true;
    }
    if (!booking.paymentStatus) {
      booking.paymentStatus = 'unpaid';
      dirty = true;
    }
    if (booking.stripeSessionId === undefined) {
      booking.stripeSessionId = '';
      dirty = true;
    }
    if (booking.stripePaymentIntentId === undefined) {
      booking.stripePaymentIntentId = '';
      dirty = true;
    }
    if (!Array.isArray(booking.statusHistory) || booking.statusHistory.length === 0) {
      booking.statusHistory = [
        {
          status: booking.status,
          note: booking.statusNote || 'Migrated existing booking record.',
          updatedBy: null,
          updatedByRole: 'system',
          updatedAt: booking.updatedAt || booking.createdAt || new Date(),
        },
      ];
      dirty = true;
    }
    if (dirty) {
      await booking.save();
    }

    const hadInvoice = Boolean(booking.invoiceId);
    const inv = await InvoiceService.ensureBookingInvoice(booking._id);
    if (!hadInvoice && inv) {
      bookingInvoicesCreated += 1;
    }
  }

  console.log(
    `Migration complete: checked ${orders.length} order(s) (${orderInvoicesCreated} new invoice(s)) ` +
      `and ${bookings.length} booking(s) (${bookingInvoicesCreated} new invoice(s)).`
  );

  await mongoose.disconnect();
};

runMigration().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
