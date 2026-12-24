import type { NextFunction, Request, Response } from 'express';
import { ReviewService } from './review.service.js';

const getProductReviews = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ReviewService.getProductReviews(req.params.productId);
    res.status(200).json({
      success: true,
      averageRating: result.summary.averageRating,
      totalReviews: result.summary.totalReviews,
      reviews: result.reviews,
    });
  } catch (error) {
    next(error);
  }
};

const getReviewEligibility = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ReviewService.getReviewEligibility(
      req.user!._id,
      req.params.productId
    );
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const getMyReviews = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const reviews = await ReviewService.getMyReviews(req.user!._id);
    res.status(200).json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    next(error);
  }
};

const createReview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ReviewService.createReview(
      req.user!._id,
      req.body || {}
    );
    res.status(201).json({
      success: true,
      message: 'Review submitted successfully.',
      review: result.review,
      averageRating: result.summary.averageRating,
      totalReviews: result.summary.totalReviews,
    });
  } catch (error) {
    next(error);
  }
};

const updateReview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ReviewService.updateReview(
      req.user!._id,
      req.params.reviewId,
      req.body || {}
    );
    res.status(200).json({
      success: true,
      message: 'Review updated successfully.',
      review: result.review,
      averageRating: result.summary.averageRating,
      totalReviews: result.summary.totalReviews,
    });
  } catch (error) {
    next(error);
  }
};

const deleteReview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const summary = await ReviewService.deleteReview(
      req.user!._id,
      req.params.reviewId
    );
    res.status(200).json({
      success: true,
      message: 'Review deleted successfully.',
      averageRating: summary.averageRating,
      totalReviews: summary.totalReviews,
    });
  } catch (error) {
    next(error);
  }
};

const getManageReviews = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ReviewService.getManageReviews(req.user!, {
      productId:
        typeof req.query.productId === 'string'
          ? req.query.productId
          : undefined,
      rating:
        typeof req.query.rating === 'string' ? req.query.rating : undefined,
      search:
        typeof req.query.search === 'string' ? req.query.search : undefined,
      page: typeof req.query.page === 'string' ? req.query.page : '1',
      limit: typeof req.query.limit === 'string' ? req.query.limit : '15',
    });

    res.status(200).json({
      success: true,
      reviews: result.reviews,
      pagination: result.pagination,
    });
  } catch (error) {
    next(error);
  }
};

const replyToReview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const review = await ReviewService.replyToReview(
      req.user!._id,
      req.params.reviewId,
      req.body?.comment
    );
    res.status(201).json({
      success: true,
      message: 'Official gardener reply published.',
      review,
    });
  } catch (error) {
    next(error);
  }
};

const moderateReview = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const review = await ReviewService.moderateReview(
      req.user!._id,
      req.params.reviewId,
      req.body || {}
    );
    res.status(200).json({
      success: true,
      message: `Moderation action "${req.body?.action}" recorded.`,
      review,
    });
  } catch (error) {
    next(error);
  }
};

export const ReviewController = {
  getProductReviews,
  getReviewEligibility,
  getMyReviews,
  createReview,
  updateReview,
  deleteReview,
  getManageReviews,
  replyToReview,
  moderateReview,
};
