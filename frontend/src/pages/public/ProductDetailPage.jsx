import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Sprout,
  UserCheck,
  Package,
  Tag,
  Calendar,
  ShoppingBag,
  Plus,
  Minus,
  MessageSquare,
  Pencil,
  Trash2
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import StarRating from '../../components/common/StarRating';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import { reviewService } from '../../services/reviewService';
import { useCart } from '../../context/CartContext';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user, token, isAuthenticated, showToast } = useAuth();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);

  // Reviews & Customer eligibility state
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [eligibility, setEligibility] = useState({
    canCreateReview: false,
    eligibleOrders: [],
    existingReviews: []
  });

  // New / Edit review form state
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [newRating, setNewRating] = useState(5);
  const [newTitle, setNewTitle] = useState('');
  const [newComment, setNewComment] = useState('');
  const [submittingNew, setSubmittingNew] = useState(false);

  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editTitle, setEditTitle] = useState('');
  const [editComment, setEditComment] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const recordRecentlyViewed = useCallback(
    (productId) => {
      if (!user?._id || !productId) return;
      try {
        const key = `florva_recent_products_${user._id}`;
        const existing = JSON.parse(localStorage.getItem(key) || '[]');
        const next = [
          productId,
          ...(Array.isArray(existing) ? existing.filter((item) => item !== productId) : [])
        ].slice(0, 6);
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Ignore storage errors silently
      }
    },
    [user?._id]
  );

  const fetchReviewsAndEligibility = useCallback(
    async (productId) => {
      if (!productId) return;
      setReviewsLoading(true);
      try {
        const revResult = await reviewService.getProductReviews(productId);
        if (revResult.ok && revResult.data) {
          setReviews(revResult.data.reviews || []);
          setAverageRating(revResult.data.averageRating || 0);
          setTotalReviews(revResult.data.totalReviews || 0);
        }

        if (isAuthenticated && user?.role === 'customer' && token) {
          const eligResult = await reviewService.getEligibility(productId, token);
          if (eligResult.ok && eligResult.data) {
            const eligibleOrders = eligResult.data.eligibleOrders || [];
            setEligibility({
              canCreateReview: Boolean(eligResult.data.canCreateReview),
              eligibleOrders,
              existingReviews: eligResult.data.existingReviews || []
            });
            setSelectedOrderId(eligibleOrders[0]?._id || '');
          }
        } else {
          setEligibility({ canCreateReview: false, eligibleOrders: [], existingReviews: [] });
          setSelectedOrderId('');
        }
      } catch {
        // Keep page operational if reviews temporarily fail
      } finally {
        setReviewsLoading(false);
      }
    },
    [isAuthenticated, user?.role, token]
  );

  const fetchProductDetails = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    setProduct(null);
    setQuantity(1);

    try {
      const { ok, data } = await productService.getCatalogById(id);

      if (!ok) {
        setErrorState({
          message: data?.error || 'Product could not be loaded.',
          unavailable: Boolean(data?.unavailable)
        });
        return;
      }

      setProduct(data.product);
      recordRecentlyViewed(data.product._id);
      await fetchReviewsAndEligibility(data.product._id);
    } catch (err) {
      setErrorState({
        message: err.message || 'Unable to connect to Florva server.',
        unavailable: false
      });
    } finally {
      setLoading(false);
    }
  }, [id, recordRecentlyViewed, fetchReviewsAndEligibility]);

  useEffect(() => {
    fetchProductDetails();
  }, [fetchProductDetails]);

  const handleCreateReview = async (e) => {
    e.preventDefault();
    if (!product) return;

    if (!newComment.trim()) {
      showToast('Please write a review before submitting.', 'error');
      return;
    }

    setSubmittingNew(true);
    try {
      const { ok, data } = await reviewService.createReview(
        {
          productId: product._id,
          orderId: selectedOrderId || undefined,
          rating: newRating,
          title: newTitle.trim(),
          comment: newComment.trim()
        },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to publish review');

      showToast('Thank you! Your verified review is now live.', 'success');
      setNewRating(5);
      setNewTitle('');
      setNewComment('');
      await fetchReviewsAndEligibility(product._id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingNew(false);
    }
  };

  const startEditingReview = (review) => {
    setEditingReviewId(review._id);
    setEditRating(review.rating);
    setEditTitle(review.title || '');
    setEditComment(review.comment || '');
  };

  const handleUpdateReview = async (e) => {
    e.preventDefault();
    if (!editingReviewId || !product) return;

    if (!editComment.trim()) {
      showToast('Review description cannot be empty.', 'error');
      return;
    }

    setSubmittingEdit(true);
    try {
      const { ok, data } = await reviewService.updateReview(
        editingReviewId,
        {
          rating: editRating,
          title: editTitle.trim(),
          comment: editComment.trim()
        },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to update review');

      showToast('Your review was updated successfully.', 'success');
      setEditingReviewId(null);
      await fetchReviewsAndEligibility(product._id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!product) return;
    try {
      const { ok, data } = await reviewService.deleteReview(reviewId, token);
      if (!ok) throw new Error(data?.error || 'Failed to delete review');

      showToast('Your review was deleted.', 'info');
      await fetchReviewsAndEligibility(product._id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'gardener' ? '/gardener' : '/customer';

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Card padding="p-8" className="animate-pulse space-y-6">
          <div className="h-4 w-48 bg-charcoal-200 dark:bg-night-700 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 h-44 bg-charcoal-100 dark:bg-night-700 rounded-xl" />
            <div className="md:col-span-8 space-y-3">
              <div className="h-7 w-2/3 bg-charcoal-200 dark:bg-night-700 rounded" />
              <div className="h-6 w-28 bg-charcoal-100 dark:bg-night-700 rounded" />
              <div className="h-20 bg-charcoal-100 dark:bg-night-700 rounded" />
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (errorState || !product) {
    const isUnavailable = errorState?.unavailable;
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <Card padding="p-8" className="text-center space-y-4">
          <div
            className={`w-12 h-12 rounded-xl mx-auto flex items-center justify-center ${
              isUnavailable
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800'
            }`}
          >
            <AlertTriangle className="w-6 h-6" />
          </div>

          <h1 className="text-xl font-bold text-forest-900 dark:text-gray-100">
            {isUnavailable ? 'Product Currently Unavailable' : 'Product Not Found'}
          </h1>

          <p className="text-sm text-charcoal-700 dark:text-charcoal-300 max-w-md mx-auto">
            {errorState?.message ||
              'The requested plant specimen does not exist or is no longer available for browsing.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link to="/products">
              <Button variant="primary" size="md" icon={ArrowLeft}>
                Back to Catalogue
              </Button>
            </Link>
            {isAuthenticated && (
              <Link to={dashboardPath}>
                <Button variant="outline" size="md">
                  Go to Dashboard
                </Button>
              </Link>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div
      className={
        isAuthenticated
          ? 'space-y-6'
          : 'max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6'
      }
    >
      <nav className="flex flex-wrap items-center gap-2 text-xs text-charcoal-600 dark:text-charcoal-400">
        <Link to="/" className="hover:text-forest-700 dark:hover:text-sage-300">
          Home
        </Link>
        <span>/</span>
        <Link to="/products" className="hover:text-forest-700 dark:hover:text-sage-300">
          Catalogue
        </Link>
        <span>/</span>
        <Link
          to={`/products?category=${encodeURIComponent(product.category)}`}
          className="hover:text-forest-700 dark:hover:text-sage-300"
        >
          {product.category}
        </Link>
        <span>/</span>
        <span className="font-semibold text-forest-900 dark:text-sage-300 truncate max-w-xs">
          {product.name}
        </span>
      </nav>

      {/* Main Product Showcase */}
      <Card padding="p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left: Product Image */}
          <div className="md:col-span-4 flex flex-col items-center justify-center p-6 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-3">
            <div className="w-[140px] h-[140px] rounded-xl overflow-hidden border border-charcoal-200 dark:border-night-600 bg-white dark:bg-night-800 shadow-sm">
              <ProductImage
                src={product.image}
                alt={product.name}
                width={140}
                height={140}
                className="w-full h-full object-cover"
              />
            </div>
            <Badge variant="success" size="sm" icon={CheckCircle2}>
              In Stock • {product.stock} available
            </Badge>
          </div>

          {/* Right: Details & Add to Cart */}
          <div className="md:col-span-8 space-y-5">
            <div className="space-y-2 border-b border-charcoal-200 dark:border-night-700 pb-4">
              <Badge variant="forest" size="sm" icon={Tag}>
                {product.category}
              </Badge>

              <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
                {product.name}
              </h1>

              {/* Live Average Rating Summary */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <StarRating value={averageRating} size="sm" />
                <span className="text-xs font-bold text-charcoal-800 dark:text-gray-200">
                  {totalReviews > 0 ? averageRating.toFixed(1) : '0.0'}
                </span>
                <a
                  href="#customer-reviews"
                  className="text-xs text-forest-700 dark:text-sage-300 hover:underline font-medium"
                >
                  ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'})
                </a>
              </div>

              <div className="text-2xl font-extrabold text-forest-800 dark:text-sage-300">
                ৳{product.price.toLocaleString()} BDT
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
                Botanical Description
              </h2>
              <p className="text-sm text-charcoal-700 dark:text-charcoal-300 leading-relaxed whitespace-pre-line">
                {product.description}
              </p>
            </div>

            {/* Quantity & Add to Cart Controls */}
            <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 flex flex-wrap items-center gap-4">
              <div className="flex items-center border border-charcoal-300 dark:border-night-600 rounded-lg bg-white dark:bg-night-800">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2 text-charcoal-700 dark:text-gray-200 hover:text-forest-700 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-bold text-forest-900 dark:text-gray-100">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={quantity >= product.stock}
                  aria-label="Increase quantity"
                  className="p-2 text-charcoal-700 dark:text-gray-200 hover:text-forest-700 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <Button
                variant="primary"
                size="md"
                icon={ShoppingBag}
                onClick={() => addToCart(product, quantity)}
              >
                Add to Cart
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
                  <Package className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400" />
                  <span>Availability & Stock</span>
                </div>
                <p className="text-sm font-bold text-charcoal-900 dark:text-gray-100">
                  {product.stock} units available
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
                  <Calendar className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400" />
                  <span>Last Updated</span>
                </div>
                <p className="text-sm font-bold text-charcoal-900 dark:text-gray-100">
                  {new Date(product.updatedAt || product.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            {product.gardener && (
              <div className="p-4 rounded-xl bg-forest-50 dark:bg-night-900 border border-forest-200 dark:border-night-700 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-forest text-white flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-400">
                    Prepared by Verified Gardener
                  </p>
                  <p className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    {product.gardener.name}
                  </p>
                  {product.gardener.specialty && (
                    <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
                      {product.gardener.specialty}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-charcoal-200 dark:border-night-700 flex flex-wrap items-center gap-3">
              <Link to="/products">
                <Button variant="outline" size="md" icon={ArrowLeft}>
                  Back to Product Catalogue
                </Button>
              </Link>
              <Link to="/cart">
                <Button variant="secondary" size="md" icon={ShoppingBag}>
                  View Shopping Cart
                </Button>
              </Link>
              {isAuthenticated && (
                <Link to={dashboardPath}>
                  <Button variant="ghost" size="md" icon={Sprout}>
                    Dashboard
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Customer Reviews Section */}
      <Card id="customer-reviews" padding="p-6 sm:p-8" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal-200 dark:border-night-700 pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-forest-700 dark:text-sage-400" />
              <span>Verified Customer Reviews</span>
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Reviews are submitted exclusively by customers whose orders have been marked delivered.
            </p>
          </div>

          <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700">
            <div className="text-2xl font-extrabold text-forest-900 dark:text-sage-300">
              {totalReviews > 0 ? averageRating.toFixed(1) : '—'}
            </div>
            <div>
              <StarRating value={averageRating} size="sm" />
              <div className="text-[11px] font-medium text-charcoal-600 dark:text-charcoal-400">
                {totalReviews} {totalReviews === 1 ? 'verified review' : 'verified reviews'}
              </div>
            </div>
          </div>
        </div>

        {/* Eligible Customer Review Submission Form */}
        {isAuthenticated && user?.role === 'customer' && eligibility.canCreateReview && (
          <form
            onSubmit={handleCreateReview}
            className="p-5 rounded-xl bg-forest-50/70 dark:bg-night-900 border border-forest-200 dark:border-night-700 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                  Leave Your Verified Review
                </h3>
                <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
                  You received this plant in a delivered order. Share your experience with fellow plant lovers.
                </p>
              </div>
              {eligibility.eligibleOrders.length > 1 && (
                <select
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-800 px-3 py-1.5 text-xs text-charcoal-900 dark:text-gray-100"
                >
                  {eligibility.eligibleOrders.map((ord) => (
                    <option key={ord._id} value={ord._id}>
                      Order {ord.orderNumber}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">
                Star Rating
              </label>
              <div className="flex items-center gap-3">
                <StarRating value={newRating} onChange={setNewRating} size="lg" />
                <span className="text-xs font-bold text-forest-900 dark:text-sage-300">
                  {newRating} / 5 Stars
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div>
                <label
                  htmlFor="detail-review-title"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1"
                >
                  Review Title (Optional)
                </label>
                <input
                  id="detail-review-title"
                  type="text"
                  maxLength={120}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Summarize your experience"
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-800 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-review-comment"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200 mb-1"
                >
                  Written Review *
                </label>
                <textarea
                  id="detail-review-comment"
                  rows={3}
                  required
                  maxLength={1500}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Describe plant health, delivery packaging, and overall quality..."
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-800 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" isLoading={submittingNew}>
                Submit Review
              </Button>
            </div>
          </form>
        )}

        {/* Helpful guidance when customer cannot submit a new review */}
        {isAuthenticated &&
          user?.role === 'customer' &&
          !reviewsLoading &&
          !eligibility.canCreateReview &&
          eligibility.existingReviews.length === 0 && (
            <div className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 text-xs text-charcoal-700 dark:text-charcoal-300">
              Reviews open once you purchase this plant and your order is marked{' '}
              <span className="font-semibold text-forest-800 dark:text-sage-300">Delivered</span>.
            </div>
          )}

        {/* Reviews List or Empty State */}
        {reviewsLoading ? (
          <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
            Loading customer reviews...
          </p>
        ) : reviews.length === 0 ? (
          <div className="p-8 rounded-xl bg-offwhite-100/80 dark:bg-night-900/60 border border-dashed border-charcoal-300 dark:border-night-700 text-center space-y-1.5">
            <p className="text-sm font-semibold text-forest-900 dark:text-gray-100">
              No reviews yet
            </p>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Verified reviews from delivered customer orders will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => {
              const isOwner =
                isAuthenticated &&
                user?.role === 'customer' &&
                rev.customer?._id === user?._id;
              const isEditingThis = editingReviewId === rev._id;
              const wasEdited =
                rev.updatedAt &&
                rev.createdAt &&
                new Date(rev.updatedAt).getTime() - new Date(rev.createdAt).getTime() > 2000;

              return (
                <div
                  key={rev._id}
                  className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-2.5"
                >
                  {isEditingThis ? (
                    <form onSubmit={handleUpdateReview} className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-forest-900 dark:text-gray-100">
                          Editing Your Review
                        </span>
                        <StarRating value={editRating} onChange={setEditRating} size="md" />
                      </div>
                      <input
                        type="text"
                        maxLength={120}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Review title (optional)"
                        className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-800 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                      />
                      <textarea
                        rows={3}
                        required
                        maxLength={1500}
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value)}
                        className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-800 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingReviewId(null)}
                          disabled={submittingEdit}
                        >
                          Cancel
                        </Button>
                        <Button type="submit" variant="primary" size="sm" isLoading={submittingEdit}>
                          Save Changes
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-forest-900 dark:text-gray-100">
                              {rev.customer?.name || 'Verified Customer'}
                            </span>
                            <Badge variant="success" size="sm">
                              Verified Purchase
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2">
                            <StarRating value={rev.rating} size="sm" />
                            <span className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
                              {new Date(rev.createdAt).toLocaleDateString()}
                              {wasEdited && ' (Edited)'}
                            </span>
                          </div>
                        </div>

                        {isOwner && (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={Pencil}
                              onClick={() => startEditingReview(rev)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={Trash2}
                              className="text-rose-700 dark:text-rose-400"
                              onClick={() => handleDeleteReview(rev._id)}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>

                      {rev.title && (
                        <h3 className="text-sm font-bold text-charcoal-900 dark:text-gray-100">
                          {rev.title}
                        </h3>
                      )}
                      <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed whitespace-pre-line">
                        {rev.comment}
                      </p>

                      {rev.gardenerReply && rev.gardenerReply.comment && (
                        <div className="mt-2 p-3 rounded-lg bg-forest-50 dark:bg-night-800 border border-forest-200 dark:border-night-700 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-forest-900 dark:text-sage-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Official Gardener Reply —{' '}
                              {rev.gardenerReply.gardener?.name || 'Florva Horticulturist'}
                            </span>
                            {rev.gardenerReply.repliedAt && (
                              <span className="text-[10px] text-charcoal-600 dark:text-charcoal-400">
                                {new Date(rev.gardenerReply.repliedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-charcoal-800 dark:text-gray-200">
                            {rev.gardenerReply.comment}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
