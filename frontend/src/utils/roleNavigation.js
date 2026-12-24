import {
  LayoutGrid,
  Store,
  Package,
  ShoppingCart,
  ShoppingBag,
  User,
  Users,
  Layers,
  BarChart3,
  MessageSquare,
  Wrench,
  Calendar,
  Sprout,
  Droplets,
  FileText,
} from 'lucide-react';

export function getCustomerSidebarLinks({
  pathname = '',
  search = '',
  cartCount = 0,
  ordersCount,
  plantsCount,
} = {}) {
  const params = new URLSearchParams(search || '');
  const isScheduleView = pathname === '/my-plants' && params.get('view') === 'schedule';

  return [
    { label: 'Dashboard', icon: LayoutGrid, to: '/customer', active: pathname === '/customer' },
    { label: 'Browse Products', icon: Store, to: '/products', active: pathname.startsWith('/products') },
    { label: 'Gardening Services', icon: Wrench, to: '/services', active: pathname.startsWith('/services') },
    {
      label: 'My Orders',
      icon: Package,
      to: '/orders',
      active: pathname === '/orders',
      ...(ordersCount !== undefined ? { count: ordersCount } : {}),
    },
    { label: 'Service Bookings', icon: Calendar, to: '/bookings', active: pathname === '/bookings' || pathname.startsWith('/bookings/') },
    { label: 'Invoices', icon: FileText, to: '/invoices', active: pathname === '/invoices' || pathname.startsWith('/invoices/') },
    {
      label: 'My Plants',
      icon: Sprout,
      to: '/my-plants',
      active: pathname.startsWith('/my-plants') && !isScheduleView,
      ...(plantsCount !== undefined ? { count: plantsCount } : {}),
    },
    {
      label: 'Plant Care Schedule',
      icon: Droplets,
      to: '/my-plants?view=schedule',
      active: isScheduleView,
    },
    {
      label: 'Shopping Cart',
      icon: ShoppingCart,
      to: '/cart',
      active: pathname === '/cart' || pathname === '/checkout',
      ...(cartCount > 0 ? { count: cartCount } : {}),
    },
    { label: 'Profile / Settings', icon: User, to: '/profile', active: pathname === '/profile' },
  ];
}

export function getGardenerSidebarLinks({
  pathname = '',
  activeTab = '',
  onSelectTab = null,
  stats = {},
} = {}) {
  const isGardenerHome = pathname === '/gardener';
  const makeTabItem = (label, icon, tabKey, count) => ({
    label,
    icon,
    active: isGardenerHome && activeTab === tabKey,
    ...(count !== undefined ? { count } : {}),
    ...(isGardenerHome && onSelectTab
      ? { onClick: () => onSelectTab(tabKey) }
      : { to: tabKey === 'overview' ? '/gardener' : `/gardener?tab=${tabKey}` }),
  });

  return [
    makeTabItem('Dashboard', LayoutGrid, 'overview'),
    makeTabItem('My Products', Package, 'inventory', stats.totalProducts),
    makeTabItem('Shop Orders', ShoppingBag, 'orders', stats.ordersCount),
    makeTabItem('Gardening Services', Wrench, 'services'),
    makeTabItem('Service Bookings', Calendar, 'bookings'),
    makeTabItem('Invoices', FileText, 'invoices'),
    makeTabItem('Sales Analytics', BarChart3, 'analytics'),
    makeTabItem('Reviews', MessageSquare, 'reviews'),
    { label: 'Profile / Settings', icon: User, to: '/profile', active: pathname === '/profile' },
  ];
}

export function getAdminSidebarLinks({
  pathname = '',
  activeTab = '',
  onSelectTab = null,
  stats = {},
} = {}) {
  const isAdminHome = pathname === '/admin';
  const makeTabItem = (label, icon, tabKey, count) => ({
    label,
    icon,
    active: isAdminHome && activeTab === tabKey,
    ...(count !== undefined ? { count } : {}),
    ...(isAdminHome && onSelectTab
      ? { onClick: () => onSelectTab(tabKey) }
      : { to: tabKey === 'overview' ? '/admin' : `/admin?tab=${tabKey}` }),
  });

  return [
    makeTabItem('Dashboard', LayoutGrid, 'overview'),
    makeTabItem('User Management', Users, 'users', stats.totalUsers),
    makeTabItem('Gardener Applications', User, 'applications', stats.pendingGardenerApps),
    makeTabItem('Product Management', Package, 'catalog', stats.totalProducts),
    makeTabItem('Categories', Layers, 'categories'),
    makeTabItem('Order Monitoring', ShoppingBag, 'orders', stats.totalOrders),
    makeTabItem('Service Bookings', Calendar, 'bookings'),
    makeTabItem('Invoices', FileText, 'invoices'),
    makeTabItem('Reviews & Moderation', MessageSquare, 'reviews'),
    makeTabItem('Platform Analytics', BarChart3, 'analytics'),
    { label: 'Profile / Settings', icon: User, to: '/profile', active: pathname === '/profile' },
  ];
}
