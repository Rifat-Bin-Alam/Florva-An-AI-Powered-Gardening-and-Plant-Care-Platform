import React, { useState, useEffect } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { XCircle, CreditCard, ArrowLeft } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { paymentService } from '../../services/paymentService';

export default function PaymentCancelPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { token, showToast } = useAuth();
  const { cartCount } = useCart();

  const targetType = searchParams.get('type') === 'booking' ? 'booking' : 'order';
  const targetId = searchParams.get('id') || '';

  const [retrying, setRetrying] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('unpaid');

  useEffect(() => {
    if (!token || !targetId) return;
    paymentService
      .cancelSession(targetType, targetId, token)
      .then((res) => {
        if (res?.ok && res.data?.paymentStatus) {
          setPaymentStatus(res.data.paymentStatus);
        }
      })
      .catch(() => {});
  }, [token, targetType, targetId]);

  const isFailed = paymentStatus === 'failed';

  const handleRetryPayment = async () => {
    if (!targetId) return;
    setRetrying(true);
    try {
      const res =
        targetType === 'booking'
          ? await paymentService.createBookingCheckoutSession(targetId, token)
          : await paymentService.createOrderCheckoutSession(targetId, token);

      if (!res.ok || !res.data?.checkoutUrl) {
        throw new Error(res.data?.error || 'Could not reopen Stripe Checkout.');
      }
      window.location.href = res.data.checkoutUrl;
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRetrying(false);
    }
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
  });

  const detailPath = targetType === 'booking' ? `/bookings/${targetId}` : `/orders/${targetId}`;
  const listPath = targetType === 'booking' ? '/bookings' : '/orders';

  return (
    <DashboardLayout
      title={isFailed ? 'Payment Failed' : 'Payment Cancelled'}
      subtitle={
        isFailed
          ? 'Your previous payment attempt failed — your record is preserved so you can retry.'
          : 'Your order or booking is preserved as Unpaid — no duplicate record was created.'
      }
      role="customer"
      sidebarLinks={sidebarLinks}
    >
      <div className="max-w-xl mx-auto py-8">
        <Card padding="p-8" className="text-center space-y-5">
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto ${
              isFailed
                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
            }`}
          >
            <XCircle className="w-8 h-8" />
          </div>
          <Badge variant={isFailed ? 'danger' : 'warning'} size="md">
            {isFailed ? 'Payment Failed' : 'Payment Status: Unpaid'}
          </Badge>
          <h2 className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            {isFailed ? 'Previous Payment Attempt Failed' : 'Checkout Was Cancelled'}
          </h2>
          <p className="text-sm text-charcoal-600 dark:text-charcoal-300">
            {isFailed
              ? `Your previous Stripe payment attempt failed. Your ${targetType === 'booking' ? 'service booking' : 'product order'} is preserved safely so you can retry payment anytime without creating a duplicate.`
              : `Your ${targetType === 'booking' ? 'service booking' : 'product order'} has been saved and remains unpaid. You can complete payment now or later using the Pay Now button.`}
          </p>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {targetId && (
              <Button
                variant="primary"
                size="md"
                icon={CreditCard}
                isLoading={retrying}
                onClick={handleRetryPayment}
              >
                {isFailed ? 'Retry Payment with Stripe' : 'Pay Now with Stripe'}
              </Button>
            )}
            <Link to={targetId ? detailPath : listPath}>
              <Button variant="outline" size="md" icon={ArrowLeft}>
                View {targetType === 'booking' ? 'Booking' : 'Order'}
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
