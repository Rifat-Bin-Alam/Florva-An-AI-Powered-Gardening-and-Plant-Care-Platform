import mongoose, { type Types } from 'mongoose';
import Stripe from 'stripe';
import { env } from '../../config/environment.js';
import { AppError } from '../../utils/appError.js';
import { Order } from '../order/order.model.js';
import { ServiceBooking } from '../service-booking/service-booking.model.js';
import { InvoiceService } from '../invoice/invoice.service.js';
import { StripeWebhookEvent } from './webhook-event.model.js';
import type {
  CheckoutSessionResult,
  PaymentTargetType,
  VerifyPaymentResult,
} from './payment.interface.js';

let cachedStripeClient: Stripe | null = null;

const getStripeClient = (): Stripe => {
  if (!env.isStripeConfigured) {
    throw new AppError(
      'Stripe Test Mode is not configured yet. Please set a valid STRIPE_SECRET_KEY in backend/.env and restart the backend server.',
      503
    );
  }
  if (!cachedStripeClient) {
    cachedStripeClient = new Stripe(env.stripeSecretKey);
  }
  return cachedStripeClient;
};

/**
 * Convert Stripe SDK errors into clean, actionable AppError responses
 * without leaking secret keys or raw stack traces.
 */
const toStripeAppError = (err: unknown): AppError => {
  if (err instanceof AppError) {
    return err;
  }
  if (err instanceof Stripe.errors.StripeAuthenticationError) {
    return new AppError(
      'Stripe authentication failed. Please verify STRIPE_SECRET_KEY in backend/.env and restart the backend server.',
      503
    );
  }
  if (err instanceof Stripe.errors.StripePermissionError) {
    return new AppError(
      `Stripe restricted key lacks required permission. Grant Checkout Sessions and PaymentIntents Write permissions in the Stripe Dashboard (or switch to a standard sk_test_ key). Details: ${err.message}`,
      503
    );
  }
  if (err instanceof Stripe.errors.StripeInvalidRequestError) {
    return new AppError(`Stripe request error: ${err.message}`, 400);
  }
  if (
    err instanceof Stripe.errors.StripeConnectionError ||
    err instanceof Stripe.errors.StripeAPIError ||
    err instanceof Stripe.errors.StripeRateLimitError
  ) {
    return new AppError(`Stripe service error: ${err.message}`, 502);
  }
  const message =
    err instanceof Error ? err.message : 'Unexpected Stripe error.';
  return new AppError(`Stripe error: ${message}`, 502);
};

const toMinorUnits = (amountBdt: number): number => Math.round(amountBdt * 100);

/**
 * Mark an Order or Service Booking as Paid idempotently after verified Stripe confirmation.
 * IMPORTANT: Never auto-confirms a service booking when paid!
 */
const markTargetPaidIdempotently = async (params: {
  targetType: PaymentTargetType;
  targetId: string;
  sessionId: string;
  paymentIntentId: string;
  amountTotalMinor?: number | null;
}) => {
  const { targetType, targetId, sessionId, paymentIntentId, amountTotalMinor } =
    params;

  if (!mongoose.Types.ObjectId.isValid(targetId)) {
    throw new AppError('Invalid payment reference ID.', 400);
  }

  if (targetType === 'order') {
    const order = await Order.findById(targetId);
    if (!order) throw new AppError('Referenced order not found.', 404);

    if (
      amountTotalMinor !== undefined &&
      amountTotalMinor !== null &&
      amountTotalMinor !== toMinorUnits(order.totalAmount)
    ) {
      throw new AppError(
        'Stripe payment amount does not match the trusted order total.',
        400
      );
    }

    const now = new Date();
    let finalOrder = await Order.findOneAndUpdate(
      {
        _id: targetId,
        orderStatus: 'pending',
        paymentStatus: { $ne: 'paid' },
      },
      {
        $set: {
          paymentStatus: 'paid',
          paidAt: order.paidAt || now,
          orderStatus: 'confirmed',
          confirmedAt: order.confirmedAt || now,
          stripeSessionId: sessionId || order.stripeSessionId,
          stripePaymentIntentId:
            paymentIntentId || order.stripePaymentIntentId,
        },
      },
      { new: true }
    );

    if (!finalOrder) {
      const latestOrder = await Order.findById(targetId);
      if (!latestOrder) {
        throw new AppError('Referenced order not found.', 404);
      }

      if (latestOrder.paymentStatus === 'paid') {
        finalOrder = latestOrder;
      } else {
        // Record verified payment without changing orderStatus (never resurrect a cancelled order)
        finalOrder =
          (await Order.findOneAndUpdate(
            {
              _id: targetId,
              paymentStatus: { $ne: 'paid' },
            },
            {
              $set: {
                paymentStatus: 'paid',
                paidAt: latestOrder.paidAt || now,
                stripeSessionId: sessionId || latestOrder.stripeSessionId,
                stripePaymentIntentId:
                  paymentIntentId || latestOrder.stripePaymentIntentId,
              },
            },
            { new: true }
          )) || latestOrder;
      }
    }

    const invoice = await InvoiceService.ensureOrderInvoice(finalOrder._id);
    await InvoiceService.syncOrderInvoice(finalOrder);

    return {
      referenceNumber: finalOrder.orderNumber,
      paymentStatus: finalOrder.paymentStatus,
      orderStatus: finalOrder.orderStatus,
      invoiceId: invoice._id.toString(),
      invoiceCode: invoice.invoiceCode,
    };
  }

  const booking = await ServiceBooking.findById(targetId);
  if (!booking) throw new AppError('Referenced booking not found.', 404);

  if (
    amountTotalMinor !== undefined &&
    amountTotalMinor !== null &&
    amountTotalMinor !== toMinorUnits(booking.servicePrice)
  ) {
    throw new AppError(
      'Stripe payment amount does not match the trusted service price.',
      400
    );
  }

  if (booking.paymentStatus !== 'paid') {
    booking.paymentStatus = 'paid';
    booking.paidAt = booking.paidAt || new Date();
    booking.stripeSessionId = sessionId || booking.stripeSessionId;
    booking.stripePaymentIntentId =
      paymentIntentId || booking.stripePaymentIntentId;
    // Booking status stays strictly separate — NEVER auto-confirm on payment!
    await booking.save();
  }

  const invoice = await InvoiceService.ensureBookingInvoice(booking._id);
  await InvoiceService.syncBookingInvoice(booking);

  return {
    referenceNumber: booking.bookingNumber,
    paymentStatus: booking.paymentStatus,
    invoiceId: invoice._id.toString(),
    invoiceCode: invoice.invoiceCode,
  };
};

/**
 * Update unpaid Order/Booking status on failed or expired checkout sessions.
 */
const markTargetPaymentFailedOrExpired = async (
  targetType: PaymentTargetType,
  targetId: string,
  nextStatus: 'unpaid' | 'failed' | 'cancelled'
): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(targetId)) return;

  if (targetType === 'order') {
    const order = await Order.findById(targetId);
    if (!order || order.paymentStatus === 'paid') return;
    order.paymentStatus = nextStatus;
    await order.save();
    await InvoiceService.syncOrderInvoice(order);
    return;
  }

  const booking = await ServiceBooking.findById(targetId);
  if (!booking || booking.paymentStatus === 'paid') return;
  booking.paymentStatus = nextStatus;
  await booking.save();
  await InvoiceService.syncBookingInvoice(booking);
};

const getPublicConfig = () => ({
  stripeConfigured: env.isStripeConfigured,
  webhookConfigured: env.isStripeWebhookConfigured,
  publishableKey: env.isStripeConfigured ? env.stripePublishableKey : '',
  currency: 'BDT',
});

/**
 * Create a Stripe Checkout Session for an existing unpaid Online Payment (Stripe) order.
 * Supports both initial checkout and Pay Now retries without creating duplicate orders.
 */
const createOrderCheckoutSession = async (
  orderId: string,
  customerId: Types.ObjectId
): Promise<CheckoutSessionResult> => {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format.', 400);
  }

  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404);

  if (order.customer.toString() !== customerId.toString()) {
    throw new AppError(
      'Access denied: You can only pay for your own orders.',
      403
    );
  }

  if (order.paymentMethod !== 'Online Payment (Stripe)') {
    throw new AppError(
      'Only Online Payment (Stripe) orders can be paid via Stripe Checkout.',
      400
    );
  }

  if (['cancelled', 'refunded'].includes(order.orderStatus)) {
    throw new AppError(
      `Cannot pay for an order with status "${order.orderStatus}".`,
      400
    );
  }

  if (order.paymentStatus === 'paid') {
    throw new AppError('This order has already been paid.', 400);
  }

  const stripe = getStripeClient();

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
    order.items.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: 'bdt',
        unit_amount: toMinorUnits(item.price),
        product_data: {
          name: item.name,
          description: `${item.category} • Order ${order.orderNumber}`,
        },
      },
    }));

  if (order.shippingFee > 0) {
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: 'bdt',
        unit_amount: toMinorUnits(order.shippingFee),
        product_data: {
          name: 'Delivery Fee',
          description: `Standard botanical delivery for order ${order.orderNumber}`,
        },
      },
    });
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      client_reference_id: order._id.toString(),
      metadata: {
        targetType: 'order',
        targetId: order._id.toString(),
        referenceNumber: order.orderNumber,
        customerId: customerId.toString(),
      },
      payment_intent_data: {
        metadata: {
          targetType: 'order',
          targetId: order._id.toString(),
          referenceNumber: order.orderNumber,
          customerId: customerId.toString(),
        },
      },
      success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&type=order&id=${order._id.toString()}`,
      cancel_url: `${env.clientUrl}/payment/cancel?type=order&id=${order._id.toString()}`,
    });
  } catch (err) {
    throw toStripeAppError(err);
  }

  if (!session.url) {
    throw new AppError('Stripe did not return a checkout redirect URL.', 502);
  }

  order.stripeSessionId = session.id;
  order.paymentStatus = 'pending';
  await order.save();
  await InvoiceService.syncOrderInvoice(order);

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
    targetType: 'order',
    targetId: order._id.toString(),
    referenceNumber: order.orderNumber,
  };
};

/**
 * Create a Stripe Checkout Session for an existing unpaid Gardening Service Booking.
 */
const createBookingCheckoutSession = async (
  bookingId: string,
  customerId: Types.ObjectId
): Promise<CheckoutSessionResult> => {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError('Invalid booking ID format.', 400);
  }

  const booking = await ServiceBooking.findById(bookingId);
  if (!booking) throw new AppError('Service booking not found.', 404);

  if (booking.customer.toString() !== customerId.toString()) {
    throw new AppError(
      'Access denied: You can only pay for your own service bookings.',
      403
    );
  }

  if (['rejected', 'cancelled'].includes(booking.status)) {
    throw new AppError(
      `Cannot pay for a service booking with status "${booking.status}".`,
      400
    );
  }

  if (booking.paymentStatus === 'paid') {
    throw new AppError('This service booking has already been paid.', 400);
  }

  const stripe = getStripeClient();

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'bdt',
            unit_amount: toMinorUnits(booking.servicePrice),
            product_data: {
              name: booking.serviceName,
              description: `Gardening service booking ${booking.bookingNumber} (${new Date(
                booking.preferredDate
              ).toLocaleDateString()} • ${booking.preferredTime})`,
            },
          },
        },
      ],
      client_reference_id: booking._id.toString(),
      metadata: {
        targetType: 'booking',
        targetId: booking._id.toString(),
        referenceNumber: booking.bookingNumber,
        customerId: customerId.toString(),
      },
      payment_intent_data: {
        metadata: {
          targetType: 'booking',
          targetId: booking._id.toString(),
          referenceNumber: booking.bookingNumber,
          customerId: customerId.toString(),
        },
      },
      success_url: `${env.clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&type=booking&id=${booking._id.toString()}`,
      cancel_url: `${env.clientUrl}/payment/cancel?type=booking&id=${booking._id.toString()}`,
    });
  } catch (err) {
    throw toStripeAppError(err);
  }

  if (!session.url) {
    throw new AppError('Stripe did not return a checkout redirect URL.', 502);
  }

  booking.stripeSessionId = session.id;
  booking.paymentStatus = 'pending';
  await booking.save();
  await InvoiceService.syncBookingInvoice(booking);

  return {
    sessionId: session.id,
    checkoutUrl: session.url,
    targetType: 'booking',
    targetId: booking._id.toString(),
    referenceNumber: booking.bookingNumber,
  };
};

/**
 * Verify a completed Stripe Checkout Session via the Stripe API before marking Paid.
 */
const verifyCheckoutSession = async (
  sessionId: string,
  customerId: Types.ObjectId
): Promise<VerifyPaymentResult> => {
  if (!sessionId || typeof sessionId !== 'string') {
    throw new AppError('Stripe session_id is required for verification.', 400);
  }

  const stripe = getStripeClient();
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent'],
    });
  } catch (err) {
    throw toStripeAppError(err);
  }

  const meta = session.metadata || {};
  const targetType = meta.targetType as PaymentTargetType;
  const targetId = meta.targetId || '';
  const metaCustomerId = meta.customerId || '';

  if (
    (targetType !== 'order' && targetType !== 'booking') ||
    !targetId
  ) {
    throw new AppError(
      'Stripe session is missing Florva order/booking metadata.',
      400
    );
  }

  if (metaCustomerId && metaCustomerId !== customerId.toString()) {
    throw new AppError(
      'Access denied: This payment session belongs to another account.',
      403
    );
  }

  if (session.payment_status !== 'paid') {
    const paymentIntent =
      session.payment_intent && typeof session.payment_intent === 'object'
        ? (session.payment_intent as Stripe.PaymentIntent)
        : null;

    const existingDoc =
      targetType === 'order'
        ? await Order.findById(targetId).select(
            'orderNumber paymentStatus invoiceId invoiceCode'
          )
        : await ServiceBooking.findById(targetId).select(
            'bookingNumber paymentStatus invoiceId invoiceCode'
          );

    const referenceNumber =
      meta.referenceNumber ||
      (existingDoc && 'orderNumber' in existingDoc
        ? existingDoc.orderNumber
        : existingDoc && 'bookingNumber' in existingDoc
          ? existingDoc.bookingNumber
          : '');
    const invoiceId = existingDoc?.invoiceId
      ? existingDoc.invoiceId.toString()
      : '';
    const invoiceCode = existingDoc?.invoiceCode || '';
    const currentStatus = existingDoc?.paymentStatus || 'pending';

    const lastPaymentError = paymentIntent?.last_payment_error;
    const isFailed =
      Boolean(lastPaymentError) ||
      paymentIntent?.status === 'requires_payment_method' ||
      currentStatus === 'failed';

    if (isFailed && currentStatus !== 'paid') {
      await markTargetPaymentFailedOrExpired(targetType, targetId, 'failed');
      return {
        verified: false,
        failed: true,
        failureReason:
          lastPaymentError?.message ||
          'The payment attempt failed. Please retry with another card or payment method.',
        targetType,
        targetId,
        referenceNumber,
        paymentStatus: 'failed',
        invoiceId,
        invoiceCode,
      };
    }

    if (session.status === 'expired' && currentStatus !== 'paid') {
      await markTargetPaymentFailedOrExpired(targetType, targetId, 'unpaid');
      return {
        verified: false,
        failed: false,
        targetType,
        targetId,
        referenceNumber,
        paymentStatus: 'unpaid',
        invoiceId,
        invoiceCode,
      };
    }

    return {
      verified: false,
      failed: false,
      targetType,
      targetId,
      referenceNumber,
      paymentStatus: currentStatus,
      invoiceId,
      invoiceCode,
    };
  }

  const paymentIntentId =
    typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id || '';

  const updated = await markTargetPaidIdempotently({
    targetType,
    targetId,
    sessionId: session.id,
    paymentIntentId,
    amountTotalMinor: session.amount_total,
  });

  return {
    verified: true,
    targetType,
    targetId,
    referenceNumber: updated.referenceNumber,
    paymentStatus: updated.paymentStatus,
    orderStatus: 'orderStatus' in updated ? updated.orderStatus : undefined,
    invoiceId: updated.invoiceId,
    invoiceCode: updated.invoiceCode,
  };
};

/**
 * Called when a customer cancels out of Stripe Checkout and returns to /payment/cancel.
 * Preserves the order/booking and resets unpaid status so Pay Now stays available.
 */
const handleCancelledCheckout = async (
  customerId: Types.ObjectId,
  payload: { targetType?: string; targetId?: string }
) => {
  const { targetType, targetId } = payload;
  if (
    (targetType !== 'order' && targetType !== 'booking') ||
    !targetId ||
    !mongoose.Types.ObjectId.isValid(targetId)
  ) {
    throw new AppError('Invalid cancelled checkout target.', 400);
  }

  if (targetType === 'order') {
    const order = await Order.findById(targetId);
    if (!order) throw new AppError('Order not found.', 404);
    if (order.customer.toString() !== customerId.toString()) {
      throw new AppError('Access denied.', 403);
    }
    if (order.paymentStatus === 'pending') {
      order.paymentStatus = 'unpaid';
      await order.save();
      await InvoiceService.syncOrderInvoice(order);
    }
    return {
      targetType: 'order',
      targetId: order._id.toString(),
      referenceNumber: order.orderNumber,
      paymentStatus: order.paymentStatus,
    };
  }

  const booking = await ServiceBooking.findById(targetId);
  if (!booking) throw new AppError('Service booking not found.', 404);
  if (booking.customer.toString() !== customerId.toString()) {
    throw new AppError('Access denied.', 403);
  }
  if (booking.paymentStatus === 'pending') {
    booking.paymentStatus = 'unpaid';
    await booking.save();
    await InvoiceService.syncBookingInvoice(booking);
  }
  return {
    targetType: 'booking',
    targetId: booking._id.toString(),
    referenceNumber: booking.bookingNumber,
    paymentStatus: booking.paymentStatus,
  };
};

/**
 * Resolve the Florva Order or ServiceBooking linked to a Stripe PaymentIntent
 * using metadata first, then database reference lookup.
 */
const resolveTargetFromPaymentIntent = async (
  paymentIntent: Stripe.PaymentIntent
): Promise<{ targetType: PaymentTargetType; targetId: string } | null> => {
  const metaType = paymentIntent.metadata?.targetType as
    | PaymentTargetType
    | undefined;
  const metaId = paymentIntent.metadata?.targetId || '';

  if (
    (metaType === 'order' || metaType === 'booking') &&
    metaId &&
    mongoose.Types.ObjectId.isValid(metaId)
  ) {
    return { targetType: metaType, targetId: metaId };
  }

  const order = await Order.findOne({
    stripePaymentIntentId: paymentIntent.id,
  }).select('_id');
  if (order) {
    return { targetType: 'order', targetId: order._id.toString() };
  }

  const booking = await ServiceBooking.findOne({
    stripePaymentIntentId: paymentIntent.id,
  }).select('_id');
  if (booking) {
    return { targetType: 'booking', targetId: booking._id.toString() };
  }

  return null;
};

/**
 * Verify Stripe webhook signature, enforce event-level idempotency,
 * and update Orders / Service Bookings / Invoices securely.
 */
const handleStripeWebhook = async (
  rawBody: Buffer,
  signature: string | undefined
): Promise<{ received: boolean; duplicate?: boolean; eventType: string }> => {
  if (!signature) {
    throw new AppError('Missing stripe-signature header.', 400);
  }
  if (!env.isStripeWebhookConfigured) {
    console.error('[Stripe Webhook] Rejected: STRIPE_WEBHOOK_SECRET is not configured.');
    throw new AppError('STRIPE_WEBHOOK_SECRET is not configured.', 503);
  }

  // Construct event without requiring a live secret key (signature verification uses STRIPE_WEBHOOK_SECRET)
  const verifierStripe =
    cachedStripeClient || new Stripe(env.stripeSecretKey || 'sk_test_webhook_only');

  let event: Stripe.Event;
  try {
    event = verifierStripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.stripeWebhookSecret
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid signature';
    console.warn(`[Stripe Webhook] Signature verification failed: ${msg}`);
    throw new AppError(`Webhook signature verification failed: ${msg}`, 400);
  }

  // Extract metadata before claiming event ID
  let targetType = '';
  let targetId = '';
  if (event.type.startsWith('checkout.session.')) {
    const session = event.data.object as Stripe.Checkout.Session;
    targetType = session.metadata?.targetType || '';
    targetId = session.metadata?.targetId || '';
  } else if (event.type.startsWith('payment_intent.')) {
    const intent = event.data.object as Stripe.PaymentIntent;
    targetType = intent.metadata?.targetType || '';
    targetId = intent.metadata?.targetId || '';
  }

  // Atomic idempotency claim: duplicate event IDs return early with 200
  try {
    await StripeWebhookEvent.create({
      eventId: event.id,
      eventType: event.type,
      targetType,
      targetId,
      processedAt: new Date(),
    });
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr.code === 11000) {
      return { received: true, duplicate: true, eventType: event.type };
    }
    throw err;
  }

  try {
    if (
      event.type === 'checkout.session.completed' ||
      event.type === 'checkout.session.async_payment_succeeded'
    ) {
      const session = event.data.object as Stripe.Checkout.Session;
      const tType = session.metadata?.targetType as PaymentTargetType | undefined;
      const tId = session.metadata?.targetId || '';
      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id || '';

      if (
        (tType === 'order' || tType === 'booking') &&
        tId &&
        session.payment_status === 'paid'
      ) {
        await markTargetPaidIdempotently({
          targetType: tType,
          targetId: tId,
          sessionId: session.id,
          paymentIntentId,
          amountTotalMinor: session.amount_total,
        });
      }
    } else if (event.type === 'checkout.session.async_payment_failed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const tType = session.metadata?.targetType as PaymentTargetType | undefined;
      const tId = session.metadata?.targetId || '';
      if ((tType === 'order' || tType === 'booking') && tId) {
        await markTargetPaymentFailedOrExpired(tType, tId, 'failed');
      }
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object as Stripe.Checkout.Session;
      const tType = session.metadata?.targetType as PaymentTargetType | undefined;
      const tId = session.metadata?.targetId || '';
      if ((tType === 'order' || tType === 'booking') && tId) {
        await markTargetPaymentFailedOrExpired(tType, tId, 'unpaid');
      }
    } else if (event.type === 'payment_intent.payment_failed') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const errCode = paymentIntent.last_payment_error?.code || 'unknown';
      const errMessage =
        paymentIntent.last_payment_error?.message || 'Payment failed';
      console.warn(
        `[Stripe Webhook] payment_intent.payment_failed (${event.id}): code=${errCode}, message=${errMessage}`
      );
      const resolved = await resolveTargetFromPaymentIntent(paymentIntent);
      if (resolved) {
        await markTargetPaymentFailedOrExpired(
          resolved.targetType,
          resolved.targetId,
          'failed'
        );
      }
    } else if (event.type === 'payment_intent.canceled') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      const resolved = await resolveTargetFromPaymentIntent(paymentIntent);
      if (resolved) {
        if (resolved.targetType === 'order') {
          const order = await Order.findById(resolved.targetId);
          if (order && order.paymentStatus === 'pending') {
            order.paymentStatus = 'unpaid';
            await order.save();
            await InvoiceService.syncOrderInvoice(order);
          }
        } else {
          const booking = await ServiceBooking.findById(resolved.targetId);
          if (booking && booking.paymentStatus === 'pending') {
            booking.paymentStatus = 'unpaid';
            await booking.save();
            await InvoiceService.syncBookingInvoice(booking);
          }
        }
      }
    }
  } catch (processingErr) {
    // Release the idempotency claim so Stripe can safely retry failed processing
    await StripeWebhookEvent.deleteOne({ eventId: event.id }).catch(() => {});
    const msg =
      processingErr instanceof Error ? processingErr.message : 'Unknown error';
    console.error(
      `[Stripe Webhook] Processing error for event ${event.id} (${event.type}): ${msg}`
    );
    throw processingErr;
  }

  return { received: true, eventType: event.type };
};

export const PaymentService = {
  getPublicConfig,
  createOrderCheckoutSession,
  createBookingCheckoutSession,
  verifyCheckoutSession,
  handleCancelledCheckout,
  handleStripeWebhook,
};
