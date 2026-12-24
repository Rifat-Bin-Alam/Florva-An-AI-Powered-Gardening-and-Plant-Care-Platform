import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sprout,
  Menu,
  X,
  Home,
  Store,
  Wrench,
  Info,
  Sun,
  Moon,
  LogIn,
  UserPlus,
  LayoutDashboard,
  ShoppingBag
} from 'lucide-react';
import clsx from 'clsx';
import Button from '../common/Button';
import UserProfileMenu from './UserProfileMenu';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { user, isAuthenticated, theme, toggleTheme } = useAuth();
  const { cartCount } = useCart();

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'admin') return '/admin';
    if (user.role === 'gardener') return '/gardener';
    return '/customer';
  };

  const navItems = [
    { label: 'Home', to: '/', icon: Home, active: location.pathname === '/' },
    { label: 'Products', to: '/products', icon: Store, active: location.pathname.startsWith('/products') },
    { label: 'Gardening Services', to: '/services', icon: Wrench, active: location.pathname.startsWith('/services') },
    { label: 'About Us', to: '/about', icon: Info, active: location.pathname === '/about' }
  ];

  const navLinkClass = (active) =>
    clsx(
      'px-3 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap',
      active
        ? 'text-forest-900 dark:text-sage-200 bg-forest-50 dark:bg-night-800 border border-forest-200 dark:border-night-600'
        : 'text-charcoal-700 dark:text-gray-200 hover:text-forest-900 dark:hover:text-sage-300 hover:bg-offwhite-100 dark:hover:bg-night-800 border border-transparent'
    );

  const showCart = !isAuthenticated || user?.role === 'customer';

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-night-900/95 backdrop-blur-md border-b border-charcoal-200 dark:border-night-700 shadow-xs transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-lg bg-forest flex items-center justify-center text-white shadow-xs transition-transform group-hover:scale-105">
              <Sprout className="w-5 h-5 text-sage" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-forest-900 dark:text-gray-100">
                FLORVA
              </span>
              <span className="hidden sm:block text-[10px] uppercase tracking-widest text-forest-700 dark:text-sage-400 -mt-1 font-semibold">
                Botanical Living
              </span>
            </div>
          </Link>

          {/* Desktop Primary Public Links */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const IconComp = item.icon;
              return (
                <Link key={item.to} to={item.to} className={navLinkClass(item.active)}>
                  <IconComp className="w-4 h-4 text-forest-700 dark:text-sage-400 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {showCart && (
              <Link
                to="/cart"
                aria-label={`Shopping cart with ${cartCount} items`}
                className={clsx(
                  'relative px-2.5 py-2 rounded-lg border transition-colors flex items-center gap-1.5 text-xs font-semibold',
                  location.pathname.startsWith('/cart')
                    ? 'bg-forest-50 dark:bg-night-800 border-forest-300 dark:border-sage-500 text-forest-900 dark:text-sage-300'
                    : 'bg-white dark:bg-night-800 border-charcoal-200 dark:border-night-600 text-charcoal-800 dark:text-gray-200 hover:border-forest-400 dark:hover:border-sage-500'
                )}
              >
                <ShoppingBag className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span
                  data-testid="cart-badge"
                  className="min-w-[18px] h-[18px] px-1 rounded-full bg-forest text-white dark:bg-sage-400 dark:text-forest-950 text-[10px] font-bold flex items-center justify-center"
                >
                  {cartCount}
                </span>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg text-charcoal-700 dark:text-gray-200 hover:text-forest-900 dark:hover:text-sage-300 hover:bg-offwhite-100 dark:hover:bg-night-800 border border-charcoal-200 dark:border-night-600 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-forest-700" />
              )}
            </button>

            <div className="h-5 w-px bg-charcoal-200 dark:bg-night-600" />

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2">
                <Link to={getDashboardPath()}>
                  <Button variant="primary" size="sm" icon={LayoutDashboard}>
                    Dashboard
                  </Button>
                </Link>
                <UserProfileMenu showDashboardLink={false} />
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/login">
                  <Button
                    variant={location.pathname === '/login' ? 'secondary' : 'outline'}
                    size="sm"
                    icon={LogIn}
                  >
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" icon={UserPlus}>
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile & Tablet Actions Toggle */}
          <div className="flex items-center gap-1.5 lg:hidden">
            {showCart && (
              <Link
                to="/cart"
                aria-label={`Shopping cart (${cartCount})`}
                className="relative p-2 rounded-lg text-charcoal-700 dark:text-gray-200"
              >
                <ShoppingBag className="w-5 h-5 text-forest-700 dark:text-sage-400" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-forest text-white text-[9px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg text-charcoal-700 dark:text-gray-200"
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-forest-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="p-2 rounded-lg text-charcoal-700 dark:text-gray-200 hover:bg-offwhite-100 dark:hover:bg-night-800 border border-charcoal-200 dark:border-night-700"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Hamburger Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-charcoal-200 dark:border-night-700 bg-white dark:bg-night-900 px-4 pt-2 pb-5 space-y-1.5 shadow-md">
          {navItems.map((item) => {
            const IconComp = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(item.active)}
              >
                <IconComp className="w-4 h-4 text-forest-700 dark:text-sage-400 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {showCart && (
            <Link
              to="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className={navLinkClass(location.pathname.startsWith('/cart'))}
            >
              <ShoppingBag className="w-4 h-4 text-forest-700 dark:text-sage-400 shrink-0" />
              <span>Shopping Cart ({cartCount})</span>
            </Link>
          )}

          {isAuthenticated && user ? (
            <div className="pt-3 mt-2 border-t border-charcoal-200 dark:border-night-700 space-y-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-charcoal-900 dark:text-gray-100 truncate">
                    {user.name}
                  </p>
                  <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400 capitalize">
                    {user.role} Account
                  </p>
                </div>
                <UserProfileMenu showDashboardLink />
              </div>

              <Link to={getDashboardPath()} onClick={() => setMobileMenuOpen(false)} className="block">
                <Button variant="primary" size="sm" className="w-full" icon={LayoutDashboard}>
                  Go to Dashboard
                </Button>
              </Link>
            </div>
          ) : (
            <div className="pt-3 mt-2 border-t border-charcoal-200 dark:border-night-700 grid grid-cols-2 gap-2">
              <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="outline" size="sm" className="w-full" icon={LogIn}>
                  Login
                </Button>
              </Link>
              <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="primary" size="sm" className="w-full" icon={UserPlus}>
                  Register
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
