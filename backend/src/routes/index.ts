import express from 'express';
import { authRoutes } from '../modules/auth/auth.route.js';
import { dashboardRoutes } from '../modules/analytics/analytics.route.js';
import { productRoutes } from '../modules/product/product.route.js';
import { orderRoutes } from '../modules/order/order.route.js';
import { reviewRoutes } from '../modules/review/review.route.js';
import { gardeningServiceRoutes } from '../modules/gardening-service/gardening-service.route.js';
import { serviceBookingRoutes } from '../modules/service-booking/service-booking.route.js';
import { plantRoutes } from '../modules/plant/plant.route.js';
import { adminGardenerRoutes } from '../modules/gardener/gardener.route.js';
import { paymentRoutes } from '../modules/payment/payment.route.js';
import { invoiceRoutes } from '../modules/invoice/invoice.route.js';

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/reviews', reviewRoutes);
router.use('/services', gardeningServiceRoutes);
router.use('/bookings', serviceBookingRoutes);
router.use('/plants', plantRoutes);
router.use('/admin', adminGardenerRoutes);
router.use('/payments', paymentRoutes);
router.use('/invoices', invoiceRoutes);

export const apiRoutes = router;
