import React, { useState, useEffect, useCallback } from 'react';
import { TrendingUp, ShoppingBag, CheckCircle2, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import {
  RevenueLineChart,
  PeriodBarChart,
  HorizontalRankChart,
  DistributionList,
} from '../../components/common/AnalyticsCharts';
import { useAuth } from '../../context/AuthContext';
import { dashboardService } from '../../services/dashboardService';

const PERIOD_FILTERS = [
  { key: 'daily', label: 'Daily', caption: 'Last 14 days' },
  { key: 'weekly', label: 'Weekly', caption: 'Last 12 weeks' },
  { key: 'monthly', label: 'Monthly', caption: 'Last 12 months' },
  { key: 'yearly', label: 'Yearly', caption: 'Last 5 years' },
];

export default function GardenerAnalyticsPanel({ compact = false }) {
  const { token } = useAuth();
  const [period, setPeriod] = useState('monthly');
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAnalytics = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const { ok, data } = await dashboardService.getGardenerAnalytics(period, token);
      if (!ok) throw new Error(data?.error || 'Failed to load shop analytics');
      setAnalytics(data.analytics);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, period]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const activePeriodMeta = PERIOD_FILTERS.find((p) => p.key === period) || PERIOD_FILTERS[2];
  const summary = analytics?.summary || {
    totalRevenue: 0,
    totalOrders: 0,
    completedOrders: 0,
    pendingOrders: 0,
    totalUnitsSold: 0,
  };
  const salesOverTime = analytics?.salesOverTime || [];
  const bestSelling = analytics?.bestSellingProducts || [];
  const revenueByProduct = analytics?.revenueByProduct || [];
  const inv = analytics?.inventoryOverview || { inStock: 0, lowStock: 0, outOfStock: 0 };

  const statusSegments = (analytics?.orderStatusDistribution || []).map((s) => ({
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
              : 'bg-amber-500',
  }));

  const inventorySegments = [
    { label: 'In Stock (>5)', count: inv.inStock, colorClass: 'bg-emerald-600' },
    { label: 'Low Stock (1-5)', count: inv.lowStock, colorClass: 'bg-amber-500' },
    { label: 'Out of Stock', count: inv.outOfStock, colorClass: 'bg-rose-600' },
  ];

  return (
    <div className="space-y-5">
      <Card padding="p-4" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-forest-900 dark:text-gray-100">
            Shop Revenue & Order Performance
          </h2>
          <p className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
            Showing {activePeriodMeta.label} trend ({activePeriodMeta.caption}) • Valid paid shop items only
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-charcoal-200 dark:border-night-700 overflow-hidden bg-offwhite-100 dark:bg-night-900 p-0.5">
            {PERIOD_FILTERS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  period === p.key
                    ? 'bg-forest text-white shadow-2xs dark:bg-sage dark:text-night-950'
                    : 'text-charcoal-700 dark:text-charcoal-300 hover:text-forest-900 dark:hover:text-gray-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" icon={RefreshCw} onClick={fetchAnalytics} isLoading={loading}>
            Refresh
          </Button>
        </div>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-4" className="space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">
            <span>Total Revenue</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-forest-900 dark:text-sage-300">
            ৳{summary.totalRevenue.toLocaleString()}
          </div>
          <p className="text-[10px] text-charcoal-500 dark:text-charcoal-400">Excludes unpaid & cancelled</p>
        </Card>

        <Card padding="p-4" className="space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">
            <span>Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-forest dark:text-sage-400" />
          </div>
          <div className="text-xl font-extrabold text-forest-900 dark:text-gray-100">
            {summary.totalOrders}
          </div>
          <p className="text-[10px] text-charcoal-500 dark:text-charcoal-400">{activePeriodMeta.caption}</p>
        </Card>

        <Card padding="p-4" className="space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">
            <span>Completed Orders</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
            {summary.completedOrders}
          </div>
          <p className="text-[10px] text-charcoal-500 dark:text-charcoal-400">Completed or delivered</p>
        </Card>

        <Card padding="p-4" className="space-y-1">
          <div className="flex items-center justify-between text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">
            <span>Pending Orders</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-extrabold text-amber-700 dark:text-amber-400">
            {summary.pendingOrders}
          </div>
          <p className="text-[10px] text-charcoal-500 dark:text-charcoal-400">Awaiting confirmation</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="p-5" className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
              Sales Revenue Over Time ({activePeriodMeta.label})
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Paid shop revenue in BDT ({activePeriodMeta.caption})
            </p>
          </div>
          <RevenueLineChart
            data={salesOverTime}
            valueKey="revenue"
            labelKey="period"
            emptyMessage={`No paid sales recorded in the ${activePeriodMeta.label.toLowerCase()} window.`}
          />
        </Card>

        <Card padding="p-5" className="space-y-3">
          <div>
            <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
              Orders Over Time ({activePeriodMeta.label})
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-400">
              Orders containing your shop specimens
            </p>
          </div>
          <PeriodBarChart
            data={salesOverTime}
            valueKey="orders"
            labelKey="period"
            emptyMessage={`No orders placed in the ${activePeriodMeta.label.toLowerCase()} window.`}
          />
        </Card>
      </div>

      {!compact && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                Best-Selling Products (Units)
              </h3>
              <HorizontalRankChart
                items={bestSelling}
                valueKey="unitsSold"
                formatValue={(v) => `${v} sold`}
                subLabel={(i) => `৳${i.revenue.toLocaleString()}`}
              />
            </Card>

            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                Revenue by Product (BDT)
              </h3>
              <HorizontalRankChart
                items={revenueByProduct}
                valueKey="revenue"
                subLabel={(i) => `${i.unitsSold} units`}
              />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                Order Status Distribution
              </h3>
              <DistributionList segments={statusSegments} emptyMessage="No orders placed yet." />
            </Card>

            <Card padding="p-5" className="space-y-3">
              <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">
                Inventory Health Overview
              </h3>
              <DistributionList segments={inventorySegments} emptyMessage="No products in catalog." />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
