import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { ReviewController } from './review.controller.js';

const router = express.Router();

// Public product reviews & summary
router.get('/product/:productId', ReviewController.getProductReviews);

// Authenticated routes below
router.use(protect);

// Gardener & Admin management endpoints
router.get(
  '/manage',
  authorize('gardener', 'admin'),
  ReviewController.getManageReviews
);
router.post(
  '/:reviewId/reply',
  authorize('gardener'),
  ReviewController.replyToReview
);
router.patch(
  '/:reviewId/moderate',
  authorize('admin'),
  ReviewController.moderateReview
);

// Customer-only review endpoints
router.get('/my', authorize('customer'), ReviewController.getMyReviews);
router.get(
  '/eligibility/:productId',
  authorize('customer'),
  ReviewController.getReviewEligibility
);
router.post('/', authorize('customer'), ReviewController.createReview);
router.put(
  '/:reviewId',
  authorize('customer'),
  ReviewController.updateReview
);
router.delete(
  '/:reviewId',
  authorize('customer'),
  ReviewController.deleteReview
);

export const reviewRoutes = router;
