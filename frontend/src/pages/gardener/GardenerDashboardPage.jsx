import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import {
  Package, CheckCircle2, AlertTriangle, Layers,
  RefreshCw, Plus, ShoppingBag, ArrowRight
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import OrderOversightTable from '../../features/orders/OrderOversightTable';
import ReviewManagementPanel from '../../features/reviews/ReviewManagementPanel';
import { useAuth } from '../../context/AuthContext';
import GardenerProductManager from '../../features/gardener/GardenerProductManager';
import GardenerServiceManager from '../../features/gardener/GardenerServiceManager';
import BookingManagementTable from '../../features/bookings/BookingManagementTable';
import GardenerAnalyticsPanel from '../../features/gardener/GardenerAnalyticsPanel';
import GardenerInvoicesPanel from '../../features/gardener/GardenerInvoicesPanel';
import { getGardenerSidebarLinks } from '../../utils/roleNavigation';
import { dashboardService } from '../../services/dashboardService';

const GARDENER_TABS = ['overview', 'inventory', 'orders', 'services', 'bookings', 'invoices', 'analytics', 'reviews'];

export default function GardenerDashboard() {
  const { user, token } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = GARDENER_TABS.includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'overview';
  const [activeTab, setActiveTabState] = useState(initialTab);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    const resolved = tabParam && GARDENER_TABS.includes(tabParam) ? tabParam : 'overview';
    if (resolved !== activeTab) {
      setActiveTabState(resolved);
    }
  }, [searchParams, activeTab]);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams(tab === 'overview' ? {} : { tab });
  };

  const fetchGardenerOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await dashboardService.getGardenerDashboard(token);
      if (!ok) throw new Error(data?.error || 'Failed to load gardener dashboard');
      setOverview(data.overview);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchGardenerOverview();
  }, [fetchGardenerOverview]);

  const stats = overview?.stats || {};
  const shopInfo = overview?.shopInfo || user?.shopInfo || {};
  const orderStatusCounts = stats.orderStatusCounts || {};
  const recentProducts = overview?.recentProducts || [];
  const attentionProducts = overview?.attentionProducts || [];
  const recentOrders = overview?.recentOrders || [];

  const sidebarLinks = getGardenerSidebarLinks({
    pathname: location.pathname,
    activeTab,
    onSelectTab: setActiveTab,
    stats
  });

  const headerActions = (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        icon={RefreshCw}
        onClick={fetchGardenerOverview}
        isLoading={loading}
      >
        Refresh
      </Button>
      {activeTab !== 'orders' && (
        <Button
          variant="outline"
          size="sm"
          icon={ShoppingBag}
          onClick={() => setActiveTab('orders')}
        >
          Orders ({orderStatusCounts.pending ?? stats.ordersCount ?? 0} Pending)
        </Button>
      )}
      {activeTab !== 'inventory' && (
        <Button
          variant="primary"
          size="sm"
          icon={Package}
          onClick={() => setActiveTab('inventory')}
        >
          Manage Products
        </Button>
      )}
    </div>
  );

  return (
    <DashboardLayout
      title={shopInfo?.shopName ? `${shopInfo.shopName} — Shop Workspace` : `Gardener Workspace — ${user?.name || 'Horticulturist'}`}
      subtitle={[shopInfo?.city ? `${shopInfo.city}` : null, user?.specialty || 'Manage your shop products, gardening services, and shop orders.']
        .filter(Boolean)
        .join(' • ')}
      role="gardener"
      sidebarLinks={sidebarLinks}
      headerActions={headerActions}
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchGardenerOverview}>
            Retry
          </Button>
        </div>
      )}

      {/* ─── KPI Summary Cards (100% Live MongoDB) ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
            <span>Total Products</span>
            <Package className="w-4 h-4 text-forest dark:text-sage-400" />
          </div>
          <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            {stats.totalProducts ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
            Across {stats.categoriesCount ?? 0} categories
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
            <span>Available Products</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {stats.availableProducts ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
            Visible in customer catalogue
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
            <span>Out of Stock / Hidden</span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-700 dark:text-amber-400">
            {stats.outOfStockProducts ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
            Unavailable to customers
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-500 dark:text-charcoal-400">
            <span>Total Stock Units</span>
            <Layers className="w-4 h-4 text-forest dark:text-sage-400" />
          </div>
          <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            {stats.totalStockUnits ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
            Combined nursery quantity
          </p>
        </Card>
      </div>

      {/* ─── Active View ─── */}
      {activeTab === 'inventory' ? (
        <GardenerProductManager onProductsUpdated={fetchGardenerOverview} />
      ) : activeTab === 'orders' ? (
        <OrderOversightTable onInventoryChanged={fetchGardenerOverview} />
      ) : activeTab === 'services' ? (
        <GardenerServiceManager />
      ) : activeTab === 'bookings' ? (
        <BookingManagementTable role="gardener" />
      ) : activeTab === 'invoices' ? (
        <GardenerInvoicesPanel />
      ) : activeTab === 'analytics' ? (
        <GardenerAnalyticsPanel />
      ) : activeTab === 'reviews' ? (
        <ReviewManagementPanel role="gardener" products={recentProducts} />
      ) : (
        <div className="space-y-6">
          {/* Quick Product & Order Management Shortcut Strip */}
          <Card padding="p-5" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-forest-50/70 dark:bg-night-800 border-forest-200/70 dark:border-night-700">
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                Nursery Catalog & Order Fulfillment
              </h2>
              <p className="text-xs text-charcoal-700 dark:text-charcoal-300">
                Add plant specimens, update stock quantities, or confirm and advance customer orders through their delivery stages.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-300">
                  Pending: {orderStatusCounts.pending ?? 0}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-300">
                  Confirmed: {orderStatusCounts.confirmed ?? 0}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 dark:bg-indigo-900/40 dark:text-indigo-300">
                  Completed: {orderStatusCounts.completed ?? 0}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-300">
                  Delivered: {orderStatusCounts.delivered ?? 0}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="md"
                icon={ShoppingBag}
                onClick={() => setActiveTab('orders')}
              >
                Manage Orders
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => setActiveTab('services')}
              >
                Gardening Services ({stats.totalServicesCount ?? 0})
              </Button>
              <Button
                variant="primary"
                size="md"
                icon={Plus}
                onClick={() => setActiveTab('inventory')}
              >
                Open Product Manager
              </Button>
            </div>
          </Card>

          {/* Interactive 4-Period Shop Analytics Graph (Daily / Weekly / Monthly / Yearly) */}
          <GardenerAnalyticsPanel compact />

          {/* Recent Shop Orders Snapshot */}
          <Card padding="p-0" className="overflow-hidden">
            <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                  Recent Shop Orders
                </h3>
                <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                  Latest orders containing products from your shop ({stats.ordersCount ?? 0} total • ৳{(stats.totalRevenue ?? 0).toLocaleString()} collected)
                </p>
              </div>
              <Button variant="ghost" size="sm" icon={ArrowRight} onClick={() => setActiveTab('orders')}>
                Manage All
              </Button>
            </div>
            {recentOrders.length === 0 ? (
              <div className="p-6 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                No shop orders received yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-offwhite dark:bg-night-900 text-charcoal-500 dark:text-charcoal-400 uppercase text-[10px]">
                    <tr>
                      <th className="px-5 py-2.5 font-semibold">Order #</th>
                      <th className="px-4 py-2.5 font-semibold">Customer</th>
                      <th className="px-4 py-2.5 font-semibold">Items</th>
                      <th className="px-4 py-2.5 font-semibold">Shop Subtotal</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-charcoal-100 dark:divide-night-700">
                    {recentOrders.map((ord) => (
                      <tr key={ord._id} className="hover:bg-offwhite/60 dark:hover:bg-night-900/40">
                        <td className="px-5 py-2.5 font-mono font-bold text-forest-900 dark:text-gray-100">{ord.orderNumber}</td>
                        <td className="px-4 py-2.5 text-charcoal-700 dark:text-charcoal-300">{ord.customerName}</td>
                        <td className="px-4 py-2.5 text-charcoal-700 dark:text-charcoal-300">{ord.itemCount} item(s)</td>
                        <td className="px-4 py-2.5 font-bold text-forest-800 dark:text-sage-300">৳{Number(ord.shopSubtotal || 0).toLocaleString()}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant={ord.orderStatus === 'delivered' ? 'success' : ord.orderStatus === 'cancelled' ? 'danger' : 'warning'} size="sm" className="capitalize">
                            {ord.orderStatus}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Recent Products Table */}
            <Card padding="p-0" className="xl:col-span-7 overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                    Recent Products
                  </h3>
                  <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                    Most recently updated items in your inventory
                  </p>
                </div>
                <Button variant="ghost" size="sm" icon={ArrowRight} onClick={() => setActiveTab('inventory')}>
                  Manage All
                </Button>
              </div>

              {loading && !overview ? (
                <div className="p-8 text-center text-xs text-charcoal-500">Loading products...</div>
              ) : recentProducts.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                    You have not added any plant specimens yet.
                  </p>
                  <Button variant="primary" size="sm" icon={Plus} onClick={() => setActiveTab('inventory')}>
                    Add First Product
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-offwhite dark:bg-night-900 text-charcoal-500 dark:text-charcoal-400 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Specimen</th>
                        <th className="px-4 py-3 font-semibold">Price</th>
                        <th className="px-4 py-3 font-semibold">Stock</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-charcoal-100 dark:divide-night-700">
                      {recentProducts.map((p) => (
                        <tr key={p._id} className="hover:bg-offwhite/60 dark:hover:bg-night-900/40">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                                <ProductImage src={p.image} alt={p.name} className="w-10 h-10 object-cover" />
                              </div>
                              <div>
                                <div className="font-semibold text-charcoal-900 dark:text-gray-100">{p.name}</div>
                                <div className="text-[11px] text-charcoal-500 dark:text-charcoal-400">{p.category}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-bold text-forest-800 dark:text-sage-300">
                            ৳{p.price.toLocaleString()}
                          </td>
                          <td className="px-4 py-3 text-charcoal-700 dark:text-gray-200">
                            {p.stock}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={p.inStock ? 'success' : 'danger'} size="sm">
                              {p.inStock ? 'In Stock' : 'Unavailable'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* Stock Attention Panel */}
            <Card padding="p-0" className="xl:col-span-5 overflow-hidden">
              <div className="px-5 py-4 border-b border-charcoal-100 dark:border-night-700">
                <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
                  Stock Attention
                </h3>
                <p className="text-xs text-charcoal-500 dark:text-charcoal-400">
                  Unavailable or low-stock items (5 units or fewer)
                </p>
              </div>

              {attentionProducts.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <p className="text-xs font-semibold text-charcoal-700 dark:text-gray-200">
                    All listed products are well stocked
                  </p>
                  <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                    No low-stock or unavailable products need attention right now.
                  </p>
                </div>
              ) : (
                <div className="p-4 space-y-2.5">
                  {attentionProducts.map((p) => (
                    <div
                      key={p._id}
                      className="p-3 rounded-lg bg-offwhite dark:bg-night-900 border border-charcoal-100 dark:border-night-700 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-md overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                          <ProductImage src={p.image} alt={p.name} className="w-9 h-9 object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-charcoal-900 dark:text-gray-100 truncate">{p.name}</p>
                          <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
                            {p.stock} units remaining
                          </p>
                        </div>
                      </div>
                      <Badge variant={p.inStock ? 'warning' : 'danger'} size="sm">
                        {p.inStock ? 'Low Stock' : 'Hidden'}
                      </Badge>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full mt-2"
                    onClick={() => setActiveTab('inventory')}
                  >
                    Update Inventory
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
