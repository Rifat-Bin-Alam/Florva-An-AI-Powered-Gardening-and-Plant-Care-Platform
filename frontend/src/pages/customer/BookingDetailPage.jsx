import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useLocation, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  CreditCard,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserCheck,
  History,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { bookingService } from '../../services/bookingService';
import { paymentService } from '../../services/paymentService';
import {
  canPayBookingOnline,
  getBookingStatusMeta,
  getPaymentStatusMeta,
} from '../../utils/statusBadges';

export default function BookingDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const justCreated = searchParams.get('created') === '1';

  const { token, showToast } = useAuth();
  const { cartCount } = useCart();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const fetchBooking = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await bookingService.getBookingById(id, token);
      if (!ok) throw new Error(data?.error || 'Could not load booking details');
      setBooking(data.booking);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    fetchBooking();
  }, [fetchBooking]);

  const handlePayNow = async () => {
    if (!booking) return;
    setPaying(true);
    try {
      const { ok, data } = await paymentService.createBookingCheckoutSession(booking._id, token);
      if (!ok || !data?.checkoutUrl) {
        throw new Error(data?.error || 'Could not launch Stripe Checkout.');
      }
      window.location.href = data.checkoutUrl;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPaying(false);
    }
  };

  const handleCancel = async () => {
    if (!booking) return;
    setCancelling(true);
    try {
      const { ok, data } = await bookingService.cancelBooking(booking._id, 'Cancelled by customer', token);
      if (!ok) throw new Error(data?.error || 'Failed to cancel booking');
      showToast('Service booking cancelled.', 'info');
      await fetchBooking();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
  });

  const bookingMeta = getBookingStatusMeta(booking?.status);
  const payMeta = getPaymentStatusMeta(booking?.paymentStatus);
  const showPayNow = canPayBookingOnline(booking);
  const history = Array.isArray(booking?.statusHistory) ? booking.statusHistory : [];

  return (
    <DashboardLayout
      title={booking ? `Booking ${booking.bookingNumber}` : 'Booking Confirmation'}
      subtitle="View booking status, separate payment status, gardener updates, and invoice."
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={
        <Link to="/bookings">
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            All Bookings
          </Button>
        </Link>
      }
    >
      {justCreated && booking && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-emerald-900 dark:text-emerald-200">
              Booking Request Submitted — {booking.bookingNumber}
            </p>
            <p className="text-emerald-800 dark:text-emerald-300">
              Your request is saved with status <strong>Pending Confirmation</strong> and payment status <strong>Unpaid</strong>.
              You can pay online via Stripe now or anytime later from your bookings page.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card padding="p-8" className="text-center text-xs text-charcoal-600 dark:text-charcoal-400">
          Loading booking details...
        </Card>
      ) : booking ? (
        <div className="space-y-5">
          <Card padding="p-6" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-charcoal-200 dark:border-night-700 pb-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-lg font-bold text-forest-900 dark:text-gray-100">
                    {booking.bookingNumber}
                  </span>
                  <Badge variant={bookingMeta.variant} size="sm">
                    Booking: {bookingMeta.label}
                  </Badge>
                  <Badge variant={payMeta.variant} size="sm">
                    Payment: {payMeta.label}
                  </Badge>
                  {booking.invoiceCode && (
                    <Badge variant="default" size="sm" className="font-mono">
                      {booking.invoiceCode}
                    </Badge>
                  )}
                </div>
                <h2 className="text-xl font-bold text-charcoal-900 dark:text-gray-100">
                  {booking.serviceName}
                </h2>
                <p className="text-base font-extrabold text-forest-800 dark:text-sage-300">
                  ৳{Number(booking.servicePrice).toLocaleString()} BDT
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
                    {booking.paymentStatus === 'failed'
                      ? 'Retry Payment (Stripe)'
                      : 'Pay Now (Stripe)'}
                  </Button>
                )}
                <Link to={booking.invoiceId ? `/invoices/${booking.invoiceId}` : `/invoices/booking/${booking._id}`}>
                  <Button variant="outline" size="sm" icon={FileText}>
                    View Invoice
                  </Button>
                </Link>
                {booking.status === 'pending' && (
                  <Button
                    variant="danger"
                    size="sm"
                    icon={XCircle}
                    isLoading={cancelling}
                    onClick={handleCancel}
                  >
                    Cancel Booking
                  </Button>
                )}
              </div>
            </div>

            {booking.paymentStatus === 'failed' && showPayNow && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>
                  Your previous Stripe payment attempt failed. Your booking is preserved — click{' '}
                  <strong>Retry Payment (Stripe)</strong> to try again on this same booking without creating a duplicate.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-2">
                <p className="font-bold text-forest-900 dark:text-sage-300">Appointment Details</p>
                <p className="flex items-center gap-1.5 text-charcoal-700 dark:text-charcoal-300">
                  <Calendar className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400" />
                  <span>{new Date(booking.preferredDate).toLocaleDateString()}</span>
                </p>
                <p className="flex items-center gap-1.5 text-charcoal-700 dark:text-charcoal-300">
                  <Clock className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400" />
                  <span>
                    {booking.preferredTime}
                    {booking.serviceDuration ? ` (${booking.serviceDuration})` : ''}
                  </span>
                </p>
                <p className="flex items-center gap-1.5 text-charcoal-700 dark:text-charcoal-300">
                  <MapPin className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400" />
                  <span>{booking.serviceAddress}</span>
                </p>
                {booking.notes && (
                  <p className="pt-1 text-charcoal-600 dark:text-charcoal-400">
                    <span className="font-semibold">Your Notes:</span> {booking.notes}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-2">
                <p className="font-bold text-forest-900 dark:text-sage-300 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Assigned Gardener</span>
                </p>
                <p className="font-semibold text-charcoal-900 dark:text-gray-100">
                  {booking.gardener?.shopInfo?.shopName
                    ? `${booking.gardener.shopInfo.shopName} — ${booking.gardener.name}`
                    : booking.gardener?.name || 'Assigned Gardener'}
                </p>
                {booking.gardener?.specialty && (
                  <p className="text-charcoal-600 dark:text-charcoal-400">{booking.gardener.specialty}</p>
                )}
                {booking.gardener?.phone && (
                  <p className="text-charcoal-600 dark:text-charcoal-400">Phone: {booking.gardener.phone}</p>
                )}
                {booking.paidAt && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1">
                    Paid via Stripe on {new Date(booking.paidAt).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </Card>

          <Card padding="p-6" className="space-y-4">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2">
              <History className="w-4 h-4 text-forest-700 dark:text-sage-400" />
              <span>Status Updates & Timeline</span>
            </h3>

            {booking.statusNote && (
              <div className="p-3.5 rounded-lg bg-forest-50 dark:bg-night-700/60 border border-forest-200 dark:border-night-600 text-xs text-forest-900 dark:text-sage-200">
                <span className="font-semibold">Latest Update:</span> {booking.statusNote}
              </div>
            )}

            {history.length === 0 ? (
              <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                No status updates recorded yet.
              </p>
            ) : (
              <ol className="space-y-3 border-l-2 border-forest-200 dark:border-night-700 pl-4">
                {[...history].reverse().map((entry, idx) => {
                  const meta = getBookingStatusMeta(entry.status);
                  return (
                    <li key={idx} className="relative space-y-1 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-forest dark:bg-sage-400 absolute -left-[21px] top-1" />
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={meta.variant} size="sm">{meta.label}</Badge>
                        <span className="text-[11px] text-charcoal-500 dark:text-charcoal-400 capitalize">
                          by {entry.updatedByRole || 'system'} • {new Date(entry.updatedAt).toLocaleString()}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="text-charcoal-700 dark:text-charcoal-300">{entry.note}</p>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      ) : null}
    </DashboardLayout>
  );
}
