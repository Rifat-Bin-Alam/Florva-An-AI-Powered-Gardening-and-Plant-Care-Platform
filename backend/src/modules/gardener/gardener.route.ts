import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { GardenerController } from './gardener.controller.js';

const router = express.Router();

// All admin gardener verification routes require an authenticated administrator
router.use(protect);
router.use(authorize('admin'));

router.get('/gardener-applications', GardenerController.getGardenerApplications);
router.get(
  '/gardener-applications/:id/document',
  GardenerController.getApplicationVerificationPdf
);
router.patch(
  '/gardener-applications/:id/review',
  GardenerController.reviewGardenerApplication
);

export const adminGardenerRoutes = router;
