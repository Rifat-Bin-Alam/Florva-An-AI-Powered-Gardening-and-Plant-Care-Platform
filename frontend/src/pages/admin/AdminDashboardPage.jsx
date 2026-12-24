import React, { useState, useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  Shield, Users, Package, Layers, RefreshCw,
  AlertTriangle, CheckCircle2, UserCheck
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import OrderOversightTable from '../../features/orders/OrderOversightTable';
import BookingManagementTable from '../../features/bookings/BookingManagementTable';
import GardenerApplicationsPanel from '../../features/admin/GardenerApplicationsPanel';
import ReviewManagementPanel from '../../features/reviews/ReviewManagementPanel';
import {
  RevenueLineChart,
  PeriodBarChart,
  HorizontalRankChart,
  DistributionList
} from '../../components/common/AnalyticsCharts';
import { useAuth } from '../../context/AuthContext';
import { getAdminSidebarLinks } from '../../utils/roleNavigation';
import { dashboardService } from '../../services/dashboardService';

const ADMIN_TABS = ['overview', 'applications', 'users', 'catalog', 'categories', 'orders', 'bookings', 'reviews', 'analytics'];

export default function AdminDashboard() {
  const { user, token } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = ADMIN_TABS.includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'overview';
  const [activeTab, setActiveTabState] = useState(initialTab);
  const [roleFilter, setRoleFilter] = useState('all');
  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const resolved = tabParam && ADMIN_TABS.includes(tabParam) ? tabParam : 'overview';
    if (resolved !== activeTab) {
      setActiveTabState(resolved);
    }
  }, [searchParams, activeTab]);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams(tab === 'overview' ? {} : { tab });
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAdminOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const [ovResult, anResult] = await Promise.all([
        dashboardService.getAdminDashboard(token),
        dashboardService.getAdminAnalytics({ range: '30d', groupBy: 'daily' }, token)
      ]);
      if (!ovResult.ok) throw new Error(ovResult.data?.error || 'Failed to load administrator overview');
      setOverview(ovResult.data.overview);

      if (anResult.ok) {
        setAnalytics(anResult.data.analytics);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAdminOverview();
    }
  }, [token]);

  const stats = overview?.stats || {};
  const recentUsers = overview?.recentUsers || [];
  const recentProducts = overview?.recentProducts || [];
  const categoryBreakdown = overview?.categoryBreakdown || [];

  const filteredUsers = roleFilter === 'all'
    ? recentUsers
    : recentUsers.filter((u) => u.role === roleFilter);

  const roleBadgeVariant = (role) => {
    if (role === 'admin') return 'danger';
    if (role === 'gardener') return 'warning';
    return 'forest';
  };

  const sidebarLinks = getAdminSidebarLinks({
    pathname: location.pathname,
    activeTab,
    onSelectTab: setActiveTab,
    stats
  });

  const headerActions = (
    <Button
      variant="outline"
      size="sm"
      icon={RefreshCw}
      onClick={fetchAdminOverview}
      isLoading={loading}
    >
      Refresh Data
    </Button>
  );

  return (
    <DashboardLayout
      title={`Platform Administration — ${user?.name || 'Admin'}`}
      subtitle="Live oversight of registered user accounts, gardener listings, and category inventory."
      role="admin"
      sidebarLinks={sidebarLinks}
      headerActions={headerActions}
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchAdminOverview}>
            Retry
          </Button>
        </div>
      )}

      {loading && !overview ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <Card key={n} className="p-5 animate-pulse space-y-2">
              <div className="h-3 w-24 bg-charcoal-200 dark:bg-night-700 rounded" />
              <div className="h-7 w-14 bg-charcoal-200 dark:bg-night-700 rounded" />
              <div className="h-3 w-28 bg-charcoal-100 dark:bg-night-700 rounded" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* ─── KPI Summary Cards (100% Live MongoDB) ─── */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <Card padding="p-4" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
                <span>Customers</span>
                <UserCheck className="w-4 h-4 text-forest dark:text-sage-400" />
              </div>
              <div className="text-2xl font-bold text-forest-700 dark:text-sage-300">
                {stats.customerCount ?? 0}
              </div>
              <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                {stats.totalUsers ?? 0} total users
              </p>
            </Card>

            <Card padding="p-4" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
                <span>Gardeners</span>
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {stats.approvedGardeners ?? stats.gardenerCount ?? 0}
              </div>
              <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                Approved shops
              </p>
            </Card>

            <Card padding="p-4" className="space-y-1 cursor-pointer hover:border-forest" onClick={() => setActiveTab('applications')}>
              <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
                <span>Pending Apps</span>
                <Users className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">
                {stats.pendingGardenerApps ?? 0}
              </div>
              <p className="text-[11px] text-forest-700 dark:text-sage-300 font-medium">
                Click to review
              </p>
            </Card>

            <Card padding="p-4" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
                <span>Products</span>
                <Package className="w-4 h-4 text-forest dark:text-sage-400" />
              </div>
              <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
                {stats.totalProducts ?? 0}
              </div>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                {stats.availableProducts ?? 0} available
              </p>
            </Card>

            <Card padding="p-4" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
                <span>Services</span>
                <Layers className="w-4 h-4 text-forest dark:text-sage-400" />
              </div>
              <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
                {stats.totalServices ?? 0}
              </div>
              <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                Active offerings
              </p>
            </Card>

            <Card padding="p-4" className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
                <span>Bookings</span>
                <Users className="w-4 h-4 text-forest dark:text-sage-400" />
              </div>
              <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
                {stats.totalBookings ?? 0}
              </div>
              <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                {stats.totalOrders ?? 0} orders monitored
              </p>
            </Card>
          </div>

          {/* ─── TAB: GARDENER APPLICATIONS ─── */}
          {activeTab === 'applications' && (
            <GardenerApplicationsPanel onUpdated={fetchAdminOverview} />
          )}

          {/* ─── TAB: ANALYTICS ─── */}
          {activeTab === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card padding="p-5" className="space-y-3">
                  <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Platform Revenue Over Time (30 Days)
                  </h2>
                  <RevenueLineChart data={analytics.revenueOverTime || []} valueKey="revenue" labelKey="period" />
                </Card>

                <Card padding="p-5" className="space-y-3">
                  <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Customer & User Registrations
                  </h2>
                  <PeriodBarChart
                    data={analytics.customerRegistrations || []}
                    valueKey="count"
                    labelKey="period"
                  />
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card padding="p-5" className="space-y-3">
                  <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Top Selling Products (Platform-Wide)
                  </h2>
                  <HorizontalRankChart
                    items={analytics.topProducts || []}
                    valueKey="revenue"
                    subLabel={(i) => `${i.unitsSold} units`}
                  />
                </Card>

                <Card padding="p-5" className="space-y-3">
                  <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Payment Method Distribution
                  </h2>
                  <HorizontalRankChart
                    items={analytics.paymentMethodDistribution || []}
                    labelKey="method"
                    valueKey="revenue"
                    subLabel={(i) => `${i.count} orders`}
                    emptyMessage="No paid orders recorded yet."
                  />
                </Card>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card padding="p-5" className="space-y-3">
                  <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Platform Order Statuses
                  </h2>
                  <DistributionList
                    segments={(analytics.orderStatusDistribution || []).map((s) => ({
                      label: s.status,
                      count: s.count,
                      colorClass:
                        s.status === 'delivered'
                          ? 'bg-emerald-600'
                          : s.status === 'confirmed'
                            ? 'bg-sky-600'
                            : s.status === 'completed'
                              ? 'bg-indigo-600'
                              : s.status === 'cancelled' || s.status === 'refunded'
                                ? 'bg-rose-600'
                                : 'bg-amber-500'
                    }))}
                  />
                </Card>

                <Card padding="p-5" className="space-y-3">
                  <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Platform Inventory Health
                  </h2>
                  <DistributionList
                    segments={[
                      { label: 'In Stock (>5)', count: analytics.inventoryOverview?.inStock || 0, colorClass: 'bg-emerald-600' },
                      { label: 'Low Stock (1-5)', count: analytics.inventoryOverview?.lowStock || 0, colorClass: 'bg-amber-500' },
                      { label: 'Out of Stock', count: analytics.inventoryOverview?.outOfStock || 0, colorClass: 'bg-rose-600' }
                    ]}
                  />
                </Card>
              </div>
            </div>
          )}

          {/* ─── TAB: REVIEW MODERATION ─── */}
          {activeTab === 'reviews' && (
            <ReviewManagementPanel role="admin" products={recentProducts} />
          )}

          {/* ─── TAB: SERVICE BOOKINGS ─── */}
          {activeTab === 'bookings' && (
            <BookingManagementTable role="admin" />
          )}

          {/* ─── TAB: CATEGORIES ─── */}
          {activeTab === 'categories' && (
            <Card padding="p-0" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                    Platform Product Categories ({categoryBreakdown.length})
                  </h2>
                  <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                    Live category distribution and inventory stock units across Florva
                  </p>
                </div>
                <Layers className="w-4 h-4 text-forest dark:text-sage-400" />
              </div>
              {categoryBreakdown.length === 0 ? (
                <div className="p-8 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                  No categories available yet.
                </div>
              ) : (
                <div className="divide-y divide-charcoal-100 dark:divide-night-700">
                  {categoryBreakdown.map((cat) => (
                    <div
                      key={cat.category}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <p className="font-bold text-forest-900 dark:text-gray-100">
                          {cat.category}
                        </p>
                        <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
                          {cat.availableCount} available of {cat.totalCount} total listings
                        </p>
                      </div>
                      <Badge variant="forest" size="sm">
                        {cat.totalStock} units in stock
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* ─── TAB: OVERVIEW ─── */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Recent Registered Users Table */}
              <Card padding="p-0" className="xl:col-span-7 overflow-hidden">
                <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                      Recent Registered Users
                    </h2>
                    <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                      Latest accounts stored in MongoDB
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab('users')}>
                    View All
                  </Button>
                </div>

                {recentUsers.length === 0 ? (
                  <div className="p-8 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                    No user accounts found in database.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-offwhite dark:bg-night-900 text-charcoal-500 dark:text-charcoal-400 uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Name</th>
                          <th className="px-4 py-3 font-semibold">Role</th>
                          <th className="px-4 py-3 font-semibold">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-charcoal-100 dark:divide-night-700">
                        {recentUsers.slice(0, 5).map((u) => (
                          <tr key={u._id} className="hover:bg-offwhite/60 dark:hover:bg-night-900/40">
                            <td className="px-5 py-3">
                              <div className="font-semibold text-charcoal-900 dark:text-gray-100">
                                {u.name}
                              </div>
                              <div className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                                {u.email}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={roleBadgeVariant(u.role)} size="sm" className="capitalize">
                                {u.role}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-charcoal-500 dark:text-charcoal-400 whitespace-nowrap">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>

              {/* Category Inventory Summary */}
              <Card padding="p-0" className="xl:col-span-5 overflow-hidden">
                <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                      Catalog by Category
                    </h2>
                    <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                      Total units in stock: {stats.totalStockUnits ?? 0}
                    </p>
                  </div>
                  <Layers className="w-4 h-4 text-forest dark:text-sage-400" />
                </div>

                {categoryBreakdown.length === 0 ? (
                  <div className="p-8 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                    No products added to the platform catalog yet.
                  </div>
                ) : (
                  <div className="p-5 space-y-3">
                    {categoryBreakdown.map((cat) => (
                      <div
                        key={cat.category}
                        className="p-3 rounded-lg bg-offwhite dark:bg-night-900 border border-charcoal-100 dark:border-night-700 flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-semibold text-charcoal-900 dark:text-gray-100">
                            {cat.category}
                          </p>
                          <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                            {cat.availableCount} available of {cat.totalCount} listed
                          </p>
                        </div>
                        <Badge variant="forest" size="sm">
                          {cat.totalStock} units
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* ─── TAB: RECENT USERS ─── */}
          {activeTab === 'users' && (
            <Card padding="p-0" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                    Registered Accounts ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                    Most recently created accounts across all Florva roles
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {['all', 'customer', 'gardener', 'admin'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoleFilter(r)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer transition-colors ${
                        roleFilter === r
                          ? 'bg-forest text-white dark:bg-forest-600'
                          : 'bg-offwhite dark:bg-night-900 text-charcoal-600 dark:text-charcoal-300 border border-charcoal-200 dark:border-night-700 hover:border-forest'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                  No accounts found for the selected role filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-offwhite dark:bg-night-900 text-charcoal-500 dark:text-charcoal-400 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">User</th>
                        <th className="px-4 py-3 font-semibold">Email</th>
                        <th className="px-4 py-3 font-semibold">Role</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Registered Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal-100 dark:divide-night-700">
                      {filteredUsers.map((u) => (
                        <tr key={u._id} className="hover:bg-offwhite/60 dark:hover:bg-night-900/40">
                          <td className="px-5 py-3 font-semibold text-charcoal-900 dark:text-gray-100">
                            {u.name}
                          </td>
                          <td className="px-4 py-3 text-charcoal-600 dark:text-charcoal-300">
                            {u.email}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={roleBadgeVariant(u.role)} size="sm" className="capitalize">
                              {u.role}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 font-medium ${u.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {u.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-charcoal-500 dark:text-charcoal-400 whitespace-nowrap">
                            {new Date(u.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {/* ─── TAB: CATALOG OVERSIGHT ─── */}
          {activeTab === 'catalog' && (
            <Card padding="p-0" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700">
                <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                  Recent Platform Products
                </h2>
                <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                  Latest botanical specimens published by gardeners
                </p>
              </div>

              {recentProducts.length === 0 ? (
                <div className="p-10 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                  No products have been listed yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-offwhite dark:bg-night-900 text-charcoal-500 dark:text-charcoal-400 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Product</th>
                        <th className="px-4 py-3 font-semibold">Category</th>
                        <th className="px-4 py-3 font-semibold">Gardener</th>
                        <th className="px-4 py-3 font-semibold">Price</th>
                        <th className="px-4 py-3 font-semibold">Stock</th>
                        <th className="px-4 py-3 font-semibold">Availability</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal-100 dark:divide-night-700">
                      {recentProducts.map((prod) => (
                        <tr key={prod._id} className="hover:bg-offwhite/60 dark:hover:bg-night-900/40">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                                <ProductImage src={prod.image} alt={prod.name} className="w-10 h-10 object-cover" />
                              </div>
                              <span className="font-semibold text-charcoal-900 dark:text-gray-100">
                                {prod.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-charcoal-600 dark:text-charcoal-300">
                            {prod.category}
                          </td>
                          <td className="px-4 py-3 text-charcoal-600 dark:text-charcoal-300">
                            {prod.gardener?.name || 'Gardener'}
                          </td>
                          <td className="px-4 py-3 font-bold text-forest-800 dark:text-sage-300">
                            ৳{prod.price.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-charcoal-700 dark:text-gray-200">
                            {prod.stock} units
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={prod.inStock ? 'success' : 'danger'} size="sm">
                              {prod.inStock ? 'Available' : 'Unavailable'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {/* ─── TAB: PLATFORM ORDERS (READ-ONLY MONITORING) ─── */}
          {activeTab === 'orders' && (
            <OrderOversightTable readOnly onInventoryChanged={fetchAdminOverview} />
          )}
        </>
      )}
    </DashboardLayout>
  );
}
