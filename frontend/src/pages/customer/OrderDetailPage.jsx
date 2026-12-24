import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  CreditCard,
  FileText,
  MapPin,
  Phone,
  XCircle,
  AlertTriangle,
  Package,
  ClipboardCheck,
  Truck,
  ShoppingBag,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import CancelOrderModal from '../../components/orders/CancelOrderModal';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  getAdminSidebarLinks,
  getCustomerSidebarLinks,
  getGardenerSidebarLinks,
} from '../../utils/roleNavigation';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import {
  canPayOrderOnline,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from '../../utils/statusBadges';

const TRACKING_STAGES = [
  { key: 'pending', label: 'Order Placed', icon: ShoppingBag, dateField: 'createdAt' },
  { key: 'confirmed', label: 'Confirmed', icon: ClipboardCheck, dateField: 'confirmedAt' },
  { key: 'completed', label: 'Completed', icon: Package, dateField: 'completedAt' },
  { key: 'delivered', label: 'Delivered', icon: Truck, dateField: 'deliveredAt' },
];
const STAGE_INDEX = { pending: 0, confirmed: 1, completed: 2, delivered: 3 };

export default function OrderDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, token, showToast } = useAuth();
  const { cartCount } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await orderService.getOrderById(id, token);
      if (!ok) throw new Error(data?.error || 'Could not load order details');
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handlePayNow = async () => {
    if (!order) return;
    setPaying(true);
    try {
      const { ok, data } = await paymentService.createOrderCheckoutSession(order._id, token);
      if (!ok || !data?.checkoutUrl) {
        throw new Error(data?.error || 'Failed to launch Stripe Checkout.');
      }
      window.location.href = data.checkoutUrl;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPaying(false);
    }
  };

  const handleConfirmCancelOrder = async ({ reason, customReason }) => {
    if (!order) return;
    setCancelling(true);
    try {
      const { ok, data } = await orderService.cancelOrder(
        order._id,
        { reason, customReason },
        token
      );
      if (!ok) throw new Error(data?.error || 'Failed to cancel order');
      showToast('Order cancelled and stock restored.', 'info');
      setShowCancelModal(false);
      await fetchOrder();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const userRole = user?.role || 'customer';
  const isCustomer = userRole === 'customer';
  const sidebarLinks =
    userRole === 'admin'
      ? getAdminSidebarLinks({ pathname: location.pathname })
      : userRole === 'gardener'
        ? getGardenerSidebarLinks({ pathname: location.pathname })
        : getCustomerSidebarLinks({
            pathname: location.pathname,
            search: location.search,
            cartCount,
          });
  const backPath =
    userRole === 'admin'
      ? '/admin'
      : userRole === 'gardener'
        ? '/gardener?tab=orders'
        : '/orders';

  const orderMeta = getOrderStatusMeta(order?.orderStatus);
  const payMeta = getPaymentStatusMeta(order?.paymentStatus);
  const activeStage = order ? STAGE_INDEX[order.orderStatus] ?? -1 : -1;
  // Payment and cancellation actions are strictly for the customer owner
  const showPayNow = isCustomer && canPayOrderOnline(order);
  const canCancel = isCustomer && order && order.orderStatus === 'pending';

  return (
    <DashboardLayout
      title={order ? `Order ${order.orderNumber}` : 'Order Details'}
      subtitle="Full order summary, delivery progress, payment status, and invoice access."
      role={userRole}
      sidebarLinks={sidebarLinks}
      headerActions={
        <Link to={backPath}>
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            Back to Orders
          </Button>
        </Link>
      }
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading order details...
        </Card>
      ) : order ? (
        <div className="space-y-5">
          <Card padding="p-6" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-charcoal-200 dark:border-night-700 pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-bold text-forest-900 dark:text-gray-100">
                    {order.orderNumber}
                  </span>
                  <Badge variant={orderMeta.variant} size="sm">
                    Order: {orderMeta.label}
                  </Badge>
                  <Badge variant={payMeta.variant} size="sm">
                    Payment: {payMeta.label}
                  </Badge>
                </div>
                <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                  Placed on {new Date(order.createdAt).toLocaleString()} • {order.paymentMethod}
                  {order.invoiceCode && (
                    <>
                      {' '}• Invoice: <span className="font-mono font-semibold">{order.invoiceCode}</span>
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {showPayNow && (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={CreditCard}
                    isLoading={paying}
                    onClick={handlePayNow}
                  >
                    {order.paymentStatus === 'failed'
                      ? 'Retry Payment (Stripe)'
                      : 'Pay Now (Stripe)'}
                  </Button>
                )}
                <Link to={order.invoiceId ? `/invoices/${order.invoiceId}` : `/invoices/order/${order._id}`}>
                  <Button variant="outline" size="sm" icon={FileText}>
                    View Invoice
                  </Button>
                </Link>
                {canCancel && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={XCircle}
                    isLoading={cancelling}
                    onClick={() => setShowCancelModal(true)}
                  >
                    Cancel Order
                  </Button>
                )}
              </div>
            </div>

            {order.orderStatus === 'cancelled' && (
              <div className="w-full p-4 sm:p-5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-800 flex items-start gap-3 text-xs">
                <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="w-full min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-sm text-rose-900 dark:text-rose-200">
                      Order Cancelled
                    </p>
                    {order.cancelledByRole && (
                      <Badge variant="danger" size="sm" className="capitalize">
                        Cancelled by {order.cancelledByRole}
                      </Badge>
                    )}
                  </div>
                  {order.cancellationReason && (
                    <p className="text-rose-900 dark:text-rose-100 whitespace-normal break-words leading-relaxed">
                      <span className="font-semibold">Reason:</span> {order.cancellationReason}
                    </p>
                  )}
                  {order.cancellationCustomReason && (
                    <div className="w-full p-3 rounded-lg bg-white/80 dark:bg-night-900/70 border border-rose-200 dark:border-rose-800/80 space-y-1">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-300">
                        Customer Explanation
                      </p>
                      <p className="text-xs text-charcoal-900 dark:text-gray-100 whitespace-pre-wrap break-words leading-relaxed">
                        {order.cancellationCustomReason}
                      </p>
                    </div>
                  )}
                  {order.cancelledAt && (
                    <p className="text-rose-700 dark:text-rose-300">
                      Cancelled on {new Date(order.cancelledAt).toLocaleString()}
                    </p>
                  )}
                  {order.stockRestored && (
                    <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
                      Reserved product stock was restored once. Original invoice remains available for audit purposes.
                    </p>
                  )}
                </div>
              </div>
            )}

            {order.paymentStatus === 'failed' && showPayNow && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Your previous Stripe payment attempt failed. Your order is preserved — click{' '}
                  <strong>Retry Payment (Stripe)</strong> to try again on this same order without creating a duplicate.
                </span>
              </div>
            )}

            {activeStage >= 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {TRACKING_STAGES.map((stage, idx) => {
                  const IconComp = stage.icon;
                  const done = idx <= activeStage;
                  const ts = order[stage.dateField];
                  return (
                    <div
                      key={stage.key}
                      className={`p-3 rounded-xl border text-xs ${
                        done
                          ? 'bg-forest-50 dark:bg-night-700 border-forest-300 dark:border-sage-500 text-forest-900 dark:text-sage-200'
                          : 'bg-offwhite-100 dark:bg-night-900 border-charcoal-200 dark:border-night-700 text-charcoal-500'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        <IconComp className="w-3.5 h-3.5" />
                        <span>{stage.label}</span>
                      </div>
                      {ts && (
                        <p className="text-[10px] mt-1 opacity-80">
                          {new Date(ts).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1.5">
                <p className="font-bold text-forest-900 dark:text-sage-300">Delivery Details</p>
                <p className="font-semibold text-charcoal-900 dark:text-gray-100">
                  {order.shippingAddress?.fullName}
                </p>
                <p className="flex items-center gap-1 text-charcoal-700 dark:text-charcoal-300">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>{order.shippingAddress?.phone}</span>
                </p>
                <p className="flex items-center gap-1 text-charcoal-700 dark:text-charcoal-300">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {[order.shippingAddress?.street, order.shippingAddress?.city, order.shippingAddress?.postalCode]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1.5">
                <p className="font-bold text-forest-900 dark:text-sage-300">Payment Summary</p>
                {order.shopSubtotal !== undefined ? (
                  <div className="flex justify-between font-extrabold text-sm text-forest-900 dark:text-gray-100 pt-1">
                    <span>Shop Item Subtotal</span>
                    <span>৳{Number(order.shopSubtotal).toLocaleString()} BDT</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-charcoal-600 dark:text-charcoal-400">Subtotal</span>
                      <span>৳{Number(order.subtotal).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-charcoal-600 dark:text-charcoal-400">Delivery Fee</span>
                      <span>{order.shippingFee === 0 ? 'Free' : `৳${order.shippingFee}`}</span>
                    </div>
                    <div className="flex justify-between font-extrabold text-sm text-forest-900 dark:text-gray-100 pt-1.5 border-t border-charcoal-200 dark:border-night-700">
                      <span>Total Amount</span>
                      <span>৳{Number(order.totalAmount).toLocaleString()} BDT</span>
                    </div>
                  </>
                )}
                {order.paidAt && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1">
                    Paid on {new Date(order.paidAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </Card>

          <Card padding="p-6" className="space-y-3">
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Order Items ({order.items?.length || 0})
            </h2>
            <div className="divide-y divide-charcoal-200 dark:divide-night-700">
              {(order.items || []).map((item, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-700 shrink-0">
                      <ProductImage src={item.image} alt={item.name} className="w-12 h-12 object-cover" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-charcoal-900 dark:text-gray-100 truncate">{item.name}</p>
                      <p className="text-charcoal-600 dark:text-charcoal-400">
                        {item.category} • {item.quantity} × ৳{Number(item.price).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <span className="font-bold text-forest-900 dark:text-sage-300 shrink-0">
                    ৳{(item.price * item.quantity).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}
      <CancelOrderModal
        isOpen={showCancelModal}
        order={order}
        submitting={cancelling}
        onClose={() => setShowCancelModal(false)}
        onConfirm={handleConfirmCancelOrder}
      />
    </DashboardLayout>
  );
}
