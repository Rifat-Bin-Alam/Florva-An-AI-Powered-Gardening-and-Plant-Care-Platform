import mongoose, { type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { Order } from '../order/order.model.js';
import { Product } from '../product/product.model.js';
import type { IUserDocument } from '../user/user.interface.js';
import type { ModerationAction, RatingSummary } from './review.interface.js';
import { Review } from './review.model.js';

const getProductRatingSummary = async (
  productId: string | Types.ObjectId
): Promise<RatingSummary> => {
  const stats = await Review.aggregate([
    {
      $match: {
        product: new mongoose.Types.ObjectId(productId),
        isHidden: { $ne: true },
      },
    },
    {
      $group: {
        _id: '$product',
        averageRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  if (!stats.length) {
    return { averageRating: 0, totalReviews: 0 };
  }

  return {
    averageRating: Math.round(stats[0].averageRating * 10) / 10,
    totalReviews: stats[0].totalReviews,
  };
};

const getProductReviews = async (productId: string) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError('Invalid product ID format', 400);
  }

  const [reviews, summary] = await Promise.all([
    Review.find({ product: productId, isHidden: { $ne: true } })
      .select(
        'customer product order rating title comment gardenerReply createdAt updatedAt'
      )
      .populate('customer', 'name')
      .populate('gardenerReply.gardener', 'name specialty')
      .sort({ createdAt: -1 }),
    getProductRatingSummary(productId),
  ]);

  return { reviews, summary };
};

const getReviewEligibility = async (
  customerId: Types.ObjectId,
  productId: string
) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError('Invalid product ID format', 400);
  }

  const [deliveredOrders, existingReviews] = await Promise.all([
    Order.find({
      customer: customerId,
      orderStatus: 'delivered',
      'items.product': productId,
    })
      .select('_id orderNumber deliveredAt createdAt')
      .sort({ deliveredAt: -1, createdAt: -1 }),
    Review.find({
      customer: customerId,
      product: productId,
    })
      .select('_id order rating title comment createdAt updatedAt')
      .sort({ createdAt: -1 }),
  ]);

  const reviewedOrderIds = new Set(
    existingReviews.map((r) => r.order.toString())
  );
  const eligibleOrders = deliveredOrders.filter(
    (order) => !reviewedOrderIds.has(order._id.toString())
  );

  return {
    canCreateReview: eligibleOrders.length > 0,
    eligibleOrders,
    existingReviews,
  };
};

const getMyReviews = async (customerId: Types.ObjectId) => {
  return Review.find({ customer: customerId })
    .select('product order rating title comment createdAt updatedAt')
    .sort({ createdAt: -1 });
};

const createReview = async (
  customerId: Types.ObjectId,
  payload: {
    productId?: string;
    orderId?: string;
    rating?: number | string;
    title?: string;
    comment?: string;
  }
) => {
  const { productId, orderId, rating, title = '', comment } = payload;

  if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
    throw new AppError('Valid product ID is required.', 400);
  }

  if (orderId && !mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError('Invalid order ID format.', 400);
  }

  const numericRating = Number(rating);
  if (
    !Number.isInteger(numericRating) ||
    numericRating < 1 ||
    numericRating > 5
  ) {
    throw new AppError('Star rating must be a whole number from 1 to 5.', 400);
  }

  if (!comment || typeof comment !== 'string' || comment.trim().length < 3) {
    throw new AppError('Please write a review of at least 3 characters.', 400);
  }

  const product = await Product.findById(productId).select('_id name');
  if (!product) {
    throw new AppError('Product not found.', 404);
  }

  let targetOrder = null;

  if (orderId) {
    targetOrder = await Order.findById(orderId);
    if (!targetOrder) {
      throw new AppError('Order not found.', 404);
    }

    if (targetOrder.customer.toString() !== customerId.toString()) {
      throw new AppError(
        'Access denied: You can only review products from your own orders.',
        403
      );
    }

    if (targetOrder.orderStatus !== 'delivered') {
      throw new AppError(
        'Reviews can only be submitted after the order has been delivered.',
        400
      );
    }

    const containsProduct = targetOrder.items.some(
      (item) => item.product.toString() === productId.toString()
    );
    if (!containsProduct) {
      throw new AppError(
        'This product was not purchased in the selected order.',
        400
      );
    }

    const duplicate = await Review.findOne({
      customer: customerId,
      order: targetOrder._id,
      product: productId,
    });
    if (duplicate) {
      throw new AppError(
        'You have already submitted a review for this product in this order.',
        400
      );
    }
  } else {
    const candidateOrders = await Order.find({
      customer: customerId,
      'items.product': productId,
    }).sort({ deliveredAt: -1, createdAt: -1 });

    if (candidateOrders.length === 0) {
      throw new AppError(
        'Only customers who have purchased and received this product can submit a review.',
        403
      );
    }

    const deliveredOrders = candidateOrders.filter(
      (o) => o.orderStatus === 'delivered'
    );
    if (deliveredOrders.length === 0) {
      throw new AppError(
        'Your order for this product must be delivered before you can submit a review.',
        400
      );
    }

    const existingReviews = await Review.find({
      customer: customerId,
      product: productId,
    }).select('order');
    const reviewedSet = new Set(existingReviews.map((r) => r.order.toString()));

    targetOrder =
      deliveredOrders.find((o) => !reviewedSet.has(o._id.toString())) || null;
    if (!targetOrder) {
      throw new AppError(
        'You have already reviewed this product for all delivered orders.',
        400
      );
    }
  }

  const review = await Review.create({
    customer: customerId,
    product: productId,
    order: targetOrder._id,
    rating: numericRating,
    title: typeof title === 'string' ? title.trim() : '',
    comment: comment.trim(),
  });

  await review.populate('customer', 'name');
  const summary = await getProductRatingSummary(productId);

  return { review, summary };
};

const updateReview = async (
  customerId: Types.ObjectId,
  reviewId: string,
  payload: { rating?: number | string; title?: string; comment?: string }
) => {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError('Invalid review ID format.', 400);
  }

  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError('Review not found.', 404);
  }

  if (review.customer.toString() !== customerId.toString()) {
    throw new AppError(
      'Access denied: You can only edit your own reviews.',
      403
    );
  }

  if (payload.rating !== undefined) {
    const numericRating = Number(payload.rating);
    if (
      !Number.isInteger(numericRating) ||
      numericRating < 1 ||
      numericRating > 5
    ) {
      throw new AppError('Star rating must be a whole number from 1 to 5.', 400);
    }
    review.rating = numericRating;
  }

  if (payload.title !== undefined) {
    review.title = typeof payload.title === 'string' ? payload.title.trim() : '';
  }

  if (payload.comment !== undefined) {
    if (
      typeof payload.comment !== 'string' ||
      payload.comment.trim().length < 3
    ) {
      throw new AppError(
        'Written review must be at least 3 characters long.',
        400
      );
    }
    review.comment = payload.comment.trim();
  }

  await review.save();
  await review.populate('customer', 'name');
  const summary = await getProductRatingSummary(review.product);

  return { review, summary };
};

const deleteReview = async (customerId: Types.ObjectId, reviewId: string) => {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError('Invalid review ID format.', 400);
  }

  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError('Review not found.', 404);
  }

  if (review.customer.toString() !== customerId.toString()) {
    throw new AppError(
      'Access denied: You can only delete your own reviews.',
      403
    );
  }

  const productId = review.product;
  await review.deleteOne();
  return getProductRatingSummary(productId);
};

const getManageReviews = async (
  user: IUserDocument,
  queryParams: {
    productId?: string;
    rating?: string;
    search?: string;
    page?: string;
    limit?: string;
  }
) => {
  const { productId, rating, search, page = '1', limit = '15' } = queryParams;
  const filter: Record<string, unknown> = {};

  if (user.role === 'gardener') {
    filter.isHidden = { $ne: true };
  }

  if (productId && productId !== 'all') {
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      throw new AppError('Invalid product filter.', 400);
    }
    filter.product = productId;
  }

  if (rating && rating !== 'all') {
    const numericRating = Number(rating);
    if (
      Number.isInteger(numericRating) &&
      numericRating >= 1 &&
      numericRating <= 5
    ) {
      filter.rating = numericRating;
    }
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: regex }, { comment: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('customer', 'name email')
      .populate('product', 'name category image')
      .populate('gardenerReply.gardener', 'name specialty')
      .populate('moderationLogs.moderatedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Review.countDocuments(filter),
  ]);

  return {
    reviews,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
};

const replyToReview = async (
  gardenerId: Types.ObjectId,
  reviewId: string,
  comment?: string
) => {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError('Invalid review ID format.', 400);
  }

  if (typeof comment !== 'string' || comment.trim().length < 2) {
    throw new AppError(
      'Reply message must be at least 2 characters long.',
      400
    );
  }

  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError('Review not found.', 404);
  }

  if (review.isHidden) {
    throw new AppError('Cannot reply to a hidden review.', 400);
  }

  if (review.gardenerReply && review.gardenerReply.comment) {
    throw new AppError(
      'An official gardener reply has already been submitted for this review and cannot be altered.',
      400
    );
  }

  review.gardenerReply = {
    gardener: gardenerId,
    comment: comment.trim(),
    repliedAt: new Date(),
  };

  await review.save();
  await review.populate('customer', 'name');
  await review.populate('product', 'name category image');
  await review.populate('gardenerReply.gardener', 'name specialty');

  return review;
};

const moderateReview = async (
  adminId: Types.ObjectId,
  reviewId: string,
  payload: { action?: string; reason?: string }
) => {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError('Invalid review ID format.', 400);
  }

  const allowedActions: ModerationAction[] = [
    'hide',
    'restore',
    'remove_reply',
  ];
  const action = payload.action as ModerationAction;
  if (!allowedActions.includes(action)) {
    throw new AppError(
      'Invalid moderation action. Allowed: hide, restore, remove_reply.',
      400
    );
  }

  const review = await Review.findById(reviewId);
  if (!review) {
    throw new AppError('Review not found.', 404);
  }

  if (action === 'hide') {
    review.isHidden = true;
  } else if (action === 'restore') {
    review.isHidden = false;
  } else if (action === 'remove_reply') {
    review.gardenerReply = { gardener: null, comment: '', repliedAt: null };
  }

  review.moderationLogs.push({
    action,
    reason: typeof payload.reason === 'string' ? payload.reason.trim() : '',
    moderatedBy: adminId,
    moderatedAt: new Date(),
  });

  await review.save();
  await review.populate('customer', 'name email');
  await review.populate('product', 'name category image');
  await review.populate('gardenerReply.gardener', 'name specialty');
  await review.populate('moderationLogs.moderatedBy', 'name role');

  return review;
};

export const ReviewService = {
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
