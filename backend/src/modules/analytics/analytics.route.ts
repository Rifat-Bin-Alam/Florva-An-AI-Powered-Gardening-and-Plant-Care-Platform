import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { AnalyticsController } from './analytics.controller.js';

const router = express.Router();

// Customer dashboard & analytics
router.get(
  '/customer',
  protect,
  authorize('customer'),
  AnalyticsController.getCustomerDashboard
);
router.get(
  '/customer/analytics',
  protect,
  authorize('customer'),
  AnalyticsController.getCustomerAnalytics
);

// Gardener dashboard & analytics
router.get(
  '/gardener',
  protect,
  authorize('gardener'),
  AnalyticsController.getGardenerDashboard
);
router.get(
  '/gardener/analytics',
  protect,
  authorize('gardener'),
  AnalyticsController.getGardenerAnalytics
);

// Admin dashboard & analytics
router.get(
  '/admin',
  protect,
  authorize('admin'),
  AnalyticsController.getAdminDashboard
);
router.get(
  '/admin/analytics',
  protect,
  authorize('admin'),
  AnalyticsController.getAdminAnalytics
);

export const dashboardRoutes = router;
