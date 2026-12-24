import { GardeningService } from '../gardening-service/gardening-service.model.js';
import { Order } from '../order/order.model.js';
import { Plant } from '../plant/plant.model.js';
import { Product } from '../product/product.model.js';
import { ServiceBooking } from '../service-booking/service-booking.model.js';
import { User } from '../user/user.model.js';
import type { IUserDocument } from '../user/user.interface.js';

const getCustomerDashboard = async (user: IUserDocument) => {
  const availableFilter = {
    status: 'in_stock',
    stock: { $gt: 0 },
    inStock: true,
  };

  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const [
    availableProductsCount,
    verifiedGardenersCount,
    featuredProducts,
    categoryBreakdown,
    totalOrdersCount,
    activeOrdersCount,
    recentOrders,
    totalPlants,
    dueForWateringCount,
    recentPlants,
  ] = await Promise.all([
    Product.countDocuments(availableFilter),
    User.countDocuments({ role: 'gardener', isActive: true }),
    Product.find(availableFilter)
      .select(
        'name description category price stock image status inStock gardener createdAt'
      )
      .populate('gardener', 'name specialty')
      .sort({ createdAt: -1 })
      .limit(4),
    Product.aggregate([
      { $match: availableFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    Order.countDocuments({ customer: user._id }),
    Order.countDocuments({
      customer: user._id,
      orderStatus: { $in: ['pending', 'confirmed', 'processing', 'shipped'] },
    }),
    Order.find({ customer: user._id })
      .select('orderNumber totalAmount orderStatus paymentStatus items createdAt')
      .sort({ createdAt: -1 })
      .limit(4),
    Plant.countDocuments({ owner: user._id }),
    Plant.countDocuments({
      owner: user._id,
      nextWateringDate: { $ne: null, $lte: endOfToday },
    }),
    Plant.find({ owner: user._id })
      .select(
        'name species image locationType locationDetail wateringFrequencyDays lastWateredAt nextWateringDate createdAt'
      )
      .sort({ createdAt: -1 })
      .limit(4),
  ]);

  return {
    accountStatus: user.isActive ? 'Active' : 'Inactive',
    memberSince: user.createdAt,
    stats: {
      availableProductsCount,
      categoriesCount: categoryBreakdown.length,
      verifiedGardenersCount,
      totalOrdersCount,
      activeOrdersCount,
    },
    featuredProducts,
    categoryBreakdown: categoryBreakdown.map((item) => ({
      category: item._id,
      count: item.count,
    })),
    recentOrders,
    plantsSummary: {
      totalPlants,
      dueForWateringCount,
      recentPlants,
    },
  };
};

const getGardenerDashboard = async (user: IUserDocument) => {
  const gardenerId = user._id;
  const availableFilter = {
    gardener: gardenerId,
    status: 'in_stock',
    stock: { $gt: 0 },
    inStock: true,
  };

  const [
    totalProducts,
    availableProducts,
    stockAgg,
    categoriesUsed,
    recentProducts,
    attentionProducts,
    ordersCount,
    orderStatusAgg,
    revenueAgg,
    recentShopOrdersRaw,
    totalServicesCount,
    pendingBookingsCount,
  ] = await Promise.all([
    Product.countDocuments({ gardener: gardenerId }),
    Product.countDocuments(availableFilter),
    Product.aggregate([
      { $match: { gardener: gardenerId } },
      { $group: { _id: null, totalUnits: { $sum: '$stock' } } },
    ]),
    Product.distinct('category', { gardener: gardenerId }),
    Product.find({ gardener: gardenerId })
      .select('name category price stock status inStock image updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .limit(5),
    Product.find({
      gardener: gardenerId,
      $or: [
        { inStock: false },
        { status: { $ne: 'in_stock' } },
        { stock: { $lte: 5 } },
      ],
    })
      .select('name category price stock status inStock image')
      .sort({ stock: 1, updatedAt: -1 })
      .limit(5),
    Order.countDocuments({ 'items.gardener': gardenerId }),
    Order.aggregate([
      { $match: { 'items.gardener': gardenerId } },
      { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
    ]),
    Order.aggregate([
      {
        $match: {
          'items.gardener': gardenerId,
          paymentStatus: 'paid',
          orderStatus: { $nin: ['cancelled', 'refunded'] },
        },
      },
      { $unwind: '$items' },
      { $match: { 'items.gardener': gardenerId } },
      {
        $group: {
          _id: null,
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        },
      },
    ]),
    Order.find({ 'items.gardener': gardenerId })
      .select('orderNumber orderStatus paymentStatus items createdAt customer')
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    GardeningService.countDocuments({ gardener: gardenerId }),
    ServiceBooking.countDocuments({ gardener: gardenerId, status: 'pending' }),
  ]);

  const recentOrders = recentShopOrdersRaw.map((ord) => {
    const shopItems = (ord.items || []).filter(
      (i) => i.gardener.toString() === gardenerId.toString()
    );
    const customerObj = ord.customer as unknown as { name?: string } | null;
    return {
      _id: ord._id,
      orderNumber: ord.orderNumber,
      orderStatus: ord.orderStatus,
      paymentStatus: ord.paymentStatus,
      customerName: customerObj?.name || 'Customer',
      itemCount: shopItems.reduce((s, i) => s + i.quantity, 0),
      shopSubtotal: shopItems.reduce((s, i) => s + i.price * i.quantity, 0),
      createdAt: ord.createdAt,
    };
  });

  const orderStatusCounts: Record<string, number> = {
    pending: 0,
    confirmed: 0,
    completed: 0,
    delivered: 0,
    cancelled: 0,
  };
  orderStatusAgg.forEach((entry) => {
    if (
      entry._id &&
      Object.prototype.hasOwnProperty.call(orderStatusCounts, entry._id)
    ) {
      orderStatusCounts[entry._id] = entry.count;
    }
  });

  const totalStockUnits = stockAgg[0]?.totalUnits || 0;

  return {
    specialistName: user.name,
    specialty: user.specialty || 'Horticulturist & Plant Specialist',
    shopInfo: user.shopInfo || {},
    stats: {
      totalProducts,
      availableProducts,
      outOfStockProducts: totalProducts - availableProducts,
      totalStockUnits,
      categoriesCount: categoriesUsed.length,
      ordersCount,
      orderStatusCounts,
      totalRevenue: revenueAgg[0]?.revenue || 0,
      completedOrdersCount:
        (orderStatusCounts.completed || 0) + (orderStatusCounts.delivered || 0),
      totalServicesCount,
      pendingBookingsCount,
    },
    recentProducts,
    attentionProducts,
    recentOrders,
  };
};

const getAdminDashboard = async () => {
  const availableFilter = {
    status: 'in_stock',
    stock: { $gt: 0 },
    inStock: true,
  };

  const [
    totalUsers,
    customerCount,
    gardenerCount,
    adminCount,
    totalProducts,
    availableProducts,
    stockAgg,
    recentUsers,
    recentProducts,
    categoryBreakdown,
    totalOrders,
    pendingGardenerApps,
    approvedGardeners,
    rejectedGardeners,
    totalServices,
    totalBookings,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'customer' }),
    User.countDocuments({ role: 'gardener' }),
    User.countDocuments({ role: 'admin' }),
    Product.countDocuments(),
    Product.countDocuments(availableFilter),
    Product.aggregate([
      { $group: { _id: null, totalUnits: { $sum: '$stock' } } },
    ]),
    User.find()
      .select('name email role isActive createdAt')
      .sort({ createdAt: -1 })
      .limit(8),
    Product.find()
      .select('name category price stock status inStock image createdAt')
      .populate('gardener', 'name')
      .sort({ createdAt: -1 })
      .limit(6),
    Product.aggregate([
      {
        $group: {
          _id: '$category',
          totalCount: { $sum: 1 },
          availableCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ['$status', 'in_stock'] },
                    { $gt: ['$stock', 0] },
                    { $eq: ['$inStock', true] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          totalStock: { $sum: '$stock' },
        },
      },
      { $sort: { totalCount: -1 } },
    ]),
    Order.countDocuments(),
    User.countDocuments({ role: 'gardener', gardenerStatus: 'pending' }),
    User.countDocuments({
      role: 'gardener',
      gardenerStatus: { $nin: ['pending', 'rejected'] },
    }),
    User.countDocuments({ role: 'gardener', gardenerStatus: 'rejected' }),
    GardeningService.countDocuments(),
    ServiceBooking.countDocuments(),
  ]);

  return {
    stats: {
      totalUsers,
      customerCount,
      gardenerCount,
      adminCount,
      pendingGardenerApps,
      approvedGardeners,
      rejectedGardeners,
      totalProducts,
      availableProducts,
      unavailableProducts: totalProducts - availableProducts,
      totalStockUnits: stockAgg[0]?.totalUnits || 0,
      totalOrders,
      totalServices,
      totalBookings,
    },
    recentUsers,
    recentProducts,
    categoryBreakdown: categoryBreakdown.map((item) => ({
      category: item._id,
      totalCount: item.totalCount,
      availableCount: item.availableCount,
      totalStock: item.totalStock,
    })),
  };
};

export const DashboardService = {
  getCustomerDashboard,
  getGardenerDashboard,
  getAdminDashboard,
};
