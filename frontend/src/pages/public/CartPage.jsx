import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag, Trash2, Plus, Minus, ArrowRight, ArrowLeft, Sprout, ShieldCheck
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export default function CartPage() {
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    shippingFee,
    cartTotal,
    updateQuantity,
    removeFromCart,
    clearCart
  } = useCart();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const handleCheckoutClick = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    navigate('/checkout');
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-forest-50 dark:bg-night-800 border border-forest-200 dark:border-night-700 flex items-center justify-center text-forest-700 dark:text-sage-300 mx-auto">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
            Your Shopping Cart is Empty
          </h1>
          <p className="text-sm text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
            You have not added any botanical specimens yet. Browse our live nursery catalogue to add available plants.
          </p>
        </div>
        <Link to="/products" className="inline-block">
          <Button variant="primary" size="lg" icon={Sprout}>
            Browse Plant Catalogue
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div
      className={
        isAuthenticated
          ? 'space-y-6'
          : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6'
      }
    >
      <nav className="flex items-center gap-2 text-xs text-charcoal-600 dark:text-charcoal-400">
        <Link to="/" className="hover:text-forest-700 dark:hover:text-sage-300">Home</Link>
        <span>/</span>
        <span className="font-semibold text-forest-900 dark:text-sage-300">Shopping Cart</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-charcoal-200 dark:border-night-700 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
            Shopping Cart ({cartCount} item{cartCount === 1 ? '' : 's'})
          </h1>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
            Review quantities before checkout. Stock availability is verified again when placing your order.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          icon={Trash2}
          onClick={clearCart}
          className="text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
        >
          Clear Cart
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cart Items */}
        <div className="lg:col-span-8 space-y-4">
          {cartItems.map((item) => (
            <Card
              key={item.productId}
              padding="p-4 sm:p-5"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <Link
                  to={`/products/${item.productId}`}
                  className="w-20 h-20 rounded-xl overflow-hidden border border-charcoal-200 dark:border-night-600 bg-offwhite-100 dark:bg-night-900 shrink-0"
                >
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    className="w-20 h-20 object-cover"
                  />
                </Link>

                <div className="min-w-0 space-y-1">
                  <Badge variant="default" size="sm">{item.category}</Badge>
                  <Link to={`/products/${item.productId}`} className="block">
                    <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 hover:text-forest-700 dark:hover:text-sage-300 truncate">
                      {item.name}
                    </h2>
                  </Link>
                  <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                    ৳{item.price.toLocaleString()} each • {item.stock} max available
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-5 pt-3 sm:pt-0 border-t sm:border-t-0 border-charcoal-200 dark:border-night-700">
                <div className="flex items-center border border-charcoal-300 dark:border-night-600 rounded-lg bg-white dark:bg-night-900">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                    aria-label={`Decrease quantity for ${item.name}`}
                    className="p-2 text-charcoal-700 dark:text-gray-200 hover:text-forest-700 dark:hover:text-sage-300 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-3 text-xs font-bold text-forest-900 dark:text-gray-100 min-w-[2rem] text-center">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    disabled={item.stock && item.quantity >= item.stock}
                    aria-label={`Increase quantity for ${item.name}`}
                    className="p-2 text-charcoal-700 dark:text-gray-200 hover:text-forest-700 dark:hover:text-sage-300 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-right min-w-[80px]">
                  <span className="text-base font-extrabold text-forest-900 dark:text-sage-300">
                    ৳{(item.price * item.quantity).toLocaleString()}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.productId)}
                  aria-label={`Remove ${item.name}`}
                  className="p-2 text-charcoal-500 hover:text-rose-700 dark:text-charcoal-400 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}

          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-700 dark:text-sage-300 hover:underline pt-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Continue Browsing Plants</span>
          </Link>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-4">
          <Card padding="p-6" className="space-y-4">
            <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100 border-b border-charcoal-200 dark:border-night-700 pb-3">
              Order Summary
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-charcoal-700 dark:text-charcoal-300">
                <span>Subtotal</span>
                <span className="font-semibold">৳{cartSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-charcoal-700 dark:text-charcoal-300">
                <span>Delivery Fee</span>
                <span className="font-semibold">
                  {shippingFee === 0 ? 'Free (Orders ≥ ৳2,500)' : `৳${shippingFee}`}
                </span>
              </div>
              <div className="pt-3 border-t border-charcoal-200 dark:border-night-700 flex justify-between text-base font-extrabold text-forest-900 dark:text-gray-100">
                <span>Total</span>
                <span>৳{cartTotal.toLocaleString()} BDT</span>
              </div>
            </div>

            {isAuthenticated && user && user.role !== 'customer' ? (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                You are signed in as <strong>{user.role}</strong>. Please sign in with a Customer account to place orders.
              </div>
            ) : (
              <Button
                variant="primary"
                size="lg"
                icon={ArrowRight}
                onClick={handleCheckoutClick}
                className="w-full"
              >
                {isAuthenticated ? 'Proceed to Checkout' : 'Sign In to Checkout'}
              </Button>
            )}

            <div className="flex items-center gap-2 text-xs text-charcoal-600 dark:text-charcoal-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-forest-700 dark:text-sage-400 shrink-0" />
              <span>Real-time stock validation & safe order cancellation</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
