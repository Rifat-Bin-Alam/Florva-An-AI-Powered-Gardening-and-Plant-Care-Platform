import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { PaymentController } from './payment.controller.js';

const router = express.Router();

// Public safe Stripe publishable configuration (never exposes secret key)
router.get('/config', PaymentController.getConfig);

// Customer-only Stripe Checkout Session creation & verification
router.post(
  '/orders/:orderId/checkout-session',
  protect,
  authorize('customer'),
  PaymentController.createOrderCheckoutSession
);
router.post(
  '/bookings/:bookingId/checkout-session',
  protect,
  authorize('customer'),
  PaymentController.createBookingCheckoutSession
);
router.post(
  '/verify-session',
  protect,
  authorize('customer'),
  PaymentController.verifySession
);
router.post(
  '/cancel-session',
  protect,
  authorize('customer'),
  PaymentController.cancelSession
);

export const paymentRoutes = router;
export const paymentWebhookHandler = PaymentController.webhookHandler;
