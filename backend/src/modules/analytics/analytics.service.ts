import type { Types } from 'mongoose';
import { Order } from '../order/order.model.js';
import { Product } from '../product/product.model.js';
import { Review } from '../review/review.model.js';
import { User } from '../user/user.model.js';
import type { AnalyticsQuery, InventoryOverview } from './analytics.interface.js';

const resolveDateRange = (
  range = '30d',
  startDate?: string,
  endDate?: string
): { start: Date; end: Date } => {
  const now = new Date();
  const end = endDate ? new Date(endDate) : new Date(now);
  end.setHours(23, 59, 59, 999);

  let start: Date;
  if (range === 'custom' && startDate) {
    start = new Date(startDate);
  } else {
    start = new Date(now);
    if (range === '7d') start.setDate(start.getDate() - 6);
    else if (range === '3m') start.setMonth(start.getMonth() - 3);
    else if (range === '6m') start.setMonth(start.getMonth() - 6);
    else if (range === '12m') start.setFullYear(start.getFullYear() - 1);
    else start.setDate(start.getDate() - 29);
  }
  start.setHours(0, 0, 0, 0);
  return { start, end };
};

const getPeriodFormat = (groupBy = 'daily'): string => {
  if (groupBy === 'yearly') return '%Y';
  if (groupBy === 'monthly') return '%Y-%m';
  if (groupBy === 'weekly') return '%Y-W%V';
  return '%Y-%m-%d';
};

const resolvePeriodConfig = (period: string) => {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);

  if (period === 'weekly') {
    start.setDate(start.getDate() - 83);
    start.setHours(0, 0, 0, 0);
    return { period: 'weekly', groupBy: 'weekly', format: '%Y-W%V', start, end };
  }
  if (period === 'monthly') {
    start.setMonth(start.getMonth() - 11);
    start.setDate(1);
    start.setHours(0, 0, 0, 0);
    return { period: 'monthly', groupBy: 'monthly', format: '%Y-%m', start, end };
  }
  if (period === 'yearly') {
    start.setFullYear(start.getFullYear() - 4);
    start.setMonth(0, 1);
    start.setHours(0, 0, 0, 0);
    return { period: 'yearly', groupBy: 'yearly', format: '%Y', start, end };
  }

  start.setDate(start.getDate() - 13);
  start.setHours(0, 0, 0, 0);
  return { period: 'daily', groupBy: 'daily', format: '%Y-%m-%d', start, end };
};

const toInventoryOverview = (
  entry?: Partial<InventoryOverview>
): InventoryOverview =>
  entry
    ? {
        inStock: entry.inStock || 0,
        lowStock: entry.lowStock || 0,
        outOfStock: entry.outOfStock || 0,
      }
    : { inStock: 0, lowStock: 0, outOfStock: 0 };

const getCustomerAnalytics = async (customerId: Types.ObjectId) => {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const [statusAgg, monthlyAgg, deliveredOrders, myReviews, totalSpentAgg] =
    await Promise.all([
      Order.aggregate([
        { $match: { customer: customerId } },
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { customer: customerId, createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            orders: { $sum: 1 },
            spent: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: ['$paymentStatus', 'paid'] },
                      {
                        $not: {
                          $in: ['$orderStatus', ['cancelled', 'refunded']],
                        },
                      },
                    ],
                  },
                  '$totalAmount',
                  0,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Order.find({ customer: customerId, orderStatus: 'delivered' })
        .select('_id orderNumber deliveredAt items')
        .sort({ deliveredAt: -1 })
        .limit(20)
        .lean(),
      Review.find({ customer: customerId })
        .select('order product rating title comment createdAt')
        .populate('product', 'name category image')
        .sort({ createdAt: -1 })
        .lean(),
      Order.aggregate([
        {
          $match: {
            customer: customerId,
            paymentStatus: 'paid',
            orderStatus: { $nin: ['cancelled', 'refunded'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
    ]);

  const orderStatusCounts: Record<string, number> = {
    pending: 0,
    confirmed: 0,
    completed: 0,
    delivered: 0,
    cancelled: 0,
    refunded: 0,
  };
  statusAgg.forEach((s) => {
    if (s._id && Object.prototype.hasOwnProperty.call(orderStatusCounts, s._id)) {
      orderStatusCounts[s._id] = s.count;
    }
  });

  const reviewedKeys = new Set(
    myReviews.map((r) => {
      const prodRef = r.product as unknown as { _id?: Types.ObjectId } | Types.ObjectId;
      const prodId =
        prodRef && typeof prodRef === 'object' && '_id' in prodRef && prodRef._id
          ? prodRef._id.toString()
          : prodRef?.toString();
      return `${r.order?.toString()}_${prodId}`;
    })
  );

  const eligibleReviewItems: Array<{
    orderId: Types.ObjectId;
    orderNumber: string;
    deliveredAt: Date | null;
    productId: Types.ObjectId;
    name: string;
    image: string;
    price: number;
  }> = [];

  deliveredOrders.forEach((order) => {
    (order.items || []).forEach((item) => {
      const key = `${order._id.toString()}_${item.product.toString()}`;
      if (!reviewedKeys.has(key)) {
        eligibleReviewItems.push({
          orderId: order._id,
          orderNumber: order.orderNumber,
          deliveredAt: order.deliveredAt,
          productId: item.product,
          name: item.name,
          image: item.image,
          price: item.price,
        });
      }
    });
  });

  return {
    totalSpent: totalSpentAgg[0]?.total || 0,
    orderStatusCounts,
    monthlyOrders: monthlyAgg.map((m) => ({
      period: m._id,
      orders: m.orders,
      spent: m.spent,
    })),
    eligibleReviewItems: eligibleReviewItems.slice(0, 6),
    eligibleForReviewCount: eligibleReviewItems.length,
    recentReviews: myReviews.slice(0, 5),
  };
};

const getGardenerAnalytics = async (
  gardenerId: Types.ObjectId,
  query: AnalyticsQuery
) => {
  const { period, range = '30d', groupBy = 'daily', startDate, endDate } = query;

  let start: Date;
  let end: Date;
  let periodFormat: string;
  let resolvedPeriod = period || groupBy;
  let resolvedGroupBy = groupBy;

  if (period && ['daily', 'weekly', 'monthly', 'yearly'].includes(period)) {
    const cfg = resolvePeriodConfig(period);
    start = cfg.start;
    end = cfg.end;
    periodFormat = cfg.format;
    resolvedPeriod = cfg.period;
    resolvedGroupBy = cfg.groupBy;
  } else {
    ({ start, end } = resolveDateRange(range, startDate, endDate));
    periodFormat = getPeriodFormat(groupBy);
  }

  const [
    salesOverTimeAgg,
    periodStatusAgg,
    productPerfAgg,
    statusAgg,
    inventoryAgg,
  ] = await Promise.all([
    Order.aggregate([
      {
        $match: {
          'items.gardener': gardenerId,
          createdAt: { $gte: start, $lte: end },
        },
      },
      { $unwind: '$items' },
      { $match: { 'items.gardener': gardenerId } },
      {
        $group: {
          _id: {
            period: { $dateToString: { format: periodFormat, date: '$createdAt' } },
            orderId: '$_id',
          },
          orderValidPaid: {
            $first: {
              $and: [
                { $eq: ['$paymentStatus', 'paid'] },
                { $not: { $in: ['$orderStatus', ['cancelled', 'refunded']] } },
              ],
            },
          },
          itemRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
          units: { $sum: '$items.quantity' },
        },
      },
      {
        $group: {
          _id: '$_id.period',
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: ['$orderValidPaid', '$itemRevenue', 0] } },
          unitsSold: { $sum: { $cond: ['$orderValidPaid', '$units', 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      {
        $match: {
          'items.gardener': gardenerId,
          createdAt: { $gte: start, $lte: end },
        },
      },
      { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      {
        $match: {
          'items.gardener': gardenerId,
          paymentStatus: 'paid',
          orderStatus: { $nin: ['cancelled', 'refunded'] },
          createdAt: { $gte: start, $lte: end },
        },
      },
      { $unwind: '$items' },
      { $match: { 'items.gardener': gardenerId } },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          unitsSold: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        },
      },
      { $sort: { unitsSold: -1 } },
      { $limit: 10 },
    ]),
    Order.aggregate([
      { $match: { 'items.gardener': gardenerId } },
      { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
    ]),
    Product.aggregate([
      { $match: { gardener: gardenerId } },
      {
        $group: {
          _id: null,
          inStock: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$status', 'in_stock'] }, { $gt: ['$stock', 5] }] },
                1,
                0,
              ],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', 5] }] },
                1,
                0,
              ],
            },
          },
          outOfStock: {
            $sum: {
              $cond: [
                { $or: [{ $lte: ['$stock', 0] }, { $ne: ['$status', 'in_stock'] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const salesOverTime = salesOverTimeAgg.map((item) => ({
    period: item._id,
    revenue: item.revenue,
    orders: item.orders,
    unitsSold: item.unitsSold,
  }));

  const periodStatusMap: Record<string, number> = {};
  periodStatusAgg.forEach((s) => {
    if (s._id) periodStatusMap[s._id] = s.count;
  });

  const bestSellingProducts = [...productPerfAgg]
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 6)
    .map((p) => ({
      productId: p._id,
      name: p.name,
      unitsSold: p.unitsSold,
      revenue: p.revenue,
    }));

  const revenueByProduct = [...productPerfAgg]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6)
    .map((p) => ({
      productId: p._id,
      name: p.name,
      revenue: p.revenue,
      unitsSold: p.unitsSold,
    }));

  return {
    period: resolvedPeriod,
    range,
    groupBy: resolvedGroupBy,
    analytics: {
      summary: {
        totalRevenue: salesOverTime.reduce((sum, d) => sum + d.revenue, 0),
        totalOrders: salesOverTime.reduce((sum, d) => sum + d.orders, 0),
        completedOrders:
          (periodStatusMap.completed || 0) + (periodStatusMap.delivered || 0),
        pendingOrders: periodStatusMap.pending || 0,
        totalUnitsSold: salesOverTime.reduce((sum, d) => sum + d.unitsSold, 0),
      },
      salesOverTime,
      bestSellingProducts,
      revenueByProduct,
      orderStatusDistribution: statusAgg.map((s) => ({
        status: s._id || 'pending',
        count: s.count,
      })),
      inventoryOverview: toInventoryOverview(inventoryAgg[0]),
    },
  };
};

const getAdminAnalytics = async (query: AnalyticsQuery) => {
  const { range = '30d', groupBy = 'daily' } = query;
  const { start, end } = resolveDateRange(range);
  const periodFormat = getPeriodFormat(groupBy);

  const [
    revenueOverTimeAgg,
    userRegAgg,
    orderStatusAgg,
    paymentMethodAgg,
    topProductsAgg,
    inventoryAgg,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: periodFormat, date: '$createdAt' } },
          orders: { $sum: 1 },
          revenue: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$paymentStatus', 'paid'] },
                    {
                      $not: {
                        $in: ['$orderStatus', ['cancelled', 'refunded']],
                      },
                    },
                  ],
                },
                '$totalAmount',
                0,
              ],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: periodFormat, date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          orderStatus: { $nin: ['cancelled', 'refunded'] },
        },
      },
      {
        $group: {
          _id: '$paymentMethod',
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    Order.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          orderStatus: { $nin: ['cancelled', 'refunded'] },
        },
      },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          unitsSold: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 6 },
    ]),
    Product.aggregate([
      {
        $group: {
          _id: null,
          inStock: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ['$status', 'in_stock'] }, { $gt: ['$stock', 5] }] },
                1,
                0,
              ],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                { $and: [{ $gt: ['$stock', 0] }, { $lte: ['$stock', 5] }] },
                1,
                0,
              ],
            },
          },
          outOfStock: {
            $sum: {
              $cond: [
                { $or: [{ $lte: ['$stock', 0] }, { $ne: ['$status', 'in_stock'] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
  ]);

  return {
    range,
    groupBy,
    analytics: {
      revenueOverTime: revenueOverTimeAgg.map((r) => ({
        period: r._id,
        revenue: r.revenue,
        orders: r.orders,
      })),
      customerRegistrations: userRegAgg.map((u) => ({
        period: u._id,
        count: u.count,
      })),
      orderStatusDistribution: orderStatusAgg.map((s) => ({
        status: s._id || 'pending',
        count: s.count,
      })),
      paymentMethodDistribution: paymentMethodAgg.map((p) => ({
        method: p._id || 'Unknown',
        count: p.count,
        revenue: p.revenue,
      })),
      topProducts: topProductsAgg.map((p) => ({
        productId: p._id,
        name: p.name,
        unitsSold: p.unitsSold,
        revenue: p.revenue,
      })),
      inventoryOverview: toInventoryOverview(inventoryAgg[0]),
    },
  };
};

export const AnalyticsService = {
  getCustomerAnalytics,
  getGardenerAnalytics,
  getAdminAnalytics,
};
