import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicLayout from './PublicLayout';
import DashboardLayout from './DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  getCustomerSidebarLinks,
  getGardenerSidebarLinks,
  getAdminSidebarLinks
} from '../utils/roleNavigation';

/**
 * Adaptive layout for hybrid storefront routes (/products, /services, /cart).
 * - Public visitors receive PublicLayout (sticky top website Navbar + Footer).
 * - Authenticated users retain their persistent DashboardLayout sidebar & workspace header.
 */
export default function AdaptiveStoreLayout() {
  const { user, isAuthenticated } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();

  if (!isAuthenticated || !user) {
    return <PublicLayout />;
  }

  const getPageTitle = () => {
    if (location.pathname.startsWith('/products/')) return 'Product Details';
    if (location.pathname.startsWith('/products')) return 'Browse Products';
    if (location.pathname.startsWith('/services/')) return 'Service Details';
    if (location.pathname.startsWith('/services')) return 'Gardening Services';
    if (location.pathname.startsWith('/cart')) return 'Shopping Cart';
    return 'Storefront';
  };

  const sidebarLinks =
    user.role === 'admin'
      ? getAdminSidebarLinks({ pathname: location.pathname })
      : user.role === 'gardener'
        ? getGardenerSidebarLinks({ pathname: location.pathname })
        : getCustomerSidebarLinks({
            pathname: location.pathname,
            search: location.search,
            cartCount
          });

  return (
    <DashboardLayout
      title={getPageTitle()}
      role={user.role}
      sidebarLinks={sidebarLinks}
      hidePageIntro
    >
      <Outlet />
    </DashboardLayout>
  );
}
