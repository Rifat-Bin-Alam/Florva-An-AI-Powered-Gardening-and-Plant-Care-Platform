import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Package,
  RefreshCw,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Sprout,
  ArrowLeft,
  ClipboardCheck,
  Truck,
  ShoppingBag,
  MessageSquarePlus,
  Pencil,
  CreditCard,
  FileText,
  Eye,
  X
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import StarRating from '../../components/common/StarRating';
import CancelOrderModal from '../../components/orders/CancelOrderModal';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { orderService } from '../../services/orderService';
import { reviewService } from '../../services/reviewService';
import { paymentService } from '../../services/paymentService';
import {
  canPayOrderOnline,
  getOrderStatusMeta,
  getPaymentStatusMeta
} from '../../utils/statusBadges';

const TRACKING_STAGES = [
  { key: 'pending', label: 'Order Placed', icon: ShoppingBag, dateField: 'createdAt' },
  { key: 'confirmed', label: 'Confirmed', icon: ClipboardCheck, dateField: 'confirmedAt' },
  { key: 'completed', label: 'Completed', icon: Package, dateField: 'completedAt' },
  { key: 'delivered', label: 'Delivered', icon: Truck, dateField: 'deliveredAt' }
];

const STAGE_INDEX = {
  pending: 0,
  confirmed: 1,
  completed: 2,
  delivered: 3
};

const formatTimestamp = (value) => {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export default function OrdersPage() {
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [myReviews, setMyReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [payingOrderId, setPayingOrderId] = useState(null);

  // Review modal state (supports create and edit for delivered order items)
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchOrdersAndReviews = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [ordersResult, reviewsResult] = await Promise.all([
        orderService.getMyOrders(token),
        reviewService.getMyReviews(token)
      ]);

      if (!ordersResult.ok) throw new Error(ordersResult.data?.error || 'Failed to load orders');
      setOrders(ordersResult.data.orders || []);

      if (reviewsResult.ok) {
        setMyReviews(reviewsResult.data.reviews || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrdersAndReviews();
  }, [fetchOrdersAndReviews]);

  const reviewsByOrderItem = useMemo(() => {
    const map = {};
    myReviews.forEach((rev) => {
      const orderId = typeof rev.order === 'object' ? rev.order?._id : rev.order;
      const productId = typeof rev.product === 'object' ? rev.product?._id : rev.product;
      if (orderId && productId) {
        map[`${orderId}_${productId}`] = rev;
      }
    });
    return map;
  }, [myReviews]);

  const handleConfirmCancelOrder = async ({ reason, customReason }) => {
    if (!cancelModalOrder) return;
    setCancellingId(cancelModalOrder._id);
    try {
      const { ok, data } = await orderService.cancelOrder(
        cancelModalOrder._id,
        { reason, customReason },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to cancel order');

      showToast('Order cancelled and product stock restored.', 'info');
      setCancelModalOrder(null);
      await fetchOrdersAndReviews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const handlePayNow = async (orderId) => {
    setPayingOrderId(orderId);
    try {
      const { ok, data } = await paymentService.createOrderCheckoutSession(orderId, token);
      if (!ok || !data?.checkoutUrl) {
        throw new Error(data?.error || 'Could not start Stripe Checkout.');
      }
      window.location.href = data.checkoutUrl;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPayingOrderId(null);
    }
  };

  const openReviewModal = (order, item, existingReview = null) => {
    setReviewModal({ order, item, existingReview });
    setReviewForm({
      rating: existingReview ? existingReview.rating : 5,
      title: existingReview ? existingReview.title || '' : '',
      comment: existingReview ? existingReview.comment || '' : ''
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;

    if (!reviewForm.comment.trim()) {
      showToast('Please write a review comment before submitting.', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      const isEditing = Boolean(reviewModal.existingReview);
      const { ok, data } = isEditing
        ? await reviewService.updateReview(reviewModal.existingReview._id, payload, token)
        : await reviewService.createReview(payload, token);
      if (!ok) throw new Error(data?.error || 'Failed to save review');

      showToast(
        isEditing ? 'Your review was updated.' : 'Thank you! Your review has been published.',
        'success'
      );
      setReviewModal(null);
      await fetchOrdersAndReviews();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const statusBadgeVariant = (status) => {
    if (status === 'delivered') return 'success';
    if (status === 'confirmed' || status === 'completed') return 'info';
    if (status === 'cancelled' || status === 'refunded') return 'danger';
    return 'warning';
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
    ordersCount: orders.length
  });

  const headerActions = (
    <Button
      variant="outline"
      size="sm"
      icon={RefreshCw}
      onClick={fetchOrdersAndReviews}
      isLoading={loading}
    >
      Refresh Orders
    </Button>
  );

  return (
    <DashboardLayout
      title="My Order History & Tracking"
      subtitle="Track each order stage from confirmation through delivery, or review delivered plants."
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={headerActions}
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchOrdersAndReviews}>
            Retry
          </Button>
        </div>
      )}

      {loading && orders.length === 0 ? (
        <Card padding="p-8" className="text-center text-sm text-charcoal-600 dark:text-charcoal-300">
          Loading your orders...
        </Card>
      ) : orders.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-4">
          <Package className="w-10 h-10 text-forest-700 dark:text-sage-400 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100">
              No Orders Placed Yet
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
              Once you add plants to your cart and complete checkout, your orders will appear here.
            </p>
          </div>
          <Link to="/products" className="inline-block">
            <Button variant="primary" size="md" icon={Sprout}>
              Browse Plant Catalogue
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            // Customers can ONLY cancel orders while status is Pending
            const canCancel = order.orderStatus === 'pending';
            const isCancelledOrRefunded = ['cancelled', 'refunded'].includes(order.orderStatus);
            const currentStageIndex = STAGE_INDEX[order.orderStatus] ?? 0;
            const isDelivered = order.orderStatus === 'delivered';

            return (
              <Card key={order._id} padding="p-5" className="space-y-5">
                {/* Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-200 dark:border-night-700 pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/orders/${order._id}`}
                        className="font-mono text-sm font-bold text-forest-900 dark:text-gray-100 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <Badge variant={getOrderStatusMeta(order.orderStatus).variant} size="sm">
                        Order: {getOrderStatusMeta(order.orderStatus).label}
                      </Badge>
                      <Badge variant={getPaymentStatusMeta(order.paymentStatus).variant} size="sm">
                        Payment: {getPaymentStatusMeta(order.paymentStatus).label}
                      </Badge>
                      {order.invoiceCode && (
                        <Badge variant="default" size="sm" className="font-mono">
                          {order.invoiceCode}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                      Placed on {new Date(order.createdAt).toLocaleString()} • {order.paymentMethod}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="text-right mr-1">
                      <span className="text-[11px] text-charcoal-600 dark:text-charcoal-400 block">
                        Total
                      </span>
                      <span className="text-base font-extrabold text-forest-900 dark:text-sage-300">
                        ৳{order.totalAmount.toLocaleString()}
                      </span>
                    </div>

                    {canPayOrderOnline(order) && (
                      <Button
                        variant="primary"
                        size="sm"
                        icon={CreditCard}
                        isLoading={payingOrderId === order._id}
                        disabled={payingOrderId === order._id}
                        onClick={() => handlePayNow(order._id)}
                      >
                        {order.paymentStatus === 'failed' ? 'Retry Payment' : 'Pay Now'}
                      </Button>
                    )}

                    <Link to={`/orders/${order._id}`}>
                      <Button variant="outline" size="sm" icon={Eye}>
                        Details
                      </Button>
                    </Link>

                    <Link to={order.invoiceId ? `/invoices/${order.invoiceId}` : `/invoices/order/${order._id}`}>
                      <Button variant="outline" size="sm" icon={FileText}>
                        Invoice
                      </Button>
                    </Link>

                    {canCancel && (
                      <Button
                        variant="danger"
                        size="sm"
                        icon={XCircle}
                        isLoading={cancellingId === order._id}
                        disabled={cancellingId === order._id}
                        onClick={() => setCancelModalOrder(order)}
                      >
                        Cancel Order
                      </Button>
                    )}
                  </div>
                </div>

                {order.paymentStatus === 'failed' && canPayOrderOnline(order) && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      Your previous Stripe payment attempt failed. Your order is saved — click{' '}
                      <strong>Retry Payment</strong> to try again without creating a duplicate order.
                    </span>
                  </div>
                )}

                {/* Order Tracking Lifecycle Progress or Cancelled State */}
                {isCancelledOrRefunded ? (
                  <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-start gap-3">
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 text-xs">
                      <p className="font-bold text-rose-900 dark:text-rose-200 capitalize">
                        Order {order.orderStatus}
                      </p>
                      {order.orderStatus === 'cancelled' && order.cancellationReason && (
                        <p className="text-rose-800 dark:text-rose-200 whitespace-normal break-words leading-relaxed">
                          <span className="font-semibold">Reason:</span> {order.cancellationReason}
                        </p>
                      )}
                      {order.orderStatus === 'cancelled' && order.cancellationCustomReason && (
                        <p className="text-rose-800 dark:text-rose-300 whitespace-pre-wrap break-words leading-relaxed">
                          <span className="font-semibold">Details:</span> {order.cancellationCustomReason}
                        </p>
                      )}
                      {order.cancelledAt && (
                        <p className="text-rose-700 dark:text-rose-300">
                          Cancelled on {new Date(order.cancelledAt).toLocaleString()}
                        </p>
                      )}
                      {order.orderStatus === 'refunded' && (
                        <p className="text-rose-800 dark:text-rose-300">
                          This order has been refunded.
                        </p>
                      )}
                      {order.stockRestored && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                          Reserved nursery stock was restored on{' '}
                          {new Date(order.stockRestoredAt || order.cancelledAt).toLocaleString()}.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-offwhite-100/80 dark:bg-night-900/70 border border-charcoal-200 dark:border-night-700">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {TRACKING_STAGES.map((stage, idx) => {
                        const StageIcon = stage.icon;
                        const reached = idx <= currentStageIndex;
                        const isCurrent = idx === currentStageIndex;
                        const stageDate = order[stage.dateField];

                        return (
                          <div
                            key={stage.key}
                            className={`relative p-3 rounded-lg border transition-colors ${
                              isCurrent
                                ? 'bg-forest-50 dark:bg-forest-950/50 border-forest/50 dark:border-sage-500/50'
                                : reached
                                  ? 'bg-white dark:bg-night-800 border-emerald-300 dark:border-emerald-700/60'
                                  : 'bg-offwhite-50/70 dark:bg-night-900/40 border-charcoal-200/70 dark:border-night-800 opacity-70'
                            }`}
                          >
                            <div className="flex items-center gap-2 mb-1">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                  reached
                                    ? 'bg-forest text-white dark:bg-sage dark:text-night-950'
                                    : 'bg-charcoal-200 text-charcoal-600 dark:bg-night-700 dark:text-charcoal-400'
                                }`}
                              >
                                <StageIcon className="w-3.5 h-3.5" />
                              </div>
                              <span
                                className={`text-xs font-bold ${
                                  reached
                                    ? 'text-forest-900 dark:text-gray-100'
                                    : 'text-charcoal-600 dark:text-charcoal-400'
                                }`}
                              >
                                {stage.label}
                              </span>
                            </div>
                            <p className="text-[10px] text-charcoal-600 dark:text-charcoal-400 pl-8">
                              {stageDate
                                ? formatTimestamp(stageDate)
                                : reached
                                  ? 'Completed'
                                  : 'Awaiting step'}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Order Items + Delivered Review Trigger */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {order.items.map((item, idx) => {
                    const productId =
                      typeof item.product === 'object' ? item.product?._id : item.product;
                    const existingReview = reviewsByOrderItem[`${order._id}_${productId}`];

                    return (
                      <div
                        key={`${order._id}-${idx}`}
                        className="p-3.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 flex flex-col gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <Link
                            to={`/products/${productId}`}
                            className="w-12 h-12 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0 hover:opacity-90"
                          >
                            <ProductImage
                              src={item.image}
                              alt={item.name}
                              className="w-12 h-12 object-cover"
                            />
                          </Link>
                          <div className="min-w-0 flex-grow">
                            <Link
                              to={`/products/${productId}`}
                              className="text-xs font-bold text-forest-900 dark:text-gray-100 hover:underline truncate block"
                            >
                              {item.name}
                            </Link>
                            <p className="text-[11px] text-charcoal-600 dark:text-charcoal-300">
                              {item.quantity} × ৳{item.price.toLocaleString()} = ৳
                              {(item.quantity * item.price).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {isDelivered && (
                          <div className="pt-2 border-t border-charcoal-200/80 dark:border-night-700 flex flex-wrap items-center justify-between gap-2">
                            {existingReview ? (
                              <>
                                <div className="flex items-center gap-2">
                                  <StarRating value={existingReview.rating} size="sm" />
                                  <span className="text-[11px] font-semibold text-charcoal-700 dark:text-charcoal-300">
                                    Reviewed
                                  </span>
                                </div>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  icon={Pencil}
                                  onClick={() => openReviewModal(order, item, existingReview)}
                                >
                                  Edit Review
                                </Button>
                              </>
                            ) : (
                              <>
                                <span className="text-[11px] text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  Delivered — eligible to review
                                </span>
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon={MessageSquarePlus}
                                  onClick={() => openReviewModal(order, item, null)}
                                >
                                  Write Review
                                </Button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Write / Edit Review Modal */}
      {reviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-review-modal-title"
        >
          <Card padding="p-6" className="w-full max-w-lg space-y-4 shadow-2xl border border-charcoal-200 dark:border-night-700">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="order-review-modal-title"
                  className="text-base font-bold text-forest-900 dark:text-gray-100"
                >
                  {reviewModal.existingReview ? 'Edit Your Plant Review' : 'Write a Verified Review'}
                </h3>
                <p className="text-xs text-charcoal-600 dark:text-charcoal-400 mt-0.5">
                  {reviewModal.item.name} • Order {reviewModal.order.orderNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
                aria-label="Close review modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">
                  Rating (1 to 5 Stars)
                </label>
                <div className="flex items-center gap-3">
                  <StarRating
                    value={reviewForm.rating}
                    onChange={(val) => setReviewForm((prev) => ({ ...prev, rating: val }))}
                    size="lg"
                  />
                  <span className="text-xs font-bold text-forest-900 dark:text-sage-300">
                    {reviewForm.rating} / 5
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="order-review-title"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200"
                >
                  Review Title (Optional)
                </label>
                <input
                  id="order-review-title"
                  type="text"
                  maxLength={120}
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Healthy leaves and sturdy packaging"
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="order-review-comment"
                  className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200"
                >
                  Written Review *
                </label>
                <textarea
                  id="order-review-comment"
                  rows={4}
                  required
                  maxLength={1500}
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value }))}
                  placeholder="Share how the plant arrived, its foliage quality, and how it settled in..."
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-charcoal-100 dark:border-night-700">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setReviewModal(null)}
                  disabled={submittingReview}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={submittingReview}>
                  {reviewModal.existingReview ? 'Update Review' : 'Submit Review'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
      <CancelOrderModal
        isOpen={Boolean(cancelModalOrder)}
        order={cancelModalOrder}
        submitting={Boolean(cancelModalOrder && cancellingId === cancelModalOrder._id)}
        onClose={() => setCancelModalOrder(null)}
        onConfirm={handleConfirmCancelOrder}
      />
    </DashboardLayout>
  );
}
