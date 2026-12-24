import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import PublicLayout from './layouts/PublicLayout';
import AdaptiveStoreLayout from './layouts/AdaptiveStoreLayout';
import ProtectedRoute from './components/common/ProtectedRoute';
import Toast from './components/common/Toast';

// Public & Storefront Pages
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import ProductListPage from './pages/public/ProductListPage';
import ProductDetailPage from './pages/public/ProductDetailPage';
import ServiceListPage from './pages/public/ServiceListPage';
import ServiceDetailPage from './pages/public/ServiceDetailPage';
import CartPage from './pages/public/CartPage';
import NotFoundPage from './pages/public/NotFoundPage';

// Authentication Pages
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import GardenerRegisterPage from './pages/auth/GardenerRegisterPage';

// Customer Workspace Pages
import CustomerDashboardPage from './pages/customer/CustomerDashboardPage';
import CustomerOrdersPage from './pages/customer/CustomerOrdersPage';
import OrderDetailPage from './pages/customer/OrderDetailPage';
import CustomerBookingsPage from './pages/customer/CustomerBookingsPage';
import BookingDetailPage from './pages/customer/BookingDetailPage';
import CustomerInvoicesPage from './pages/customer/CustomerInvoicesPage';
import InvoiceDetailPage from './pages/customer/InvoiceDetailPage';
import PaymentSuccessPage from './pages/customer/PaymentSuccessPage';
import PaymentCancelPage from './pages/customer/PaymentCancelPage';
import MyPlantsPage from './pages/customer/MyPlantsPage';
import PlantDetailPage from './pages/customer/PlantDetailPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import ProfilePage from './pages/customer/ProfilePage';

// Gardener & Admin Workspace Pages
import GardenerDashboardPage from './pages/gardener/GardenerDashboardPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <Toast />
          <Routes>
            {/* Public Website Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/gardener/register" element={<GardenerRegisterPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Adaptive Storefront Routes (Navbar for guests, DashboardSidebar when signed in) */}
            <Route element={<AdaptiveStoreLayout />}>
              <Route path="/products" element={<ProductListPage />} />
              <Route path="/products/:id" element={<ProductDetailPage />} />
              <Route path="/services" element={<ServiceListPage />} />
              <Route path="/services/:id" element={<ServiceDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
            </Route>

            {/* Role-Protected Workspace Routes */}
            <Route
              path="/customer"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gardener"
              element={
                <ProtectedRoute allowedRoles={['gardener']}>
                  <GardenerDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerOrdersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/orders/:id"
              element={
                <ProtectedRoute allowedRoles={['customer', 'gardener', 'admin']}>
                  <OrderDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/bookings/:id"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <BookingDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/invoices"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CustomerInvoicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/invoices/order/:orderId"
              element={
                <ProtectedRoute allowedRoles={['customer', 'gardener', 'admin']}>
                  <InvoiceDetailPage lookupMode="order" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/invoices/booking/:bookingId"
              element={
                <ProtectedRoute allowedRoles={['customer', 'gardener', 'admin']}>
                  <InvoiceDetailPage lookupMode="booking" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/invoices/:id"
              element={
                <ProtectedRoute allowedRoles={['customer', 'gardener', 'admin']}>
                  <InvoiceDetailPage lookupMode="id" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment/success"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <PaymentSuccessPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payment/cancel"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <PaymentCancelPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-plants"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <MyPlantsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-plants/:id"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <PlantDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/checkout"
              element={
                <ProtectedRoute allowedRoles={['customer']}>
                  <CheckoutPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={['customer', 'gardener', 'admin']}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Dashboard Convenience Redirects */}
            <Route path="/customer/dashboard" element={<Navigate to="/customer" replace />} />
            <Route path="/gardener/dashboard" element={<Navigate to="/gardener" replace />} />
            <Route path="/admin/dashboard" element={<Navigate to="/admin" replace />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
