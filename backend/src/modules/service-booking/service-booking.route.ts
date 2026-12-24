import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { ServiceBookingController } from './service-booking.controller.js';

const router = express.Router();

router.use(protect);

// Customer booking routes
router.post('/', authorize('customer'), ServiceBookingController.createBooking);
router.get('/my', authorize('customer'), ServiceBookingController.getMyBookings);
router.patch(
  '/:id/cancel',
  authorize('customer'),
  ServiceBookingController.cancelBooking
);

// Gardener booking management routes
router.get(
  '/gardener',
  authorize('gardener'),
  ServiceBookingController.getGardenerBookings
);
router.patch(
  '/:id/status',
  authorize('gardener'),
  ServiceBookingController.updateBookingStatus
);
router.patch(
  '/:id/note',
  authorize('gardener'),
  ServiceBookingController.addStatusNote
);

// Admin platform booking overview
router.get('/', authorize('admin'), ServiceBookingController.getAllBookings);

// Shared role-verified booking details
router.get(
  '/:id',
  authorize('customer', 'gardener', 'admin'),
  ServiceBookingController.getBookingById
);

export const serviceBookingRoutes = router;
