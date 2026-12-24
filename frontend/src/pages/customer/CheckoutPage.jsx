import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  MapPin,
  CreditCard,
  Truck,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Package,
  Sprout,
  FileText,
  ExternalLink,
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import ProductImage from '../../components/cards/ProductImage';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { orderService } from '../../services/orderService';
import { paymentService } from '../../services/paymentService';
import { getOrderStatusMeta, getPaymentStatusMeta } from '../../utils/statusBadges';

const PAYMENT_OPTIONS = [
  {
    value: 'Cash on Delivery',
    label: 'Cash on Delivery (COD)',
    description: 'Pay in cash when your plants are delivered to your address.',
    icon: Truck,
  },
  {
    value: 'Online Payment (Stripe)',
    label: 'Online Payment (Stripe)',
    description: 'Secure Test Mode card checkout via Stripe. Pay now or retry anytime.',
    icon: CreditCard,
  },
];

export default function CheckoutPage() {
  const { user, token, showToast } = useAuth();
  const { cartItems, cartCount, cartSubtotal, shippingFee, cartTotal, clearCart } = useCart();
  const location = useLocation();

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
  });

  const [fullName, setFullName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [street, setStreet] = useState(
    typeof user?.address === 'object' ? user.address.street || '' : user?.address || ''
  );
  const [city, setCity] = useState(
    typeof user?.address === 'object' ? user.address.city || 'Dhaka' : 'Dhaka'
  );
  const [postalCode, setPostalCode] = useState(
    typeof user?.address === 'object' ? user.address.postalCode || '' : ''
  );
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [stripeError, setStripeError] = useState('');
  const [retryingStripe, setRetryingStripe] = useState(false);

  const launchStripeCheckout = async (orderId) => {
    const payRes = await paymentService.createOrderCheckoutSession(orderId, token);
    if (!payRes.ok || !payRes.data?.checkoutUrl) {
      throw new Error(
        payRes.data?.error ||
          'Unable to start Stripe Checkout right now. Your order is saved as Unpaid so you can pay later.'
      );
    }
    window.location.href = payRes.data.checkoutUrl;
  };

  if (cartItems.length === 0 && !placedOrder) {
    return (
      <DashboardLayout
        title="Checkout"
        subtitle="Confirm your delivery details and complete your order."
        role="customer"
        sidebarLinks={sidebarLinks}
      >
        <div className="max-w-2xl mx-auto py-10 text-center space-y-4">
          <h2 className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            Your Cart is Empty
          </h2>
          <p className="text-sm text-charcoal-600 dark:text-charcoal-300">
            Add available botanical products to your cart before checking out.
          </p>
          <Link to="/products" className="inline-block">
            <Button variant="primary" size="md" icon={Sprout}>
              Browse Plants
            </Button>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStripeError('');

    if (!fullName.trim() || !phone.trim() || !street.trim() || !city.trim()) {
      setErrorMessage('Please fill in your full name, phone number, street address, and city.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        items: cartItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          street: street.trim(),
          city: city.trim(),
          postalCode: postalCode.trim(),
        },
        paymentMethod,
      };

      const { ok, data } = await orderService.createOrder(payload, token);
      if (!ok) {
        throw new Error(data?.error || 'Could not place order. Please review stock availability.');
      }

      const createdOrder = data.order;

      if (paymentMethod === 'Online Payment (Stripe)') {
        const payRes = await paymentService.createOrderCheckoutSession(createdOrder._id, token);
        if (!payRes.ok || !payRes.data?.checkoutUrl) {
          // Roll back the brand-new order so stock is restored and no orphan unpaid order remains
          try {
            await orderService.cancelOrder(
              createdOrder._id,
              {
                reason: 'Other',
                customReason: 'Stripe Checkout session initialization failed',
              },
              token
            );
          } catch {
            // Best-effort rollback; surface the original Stripe error to the user
          }
          const failureMsg =
            payRes.data?.error ||
            'Unable to start Stripe Checkout right now. Your cart has been preserved — please retry or choose Cash on Delivery.';
          setErrorMessage(failureMsg);
          showToast(failureMsg, 'error');
          return;
        }

        // Only clear the cart once Stripe has successfully created the checkout session
        clearCart();
        showToast(`Order ${createdOrder.orderNumber} created. Redirecting to Stripe...`, 'info');
        window.location.href = payRes.data.checkoutUrl;
        return;
      }

      clearCart();
      setPlacedOrder(createdOrder);
      showToast(`Order ${createdOrder.orderNumber} placed successfully!`, 'success');
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryStripe = async () => {
    if (!placedOrder) return;
    setRetryingStripe(true);
    setStripeError('');
    try {
      await launchStripeCheckout(placedOrder._id);
    } catch (err) {
      setStripeError(err.message);
      showToast(err.message, 'error');
    } finally {
      setRetryingStripe(false);
    }
  };

  if (placedOrder) {
    const orderMeta = getOrderStatusMeta(placedOrder.orderStatus);
    const payMeta = getPaymentStatusMeta(placedOrder.paymentStatus);
    const isStripeUnpaid =
      placedOrder.paymentMethod === 'Online Payment (Stripe)' &&
      placedOrder.paymentStatus !== 'paid';

    return (
      <DashboardLayout
        title={isStripeUnpaid ? 'Order Saved — Payment Pending' : 'Order Placed'}
        subtitle="Your botanical order has been saved to MongoDB with a unique invoice code."
        role="customer"
        sidebarLinks={sidebarLinks}
      >
        <div className="max-w-2xl mx-auto py-6">
          <Card padding="p-8" className="text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant={orderMeta.variant} size="md">
                  Order: {orderMeta.label}
                </Badge>
                <Badge variant={payMeta.variant} size="md">
                  Payment: {payMeta.label}
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
                {isStripeUnpaid ? 'Order Created — Complete Payment' : 'Thank You for Your Order!'}
              </h1>
              <p className="text-sm text-charcoal-600 dark:text-charcoal-300">
                {isStripeUnpaid
                  ? 'Your order is reserved in the database with status Unpaid. Complete Stripe checkout whenever you are ready.'
                  : 'Your Cash on Delivery order has been saved and stock has been reserved.'}
              </p>
            </div>

            {stripeError && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 text-left">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{stripeError}</span>
              </div>
            )}

            <div className="bg-offwhite-100 dark:bg-night-900 rounded-xl p-5 text-xs text-left space-y-2.5 border border-charcoal-200 dark:border-night-700">
              <div className="flex justify-between pb-2 border-b border-charcoal-200 dark:border-night-700">
                <span className="text-charcoal-600 dark:text-charcoal-400">Order Reference</span>
                <span className="font-mono font-bold text-forest-900 dark:text-sage-300">
                  {placedOrder.orderNumber}
                </span>
              </div>
              {placedOrder.invoiceCode && (
                <div className="flex justify-between pb-2 border-b border-charcoal-200 dark:border-night-700">
                  <span className="text-charcoal-600 dark:text-charcoal-400">Invoice Code</span>
                  <span className="font-mono font-bold text-charcoal-900 dark:text-gray-100">
                    {placedOrder.invoiceCode}
                  </span>
                </div>
              )}
              <div className="flex justify-between pb-2 border-b border-charcoal-200 dark:border-night-700">
                <span className="text-charcoal-600 dark:text-charcoal-400">Payment Method</span>
                <span className="font-semibold text-charcoal-900 dark:text-gray-100">
                  {placedOrder.paymentMethod}
                </span>
              </div>
              <div className="flex justify-between pb-2 border-b border-charcoal-200 dark:border-night-700">
                <span className="text-charcoal-600 dark:text-charcoal-400">Delivery Address</span>
                <span className="font-semibold text-charcoal-900 dark:text-gray-100 text-right">
                  {placedOrder.shippingAddress.street}, {placedOrder.shippingAddress.city}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-sm">
                <span className="font-bold text-charcoal-700 dark:text-charcoal-300">Total Amount</span>
                <span className="font-extrabold text-forest-800 dark:text-sage-300">
                  ৳{placedOrder.totalAmount.toLocaleString()} BDT
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {isStripeUnpaid && (
                <Button
                  variant="primary"
                  size="md"
                  icon={ExternalLink}
                  isLoading={retryingStripe}
                  onClick={handleRetryStripe}
                >
                  Pay Now with Stripe
                </Button>
              )}
              <Link to={`/orders/${placedOrder._id}`}>
                <Button variant={isStripeUnpaid ? 'outline' : 'primary'} size="md" icon={Package}>
                  View Order Details
                </Button>
              </Link>
              <Link to={`/invoices/order/${placedOrder._id}`}>
                <Button variant="outline" size="md" icon={FileText}>
                  View Invoice
                </Button>
              </Link>
              <Link to="/orders">
                <Button variant="ghost" size="md">
                  Order History
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Checkout & Delivery Details"
      subtitle="Stock is verified atomically on the server when you place your order."
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={
        <Link to="/cart">
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            Back to Cart
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="font-semibold">{errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handlePlaceOrder} className="lg:col-span-7 space-y-6">
            <Card padding="p-6" className="space-y-4">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2 border-b border-charcoal-200 dark:border-night-700 pb-3">
                <MapPin className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span>Shipping Information</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Recipient Name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                />
                <Input
                  label="Phone Number"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 1700-000000"
                />
              </div>

              <Input
                label="Street Address"
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="House, Road, Sector / Area"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="City"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Dhaka"
                />
                <Input
                  label="Postal Code"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="1230"
                />
              </div>
            </Card>

            <Card padding="p-6" className="space-y-4">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 flex items-center gap-2 border-b border-charcoal-200 dark:border-night-700 pb-3">
                <CreditCard className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span>Payment Method</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PAYMENT_OPTIONS.map((option) => {
                  const IconComp = option.icon;
                  const active = paymentMethod === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setPaymentMethod(option.value)}
                      className={`p-4 rounded-xl border text-left cursor-pointer transition-colors space-y-1.5 ${
                        active
                          ? 'bg-forest-50 dark:bg-night-700 border-forest dark:border-sage-400 ring-1 ring-forest/30'
                          : 'bg-offwhite-100 dark:bg-night-900 border-charcoal-300 dark:border-night-600 hover:border-forest'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <IconComp
                          className={`w-4 h-4 ${
                            active
                              ? 'text-forest dark:text-sage-300'
                              : 'text-charcoal-600 dark:text-charcoal-400'
                          }`}
                        />
                        <span className="text-xs font-bold text-charcoal-900 dark:text-gray-100">
                          {option.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400 leading-relaxed">
                        {option.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link to="/cart">
                <Button variant="ghost" size="md" icon={ArrowLeft}>
                  Back to Cart
                </Button>
              </Link>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={submitting}
                disabled={submitting}
              >
                {paymentMethod === 'Online Payment (Stripe)'
                  ? `Place Order & Pay via Stripe (৳${cartTotal.toLocaleString()})`
                  : `Confirm COD Order (৳${cartTotal.toLocaleString()})`}
              </Button>
            </div>
          </form>

          <div className="lg:col-span-5">
            <Card padding="p-6" className="space-y-4">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 border-b border-charcoal-200 dark:border-night-700 pb-3">
                Items in Your Order ({cartItems.length})
              </h2>

              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {cartItems.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-3 text-xs pb-3 border-b border-charcoal-100 dark:border-night-700 last:border-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                        <ProductImage src={item.image} alt={item.name} className="w-12 h-12 object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-charcoal-900 dark:text-gray-100 truncate">{item.name}</p>
                        <p className="text-charcoal-600 dark:text-charcoal-400">
                          {item.quantity} × ৳{item.price.toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-forest-900 dark:text-sage-300 shrink-0">
                      ৳{(item.price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-charcoal-200 dark:border-night-700 space-y-2 text-sm">
                <div className="flex justify-between text-charcoal-700 dark:text-charcoal-300">
                  <span>Subtotal</span>
                  <span>৳{cartSubtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-charcoal-700 dark:text-charcoal-300">
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? 'Free' : `৳${shippingFee}`}</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-forest-900 dark:text-gray-100 pt-2 border-t border-charcoal-200 dark:border-night-700">
                  <span>Total Payable</span>
                  <span>৳{cartTotal.toLocaleString()} BDT</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
