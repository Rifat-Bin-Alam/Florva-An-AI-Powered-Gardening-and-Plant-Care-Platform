import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Store, Sprout, Layers, Package, ArrowRight,
  Clock, AlertTriangle, LayoutGrid, Eye, ShoppingBag, User
} from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import StarRating from '../../components/common/StarRating';
import {
  RevenueLineChart,
  PeriodBarChart,
  DistributionList
} from '../../components/common/AnalyticsCharts';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { getCustomerSidebarLinks } from '../../utils/roleNavigation';
import { productService } from '../../services/productService';
import { dashboardService } from '../../services/dashboardService';

export default function CustomerDashboard() {
  const { user, token } = useAuth();
  const { cartCount } = useCart();
  const location = useLocation();
  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRecentlyViewed = useCallback(async () => {
    if (!user?._id) return;
    try {
      const key = `florva_recent_products_${user._id}`;
      const raw = localStorage.getItem(key);
      if (!raw) {
        setRecentlyViewed([]);
        return;
      }
      const ids = JSON.parse(raw);
      if (!Array.isArray(ids) || ids.length === 0) {
        setRecentlyViewed([]);
        return;
      }

      const { ok, data } = await productService.getCatalog();
      if (!ok || !data) return;
      const catalogMap = new Map((data.products || []).map((p) => [p._id, p]));
      const validRecent = ids.map((id) => catalogMap.get(id)).filter(Boolean).slice(0, 4);
      setRecentlyViewed(validRecent);
    } catch {
      setRecentlyViewed([]);
    }
  }, [user?._id]);

  const fetchCustomerOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [ovResult, anResult] = await Promise.all([
        dashboardService.getCustomerDashboard(token),
        dashboardService.getCustomerAnalytics(token)
      ]);
      if (!ovResult.ok) throw new Error(ovResult.data?.error || 'Failed to load dashboard overview');
      setOverview(ovResult.data.overview);

      if (anResult.ok) {
        setAnalytics(anResult.data.analytics);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchCustomerOverview();
    loadRecentlyViewed();
  }, [fetchCustomerOverview, loadRecentlyViewed]);

  const stats = overview?.stats || {};
  const featuredProducts = overview?.featuredProducts || [];
  const categoryBreakdown = overview?.categoryBreakdown || [];
  const recentOrders = overview?.recentOrders || [];
  const plantsSummary = overview?.plantsSummary || {
    totalPlants: 0,
    dueForWateringCount: 0,
    recentPlants: []
  };

  const sidebarLinks = getCustomerSidebarLinks({
    pathname: location.pathname,
    search: location.search,
    cartCount,
    ordersCount: stats.totalOrdersCount,
    plantsCount: plantsSummary.totalPlants
  });

  const headerActions = (
    <div className="flex items-center gap-2">
      <Link to="/orders">
        <Button variant="outline" size="sm" icon={Package}>
          My Orders
        </Button>
      </Link>
      <Link to="/products">
        <Button variant="primary" size="sm" icon={Store}>
          Browse Catalogue
        </Button>
      </Link>
    </div>
  );

  return (
    <DashboardLayout
      title={`Welcome, ${user?.name || 'Customer'}`}
      subtitle="Manage your orders, review recently inspected plants, and explore fresh nursery arrivals."
      role="customer"
      sidebarLinks={sidebarLinks}
      headerActions={headerActions}
    >
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchCustomerOverview}>
            Retry
          </Button>
        </div>
      )}

      {/* ─── High-Contrast Welcome Banner (Fixed for Light & Dark Mode) ─── */}
      <Card variant="forest" padding="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-700 dark:bg-forest-900 text-sage-100 border border-forest-600 dark:border-forest-700">
              Florva Botanical Marketplace
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Discover Fresh Nursery Specimens
            </h2>
            <p className="text-xs sm:text-sm text-sage-100 leading-relaxed">
              Every plant listed in the catalogue is verified in stock by our gardeners, with live inventory updates whenever you place or cancel an order.
            </p>
          </div>
          <Link to="/products" className="shrink-0">
            <Button variant="secondary" size="md" icon={ArrowRight}>
              Explore All Plants
            </Button>
          </Link>
        </div>
      </Card>

      {/* ─── Live Storefront & Order Summary Cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-300">
            <span>Available Products</span>
            <Sprout className="w-4 h-4 text-forest-700 dark:text-sage-400" />
          </div>
          <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            {loading ? '...' : stats.availableProductsCount ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
            In-stock items ready to order
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-300">
            <span>Active Categories</span>
            <Layers className="w-4 h-4 text-forest-700 dark:text-sage-400" />
          </div>
          <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            {loading ? '...' : stats.categoriesCount ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
            Botanical & gardening collections
          </p>
        </Card>

        <Card padding="p-5" className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-300">
            <span>My Orders</span>
            <Package className="w-4 h-4 text-forest-700 dark:text-sage-400" />
          </div>
          <div className="text-2xl font-bold text-forest-900 dark:text-gray-100">
            {loading ? '...' : stats.totalOrdersCount ?? 0}
          </div>
          <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
            {stats.activeOrdersCount ?? 0} active • ৳{(analytics?.totalSpent ?? 0).toLocaleString()} spent
          </p>
        </Card>
      </div>

      {/* ─── Personal Shopping Analytics ─── */}
      {analytics && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                My Order Statuses
              </h3>
              <DistributionList
                segments={[
                  { label: 'pending', count: analytics.orderStatusCounts?.pending || 0, colorClass: 'bg-amber-500' },
                  { label: 'confirmed', count: analytics.orderStatusCounts?.confirmed || 0, colorClass: 'bg-sky-600' },
                  { label: 'completed', count: analytics.orderStatusCounts?.completed || 0, colorClass: 'bg-indigo-600' },
                  { label: 'delivered', count: analytics.orderStatusCounts?.delivered || 0, colorClass: 'bg-emerald-600' },
                  { label: 'cancelled', count: analytics.orderStatusCounts?.cancelled || 0, colorClass: 'bg-rose-600' }
                ]}
                emptyMessage="Place your first order to see status tracking."
              />
            </Card>

            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                Monthly Order Activity
              </h3>
              <PeriodBarChart
                data={analytics.monthlyOrders || []}
                valueKey="orders"
                labelKey="period"
                emptyMessage="No monthly order history yet."
              />
            </Card>

            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                Personal Spending Over Time (BDT)
              </h3>
              <RevenueLineChart
                data={analytics.monthlyOrders || []}
                valueKey="spent"
                labelKey="period"
                emptyMessage="No paid orders recorded yet."
              />
            </Card>
          </div>

          {(analytics.eligibleReviewItems?.length > 0 || analytics.recentReviews?.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {analytics.eligibleReviewItems?.length > 0 && (
                <Card padding="p-5" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                      Awaiting Your Review ({analytics.eligibleForReviewCount})
                    </h3>
                    <Link to="/orders" className="text-xs font-semibold text-forest-700 dark:text-sage-300 hover:underline">
                      Write Review
                    </Link>
                  </div>
                  <div className="space-y-2">
                    {analytics.eligibleReviewItems.slice(0, 3).map((item) => (
                      <Link
                        key={`${item.orderId}-${item.productId}`}
                        to={`/products/${item.productId}#customer-reviews`}
                        className="p-2.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 flex items-center justify-between gap-2 hover:border-forest/50"
                      >
                        <span className="text-xs font-semibold text-charcoal-900 dark:text-gray-100 truncate">
                          {item.name}
                        </span>
                        <span className="text-[11px] font-mono text-forest-700 dark:text-sage-300 shrink-0">
                          {item.orderNumber}
                        </span>
                      </Link>
                    ))}
                  </div>
                </Card>
              )}

              {analytics.recentReviews?.length > 0 && (
                <Card padding="p-5" className="space-y-3">
                  <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                    Your Recent Reviews
                  </h3>
                  <div className="space-y-2">
                    {analytics.recentReviews.slice(0, 3).map((rev) => (
                      <div
                        key={rev._id}
                        className="p-2.5 rounded-lg bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-charcoal-900 dark:text-gray-100 truncate">
                            {rev.product?.name || 'Product'}
                          </span>
                          <StarRating value={rev.rating} size="sm" />
                        </div>
                        <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400 line-clamp-1">
                          {rev.title || rev.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── My Personal Plants ─── */}
      <Card padding="p-5" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-200 dark:border-night-700 pb-3">
          <div>
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              My Personal Plants ({plantsSummary.totalPlants ?? 0})
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              {plantsSummary.dueForWateringCount > 0
                ? `${plantsSummary.dueForWateringCount} plant(s) due or overdue for watering`
                : 'Track watering schedules, light conditions, and plant photos'}
            </p>
          </div>
          <Link to="/my-plants">
            <Button variant="primary" size="sm" icon={Sprout}>
              {plantsSummary.totalPlants > 0 ? 'Manage My Plants' : 'Add Your First Plant'}
            </Button>
          </Link>
        </div>

        {(plantsSummary.recentPlants || []).length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              You have not added any personal plants yet.
            </p>
            <Link to="/my-plants" className="inline-block">
              <Button variant="outline" size="sm" icon={ArrowRight}>
                Open My Plants
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {plantsSummary.recentPlants.map((pl) => (
              <Link
                key={pl._id}
                to={`/my-plants/${pl._id}`}
                className="p-3 rounded-xl bg-offwhite-100 dark:bg-night-900 border border-charcoal-200 dark:border-night-700 hover:border-forest/50 flex items-center gap-3 transition-colors"
              >
                <div className="w-12 h-12 rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                  <ProductImage src={pl.image} alt={pl.name} className="w-12 h-12 object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-forest-900 dark:text-gray-100 truncate">
                    {pl.name}
                  </p>
                  <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400 truncate capitalize">
                    {pl.species || pl.locationType}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* ─── Recent Orders Summary ─── */}
      <Card padding="p-5" className="space-y-4">
        <div className="flex items-center justify-between border-b border-charcoal-200 dark:border-night-700 pb-3">
          <div>
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Recent Orders
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Live order records from MongoDB
            </p>
          </div>
          <Link to="/orders">
            <Button variant="outline" size="sm" icon={ArrowRight}>
              View Order History
            </Button>
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-4 text-center text-xs text-charcoal-600 dark:text-charcoal-400">
            You have not placed any orders yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-offwhite-100 dark:bg-night-900 text-charcoal-700 dark:text-charcoal-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Order #</th>
                  <th className="px-4 py-2.5 font-semibold">Items</th>
                  <th className="px-4 py-2.5 font-semibold">Total</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-charcoal-200 dark:divide-night-700">
                {recentOrders.map((o) => (
                  <tr key={o._id}>
                    <td className="px-4 py-2.5 font-mono font-bold text-forest-900 dark:text-gray-100">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-2.5 text-charcoal-700 dark:text-charcoal-300">
                      {o.items?.reduce((s, i) => s + i.quantity, 0) || 0} item(s)
                    </td>
                    <td className="px-4 py-2.5 font-bold text-forest-800 dark:text-sage-300">
                      ৳{o.totalAmount.toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={
                          o.orderStatus === 'cancelled' || o.orderStatus === 'refunded'
                            ? 'danger'
                            : o.orderStatus === 'delivered'
                              ? 'success'
                              : o.orderStatus === 'confirmed' || o.orderStatus === 'completed'
                                ? 'info'
                                : 'warning'
                        }
                        size="sm"
                        className="capitalize"
                      >
                        {o.orderStatus}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ─── Browse by Category ─── */}
      {categoryBreakdown.length > 0 && (
        <Card padding="p-5" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Browse by Category
            </h3>
            <Link to="/products" className="text-xs font-semibold text-forest-700 dark:text-sage-400 hover:underline">
              View All
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {categoryBreakdown.map((item) => (
              <Link
                key={item.category}
                to={`/products?category=${encodeURIComponent(item.category)}`}
                className="px-3.5 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-offwhite-100 dark:bg-night-900 hover:border-forest dark:hover:border-sage-400 text-xs font-semibold text-charcoal-900 dark:text-gray-200 flex items-center gap-2 transition-colors"
              >
                <span>{item.category}</span>
                <span className="px-1.5 py-0.5 rounded bg-forest-100 dark:bg-night-800 text-forest-900 dark:text-sage-300 text-[10px] font-bold">
                  {item.count}
                </span>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* ─── Available Specimens ─── */}
      <Card padding="p-5" className="space-y-4">
        <div className="flex items-center justify-between border-b border-charcoal-200 dark:border-night-700 pb-3">
          <div>
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Available in the Catalogue
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Recently published plants currently in stock
            </p>
          </div>
          <Link to="/products">
            <Button variant="outline" size="sm" icon={ArrowRight}>
              Open Full Catalogue
            </Button>
          </Link>
        </div>

        {loading && !overview ? (
          <div className="py-8 text-center text-xs text-charcoal-600">Loading available plants...</div>
        ) : featuredProducts.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <Sprout className="w-8 h-8 text-charcoal-400 dark:text-night-500 mx-auto" />
            <p className="text-xs font-semibold text-charcoal-700 dark:text-gray-200">
              No products are currently available
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {featuredProducts.map((product) => (
              <Link
                key={product._id}
                to={`/products/${product._id}`}
                className="p-3.5 rounded-xl border border-charcoal-200 dark:border-night-700 bg-offwhite-100 dark:bg-night-900/70 hover:border-forest-500 dark:hover:border-sage-400 transition-colors flex items-center gap-3.5 group"
              >
                <div className="w-[72px] h-[72px] rounded-lg overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                  <ProductImage src={product.image} alt={product.name} className="w-[72px] h-[72px] object-cover" />
                </div>
                <div className="min-w-0 flex-grow space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-forest-900 dark:text-gray-100 truncate group-hover:text-forest-700 dark:group-hover:text-sage-300">
                      {product.name}
                    </h4>
                    <span className="text-sm font-bold text-forest-800 dark:text-sage-300 shrink-0">
                      ৳{product.price.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <Badge variant="default" size="sm">{product.category}</Badge>
                    <span className="text-emerald-800 dark:text-emerald-400 font-semibold">
                      {product.stock} in stock
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      {/* ─── Recently Viewed Specimens ─── */}
      <Card padding="p-5" className="space-y-4">
        <div className="flex items-center gap-2 border-b border-charcoal-200 dark:border-night-700 pb-3">
          <Clock className="w-4 h-4 text-forest-700 dark:text-sage-400" />
          <div>
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              Recently Viewed Specimens
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Products you recently inspected in detail
            </p>
          </div>
        </div>

        {recentlyViewed.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <Eye className="w-6 h-6 text-charcoal-400 dark:text-night-500 mx-auto" />
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              You have not inspected any plant detail pages yet.
            </p>
            <Link to="/products" className="inline-block">
              <Button variant="outline" size="sm">
                Browse Catalogue
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {recentlyViewed.map((product) => (
              <Link
                key={product._id}
                to={`/products/${product._id}`}
                className="p-3 rounded-lg border border-charcoal-200 dark:border-night-700 bg-offwhite-100 dark:bg-night-900 hover:border-forest dark:hover:border-sage-400 transition-colors flex items-center gap-3"
              >
                <div className="w-12 h-12 rounded-md overflow-hidden border border-charcoal-200 dark:border-night-600 shrink-0">
                  <ProductImage src={product.image} alt={product.name} className="w-12 h-12 object-cover" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-charcoal-900 dark:text-gray-100 truncate">
                    {product.name}
                  </p>
                  <p className="text-xs font-semibold text-forest-800 dark:text-sage-300">
                    ৳{product.price.toLocaleString()}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
