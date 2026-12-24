import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Clock,
  Truck,
  ClipboardCheck,
  MapPin,
  Phone,
  FileText,
  Eye,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { orderService } from '../../services/orderService';
import { getOrderStatusMeta, getPaymentStatusMeta } from '../../utils/statusBadges';

const STATUS_TABS = [
  { key: 'all', label: 'All Orders' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'completed', label: 'Completed' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

const NEXT_STATUS_ACTION = {
  pending: {
    nextStatus: 'confirmed',
    label: 'Confirm Order',
    icon: ClipboardCheck,
    title: 'Confirm Customer Order?',
    description:
      'Confirming this order signals to the customer that you have accepted it and are ready to begin preparation. Stock was already reserved at checkout.',
  },
  confirmed: {
    nextStatus: 'completed',
    label: 'Mark as Completed',
    icon: CheckCircle2,
    title: 'Mark Order Preparation Completed?',
    description:
      'Mark this order as completed once all plant specimens are packed and ready for handoff or delivery.',
  },
  completed: {
    nextStatus: 'delivered',
    label: 'Mark as Delivered',
    icon: Truck,
    title: 'Mark Order as Delivered?',
    description:
      'Confirm delivery to complete the order lifecycle. Customers will then be eligible to write verified reviews for the delivered items.',
  },
};

const formatDateTime = (value) => {
  if (!value) return null;
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function OrderOversightTable({ onInventoryChanged, readOnly = false }) {
  const { token, showToast } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');

  const [confirmModal, setConfirmModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [collapsedCancelIds, setCollapsedCancelIds] = useState({});

  const toggleCancelDetails = (orderId) => {
    setCollapsedCancelIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await orderService.getAllOrders({}, token);
      if (!ok) throw new Error(data?.error || 'Failed to load orders');
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const statusCounts = useMemo(() => {
    const counts = { all: orders.length, pending: 0, confirmed: 0, completed: 0, delivered: 0, cancelled: 0 };
    orders.forEach((order) => {
      if (Object.prototype.hasOwnProperty.call(counts, order.orderStatus)) {
        counts[order.orderStatus] += 1;
      }
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') return orders;
    return orders.filter((order) => order.orderStatus === statusFilter);
  }, [orders, statusFilter]);

  const executeAction = async () => {
    if (!confirmModal) return;
    const { order, type, nextStatus } = confirmModal;

    setBusyId(order._id);
    try {
      let result;
      if (type === 'advance') {
        result = await orderService.updateOrderStatus(order._id, nextStatus, token);
      } else if (type === 'cancel') {
        result = await orderService.cancelOrder(
          order._id,
          cancelReason.trim() || 'Cancelled by nursery staff',
          token
        );
      } else {
        result = await orderService.refundOrder(order._id, token);
      }

      if (!result.ok) throw new Error(result.data?.error || 'Order action failed');

      showToast(result.data?.message || 'Order updated successfully', 'success');
      setConfirmModal(null);
      setCancelReason('');
      await fetchOrders();
      onInventoryChanged?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openStatusConfirmation = (order, transitionConfig) => {
    setCancelReason('');
    setConfirmModal({
      type: 'advance',
      order,
      nextStatus: transitionConfig.nextStatus,
      title: transitionConfig.title,
      description: transitionConfig.description,
      confirmLabel: transitionConfig.label,
      tone: 'primary',
    });
  };

  const openCancelConfirmation = (order) => {
    setCancelReason('');
    setConfirmModal({
      type: 'cancel',
      order,
      title: `Cancel Order ${order.orderNumber}?`,
      description:
        'Cancelling this order immediately stops fulfillment and automatically restores its reserved product stock back into nursery inventory.',
      confirmLabel: 'Confirm Cancellation',
      tone: 'danger',
    });
  };

  const openRefundConfirmation = (order) => {
    setCancelReason('');
    setConfirmModal({
      type: 'refund',
      order,
      title: `Issue Refund for ${order.orderNumber}?`,
      description:
        'Mark this paid order as refunded. If inventory has not been restored yet, it will be restored automatically.',
      confirmLabel: 'Confirm Refund',
      tone: 'warning',
    });
  };

  const statusBadgeVariant = (status) => {
    if (status === 'delivered') return 'success';
    if (status === 'confirmed' || status === 'completed') return 'info';
    if (status === 'cancelled' || status === 'refunded') return 'danger';
    return 'warning';
  };

  return (
    <>
      <Card padding="p-0" className="overflow-hidden">
        <div className="px-5 py-4 border-b border-charcoal-200 dark:border-night-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
              {readOnly
                ? `Platform Order Monitoring (${orders.length})`
                : `Order Lifecycle Management (${orders.length})`}
            </h2>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              {readOnly
                ? 'Read-only platform visibility. Individual shops confirm, prepare, and deliver their own orders.'
                : 'Advance your shop orders step by step: Pending → Confirmed → Completed → Delivered.'}
            </p>
          </div>
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchOrders} isLoading={loading}>
            Refresh
          </Button>
        </div>

        <div className="px-5 py-3 bg-offwhite-100/70 dark:bg-night-900/50 border-b border-charcoal-200 dark:border-night-700 flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => {
            const isActive = statusFilter === tab.key;
            const count = statusCounts[tab.key] ?? 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-forest text-white shadow-sm dark:bg-sage dark:text-night-950'
                    : 'bg-white dark:bg-night-800 text-charcoal-700 dark:text-charcoal-200 border border-charcoal-200 dark:border-night-700 hover:bg-offwhite-200/70 dark:hover:bg-night-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isActive
                      ? 'bg-white/20 text-white dark:bg-night-950/20 dark:text-night-950'
                      : 'bg-offwhite-200 dark:bg-night-700 text-charcoal-700 dark:text-charcoal-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="m-4 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && orders.length === 0 ? (
          <div className="p-8 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
            Loading platform orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Package className="w-8 h-8 text-charcoal-400 dark:text-night-500 mx-auto" />
            <p className="text-xs font-semibold text-charcoal-700 dark:text-gray-200">
              {statusFilter === 'all' ? 'No Orders Found' : `No ${statusFilter} orders`}
            </p>
            <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
              {statusFilter === 'all'
                ? 'Customer orders will appear here automatically after checkout.'
                : 'Switch tabs or refresh to inspect other order stages.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-offwhite-100 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-3.5 py-3 font-semibold">Order & Dates</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Products</th>
                  <th className="px-3 py-3 font-semibold">Total</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3.5 py-3 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
                {filteredOrders.map((order) => {
                  const transition = NEXT_STATUS_ACTION[order.orderStatus];
                  const canCancel = ['pending', 'confirmed'].includes(order.orderStatus);
                  const canRefund = order.paymentStatus === 'paid' && order.orderStatus !== 'refunded';
                  const isBusy = busyId === order._id;
                  const hasCustomCancelReason =
                    order.orderStatus === 'cancelled' && Boolean(order.cancellationCustomReason);
                  // Default expanded so gardeners immediately read long cancellation explanations without truncation
                  const showCancelPanel =
                    hasCustomCancelReason && !collapsedCancelIds[order._id];

                  return (
                    <React.Fragment key={order._id}>
                    <tr className="align-top hover:bg-offwhite-100/60 dark:hover:bg-night-900/40">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-forest-900 dark:text-gray-100">
                          {order.orderNumber}
                        </div>
                        <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{formatDateTime(order.createdAt)}</span>
                        </div>
                        <div className="text-[11px] text-charcoal-500 dark:text-charcoal-400 mt-0.5">
                          {order.paymentMethod} • <span className="capitalize">{order.paymentStatus}</span>
                        </div>
                      </td>

                      <td className="px-3 py-3 max-w-[170px]">
                        <div className="font-semibold text-charcoal-900 dark:text-gray-100 truncate">
                          {order.customer?.name || order.shippingAddress?.fullName}
                        </div>
                        {order.customer?.email && (
                          <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 truncate">
                            {order.customer.email}
                          </div>
                        )}
                        {order.shippingAddress?.phone && (
                          <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{order.shippingAddress.phone}</span>
                          </div>
                        )}
                        {order.shippingAddress?.city && (
                          <div className="text-[11px] text-charcoal-600 dark:text-charcoal-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {order.shippingAddress.street}, {order.shippingAddress.city}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 max-w-[190px]">
                        <ul className="space-y-1 text-charcoal-800 dark:text-gray-200">
                          {order.items.map((item, idx) => (
                            <li key={`${order._id}-item-${idx}`} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-medium truncate">
                                {item.name} ×{item.quantity}
                              </span>
                              <span className="text-charcoal-600 dark:text-charcoal-400 font-mono shrink-0">
                                ৳{(item.price * item.quantity).toLocaleString()}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-bold text-forest-900 dark:text-sage-300">
                          ৳{(order.shopSubtotal ?? order.totalAmount).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-charcoal-500 dark:text-charcoal-400">
                          {order.shopSubtotal !== undefined
                            ? 'Shop item subtotal'
                            : order.shippingFee > 0
                              ? `Incl. ৳${order.shippingFee} shipping`
                              : 'Free shipping'}
                        </div>
                      </td>

                      <td className="px-3 py-3 space-y-1 min-w-[135px]">
                        <Badge variant={getOrderStatusMeta(order.orderStatus).variant} size="sm">
                          {getOrderStatusMeta(order.orderStatus).label}
                        </Badge>
                        <div>
                          <Badge variant={getPaymentStatusMeta(order.paymentStatus).variant} size="sm">
                            Pay: {getPaymentStatusMeta(order.paymentStatus).label}
                          </Badge>
                        </div>
                        {order.invoiceCode && (
                          <Link
                            to={order.invoiceId ? `/invoices/${order.invoiceId}` : `/invoices/order/${order._id}`}
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-forest-700 dark:text-sage-300 hover:underline pt-0.5"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span>{order.invoiceCode}</span>
                          </Link>
                        )}
                        {order.confirmedAt && (
                          <div className="text-[10px] text-charcoal-600 dark:text-charcoal-400">
                            Confirmed: {formatDateTime(order.confirmedAt)}
                          </div>
                        )}
                        {order.completedAt && (
                          <div className="text-[10px] text-charcoal-600 dark:text-charcoal-400">
                            Completed: {formatDateTime(order.completedAt)}
                          </div>
                        )}
                        {order.deliveredAt && (
                          <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                            Delivered: {formatDateTime(order.deliveredAt)}
                          </div>
                        )}
                        {order.cancelledAt && (
                          <div className="text-[10px] text-rose-700 dark:text-rose-400">
                            Cancelled: {formatDateTime(order.cancelledAt)}
                          </div>
                        )}
                        {order.orderStatus === 'cancelled' && (
                          <div className="mt-1 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] space-y-1 text-rose-900 dark:text-rose-200">
                            {order.cancelledByRole && (
                              <p className="font-semibold capitalize whitespace-normal break-words">
                                Cancelled by {order.cancelledByRole}
                              </p>
                            )}
                            {order.cancellationReason && (
                              <p className="whitespace-normal break-words leading-snug">
                                <span className="font-semibold">Reason:</span> {order.cancellationReason}
                              </p>
                            )}
                            {hasCustomCancelReason && (
                              <button
                                type="button"
                                onClick={() => toggleCancelDetails(order._id)}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-800 dark:text-rose-300 hover:underline cursor-pointer"
                              >
                                {showCancelPanel ? (
                                  <>
                                    <ChevronUp className="w-3 h-3 shrink-0" />
                                    <span>Hide explanation</span>
                                  </>
                                ) : (
                                  <>
                                    <ChevronDown className="w-3 h-3 shrink-0" />
                                    <span>Show full explanation</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        )}
                        {order.stockRestored && (
                          <span className="block text-[10px] font-medium text-charcoal-600 dark:text-charcoal-400">
                            Stock restored
                          </span>
                        )}
                      </td>

                      <td className="px-3.5 py-3 min-w-[155px]">
                        {readOnly ? (
                          <div className="flex flex-col items-start gap-1.5">
                            <Link to={`/orders/${order._id}`}>
                              <Button variant="outline" size="sm" icon={Eye}>
                                View Details
                              </Button>
                            </Link>
                            <span className="inline-block text-[10px] font-semibold text-charcoal-600 dark:text-charcoal-400 bg-offwhite-100 dark:bg-night-900 px-2 py-0.5 rounded-md border border-charcoal-200 dark:border-night-700">
                              Shop-managed (Read-Only)
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-1.5">
                            <Link to={`/orders/${order._id}`}>
                              <Button variant="outline" size="sm" icon={Eye}>
                                View Details
                              </Button>
                            </Link>
                            {transition ? (
                              <Button
                                variant="primary"
                                size="sm"
                                icon={transition.icon}
                                disabled={isBusy}
                                isLoading={isBusy}
                                onClick={() => openStatusConfirmation(order, transition)}
                              >
                                {transition.label}
                              </Button>
                            ) : (
                              <span className="text-[11px] font-medium text-charcoal-500 dark:text-charcoal-400">
                                {order.orderStatus === 'delivered'
                                  ? 'Lifecycle complete'
                                  : 'No further status action'}
                              </span>
                            )}

                            <div className="flex flex-wrap items-center gap-1.5">
                              {canCancel && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={XCircle}
                                  disabled={isBusy}
                                  onClick={() => openCancelConfirmation(order)}
                                  className="text-rose-700 dark:text-rose-400"
                                >
                                  Cancel
                                </Button>
                              )}
                              {canRefund && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  icon={RotateCcw}
                                  disabled={isBusy}
                                  onClick={() => openRefundConfirmation(order)}
                                  className="text-amber-800 dark:text-amber-300"
                                >
                                  Refund
                                </Button>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                    {showCancelPanel && (
                      <tr className="bg-rose-50/70 dark:bg-rose-950/20">
                        <td colSpan={6} className="px-4 py-3 border-t border-rose-200/80 dark:border-rose-900/60">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-[11px] font-bold uppercase tracking-wide text-rose-900 dark:text-rose-200">
                                Full Cancellation Explanation — {order.cancellationReason}
                              </p>
                              <p className="text-xs text-charcoal-900 dark:text-gray-100 whitespace-pre-wrap break-words leading-relaxed">
                                {order.cancellationCustomReason}
                              </p>
                            </div>
                            <Link
                              to={`/orders/${order._id}`}
                              className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-rose-800 dark:text-rose-300 hover:underline"
                            >
                              <Eye className="w-3.5 h-3.5 shrink-0" />
                              <span>Open Full Order Details</span>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-confirm-title"
        >
          <Card padding="p-6" className="w-full max-w-md space-y-4 shadow-2xl border border-charcoal-200 dark:border-night-700">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="order-confirm-title" className="text-base font-bold text-forest-900 dark:text-gray-100">
                  {confirmModal.title}
                </h3>
                <p className="text-xs font-mono text-charcoal-600 dark:text-charcoal-400 mt-0.5">
                  Order: {confirmModal.order.orderNumber} • Total: ৳{confirmModal.order.totalAmount.toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="p-1 rounded-lg text-charcoal-500 hover:bg-offwhite-200 dark:hover:bg-night-700 cursor-pointer"
                aria-label="Close confirmation dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-charcoal-700 dark:text-charcoal-300">
              {confirmModal.description}
            </p>

            {confirmModal.type === 'cancel' && (
              <div className="space-y-1.5">
                <label htmlFor="cancel-reason-input" className="block text-xs font-semibold text-charcoal-800 dark:text-gray-200">
                  Cancellation reason (optional)
                </label>
                <input
                  id="cancel-reason-input"
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Requested by customer before dispatch"
                  className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-charcoal-100 dark:border-night-700">
              <Button variant="outline" size="sm" onClick={() => setConfirmModal(null)} disabled={busyId === confirmModal.order._id}>
                Keep Current Status
              </Button>
              <Button
                variant={confirmModal.tone === 'danger' ? 'danger' : 'primary'}
                size="sm"
                onClick={executeAction}
                isLoading={busyId === confirmModal.order._id}
              >
                {confirmModal.confirmLabel}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
