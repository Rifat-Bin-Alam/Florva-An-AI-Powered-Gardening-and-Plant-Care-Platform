import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Shield,
  Wrench,
  ChevronRight,
  Menu,
  Sun,
  Moon,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import DashboardSidebar from '../components/navigation/DashboardSidebar';
import UserProfileMenu from '../components/navigation/UserProfileMenu';

const SIDEBAR_STORAGE_KEY = 'florva_sidebar_collapsed';

/**
 * Authenticated workspace shell with persistent sidebar, mobile drawer,
 * sticky header, and independent scrollable main content area.
 */
export default function DashboardLayout({
  title,
  subtitle,
  role,
  sidebarLinks = [],
  headerActions = null,
  hidePageIntro = false,
  children,
}) {
  const { user, logout, theme, toggleTheme } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === 'true' || saved === 'false') {
      return saved === 'true';
    }
    return window.innerWidth >= 768 && window.innerWidth < 1024;
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  };

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/login');
  };

  const roleConfigs = {
    customer: {
      label: 'Customer Portal',
      dashboardPath: '/customer',
      icon: User,
      color: 'text-forest-700 dark:text-sage-300',
    },
    gardener: {
      label: 'Gardener Workspace',
      dashboardPath: '/gardener',
      icon: Wrench,
      color: 'text-amber-700 dark:text-amber-400',
    },
    admin: {
      label: 'Administrator Console',
      dashboardPath: '/admin',
      icon: Shield,
      color: 'text-rose-700 dark:text-rose-400',
    },
  };

  const effectiveRole = role || user?.role || 'customer';
  const currentRole = roleConfigs[effectiveRole] || roleConfigs.customer;

  return (
    <div className="min-h-screen flex w-full bg-offwhite dark:bg-night-900 text-charcoal dark:text-gray-100 overflow-x-clip transition-colors">
      <DashboardSidebar
        currentRole={currentRole}
        sidebarLinks={sidebarLinks}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-night-800/95 backdrop-blur-md border-b border-charcoal-200/80 dark:border-night-700 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 -ml-1 rounded-lg border border-charcoal-200 dark:border-night-700 bg-white dark:bg-night-800 text-charcoal-700 dark:text-gray-200 hover:bg-offwhite-100 dark:hover:bg-night-700 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <nav
              className="flex items-center gap-1.5 text-xs min-w-0"
              aria-label="Workspace breadcrumb"
            >
              <Link
                to={currentRole.dashboardPath}
                className="hidden sm:inline font-medium text-charcoal-500 dark:text-charcoal-400 hover:text-forest-800 dark:hover:text-sage-300 whitespace-nowrap"
              >
                {currentRole.label}
              </Link>
              <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-charcoal-300 dark:text-night-500 shrink-0" />
              <span className="font-bold text-forest-900 dark:text-gray-100 truncate text-sm">
                {title}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {effectiveRole === 'customer' && (
              <Link
                to="/cart"
                aria-label={`Shopping cart with ${cartCount} items`}
                className="relative px-2.5 py-2 rounded-lg border border-charcoal-200 dark:border-night-600 bg-white dark:bg-night-800 hover:border-forest-400 dark:hover:border-sage-500 text-charcoal-800 dark:text-gray-200 flex items-center gap-1.5 text-xs font-semibold transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                <span className="hidden sm:inline">Cart</span>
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
              aria-label={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              title={
                theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
              }
              className="p-2 rounded-lg text-charcoal-700 dark:text-gray-200 hover:text-forest-900 dark:hover:text-sage-300 hover:bg-offwhite-100 dark:hover:bg-night-700 border border-charcoal-200 dark:border-night-600 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-forest-700" />
              )}
            </button>

            <UserProfileMenu showPublicHomeLink />
          </div>
        </header>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 sm:py-7">
          <div className="max-w-7xl mx-auto space-y-6">
            {!hidePageIntro && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-charcoal-200/80 dark:border-night-700">
                <div className="space-y-1 min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100 tracking-tight">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="text-sm text-charcoal-600 dark:text-charcoal-400">
                      {subtitle}
                    </p>
                  )}
                </div>

                {headerActions && (
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {headerActions}
                  </div>
                )}
              </div>
            )}

            <div className="min-w-0 space-y-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
