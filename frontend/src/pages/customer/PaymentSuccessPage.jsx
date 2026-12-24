import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  Loader2,
  FileText,
  Package,
  Calendar,
  CreditCard,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { paymentService } from '../../services/paymentService';

export default function PaymentSuccessPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();

  const sessionId = searchParams.get('session_id') || '';
  const typeParam = searchParams.get('type') === 'booking' ? 'booking' : 'order';
  const idParam = searchParams.get('id') || '';

  const [verifying, setVerifying] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const verify = async () => {
      if (!token || !sessionId) {
        setError('Missing payment session reference.');
        setVerifying(false);
        return;
      }
      try {
        const { ok, data } = await paymentService.verifySession(sessionId, token);
        if (!ok) {
          throw new Error(data?.error || 'Could not verify Stripe payment session.');
        }
        setResult(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setVerifying(false);
      }
    };
    verify();
  }, [token, sessionId]);

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
  });

  const targetType = result?.targetType || typeParam;
  const targetId = result?.targetId || idParam;
  const isFailed = Boolean(result?.failed || result?.paymentStatus === 'failed');
  const detailPath = targetType === 'booking' ? `/bookings/${targetId}` : `/orders/${targetId}`;
  const invoicePath =
    result?.invoiceId
      ? `/invoices/${result.invoiceId}`
      : targetType === 'booking'
        ? `/invoices/booking/${targetId}`
        : `/invoices/order/${targetId}`;

  const handleRetryPayment = async () => {
    if (!targetId) return;
    setRetrying(true);
    try {
      const res =
        targetType === 'booking'
          ? await paymentService.createBookingCheckoutSession(targetId, token)
          : await paymentService.createOrderCheckoutSession(targetId, token);

      if (!res.ok || !res.data?.checkoutUrl) {
        throw new Error(res.data?.error || 'Could not restart Stripe Checkout.');
      }
      window.location.href = res.data.checkoutUrl;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <DashboardLayout
      title="Payment Verification"
      subtitle="Confirming your Stripe Test Mode transaction directly with the backend."
      role="customer"
      sidebarLinks={sidebarLinks}
    >
      <div className="max-w-xl mx-auto py-8">
        <Card padding="p-8" className="text-center space-y-5">
          {verifying ? (
            <>
              <Loader2 className="w-10 h-10 animate-spin text-forest dark:text-sage-400 mx-auto" />
              <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100">
                Verifying Stripe Payment...
              </h2>
              <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
                Please wait while we confirm payment status from Stripe.
              </p>
            </>
          ) : error || !result?.verified ? (
            <>
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto ${
                  isFailed
                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                }`}
              >
                {isFailed ? (
                  <XCircle className="w-8 h-8" />
                ) : (
                  <AlertCircle className="w-8 h-8" />
                )}
              </div>
              <Badge variant={isFailed ? 'danger' : 'warning'} size="md">
                {isFailed ? 'Payment Failed' : 'Payment Not Confirmed Yet'}
              </Badge>
              <h2 className="text-xl font-bold text-forest-900 dark:text-gray-100">
                {isFailed ? 'Your Payment Could Not Be Completed' : 'We Could Not Confirm Payment'}
              </h2>
              <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                {result?.failureReason ||
                  error ||
                  (isFailed
                    ? `Your previous payment attempt failed. Your ${targetType === 'booking' ? 'service booking' : 'order'} is preserved so you can retry payment without creating a duplicate.`
                    : `Stripe has not marked this session as paid yet. Your ${targetType === 'booking' ? 'service booking' : 'order'} remains saved as Unpaid.`)}
              </p>
              {result?.referenceNumber && (
                <div className="bg-offwhite-100 dark:bg-night-900 rounded-xl p-4 text-xs border border-charcoal-200 dark:border-night-700 space-y-2 text-left">
                  <div className="flex justify-between">
                    <span className="text-charcoal-600 dark:text-charcoal-400">Reference</span>
                    <span className="font-mono font-bold text-forest-900 dark:text-sage-300">
                      {result.referenceNumber}
                    </span>
                  </div>
                  {result.invoiceCode && (
                    <div className="flex justify-between">
                      <span className="text-charcoal-600 dark:text-charcoal-400">Invoice Code</span>
                      <span className="font-mono font-bold text-charcoal-900 dark:text-gray-100">
                        {result.invoiceCode}
                      </span>
                    </div>
                  )}
                </div>
              )}
              {targetId && (
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Button
                    variant="primary"
                    size="md"
                    icon={CreditCard}
                    isLoading={retrying}
                    onClick={handleRetryPayment}
                  >
                    Retry Payment (Pay Now)
                  </Button>
                  <Link to={detailPath}>
                    <Button variant="outline" size="md">
                      Return to {targetType === 'booking' ? 'Booking' : 'Order'} Details
                    </Button>
                  </Link>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <Badge variant="success" size="md">
                {targetType === 'booking'
                  ? 'Payment Verified • Paid'
                  : 'Payment Verified • Paid & Confirmed'}
              </Badge>
              <h2 className="text-2xl font-bold text-forest-900 dark:text-gray-100">
                Payment Successful!
              </h2>
              <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                {targetType === 'booking'
                  ? 'Your service booking payment is verified as Paid. Booking confirmation by the gardener remains separate.'
                  : 'Your product order payment is verified as Paid, your order is now Confirmed, and your invoice has been updated.'}
              </p>
              <div className="bg-offwhite-100 dark:bg-night-900 rounded-xl p-4 text-xs border border-charcoal-200 dark:border-night-700 space-y-2 text-left">
                <div className="flex justify-between">
                  <span className="text-charcoal-600 dark:text-charcoal-400">Reference</span>
                  <span className="font-mono font-bold text-forest-900 dark:text-sage-300">
                    {result.referenceNumber}
                  </span>
                </div>
                {result.invoiceCode && (
                  <div className="flex justify-between">
                    <span className="text-charcoal-600 dark:text-charcoal-400">Invoice Code</span>
                    <span className="font-mono font-bold text-charcoal-900 dark:text-gray-100">
                      {result.invoiceCode}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link to={detailPath}>
                  <Button
                    variant="primary"
                    size="md"
                    icon={targetType === 'booking' ? Calendar : Package}
                  >
                    View {targetType === 'booking' ? 'Booking' : 'Order'} Details
                  </Button>
                </Link>
                <Link to={invoicePath}>
                  <Button variant="outline" size="md" icon={FileText}>
                    View Invoice
                  </Button>
                </Link>
              </div>
            </>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}
