import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { OrderController } from './order.controller.js';

const router = express.Router();

router.use(protect);

// Customer order creation & personal history
router.post('/', authorize('customer'), OrderController.createOrder);
router.get('/my', authorize('customer'), OrderController.getMyOrders);

// Admin (read-only monitoring) & Gardener (shop order management)
router.get('/', authorize('admin', 'gardener'), OrderController.getAllOrders);

// Single order detail & cancellation (ownership verified in service)
router.get('/:id', OrderController.getOrderById);
router.patch('/:id/cancel', OrderController.cancelOrder);

// Gardener-only order fulfillment controls
router.patch('/:id/refund', authorize('gardener'), OrderController.refundOrder);
router.patch(
  '/:id/status',
  authorize('gardener'),
  OrderController.updateOrderStatus
);

export const orderRoutes = router;
