import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Sprout,
  ShieldCheck,
  ArrowRight,
  Leaf,
  ShoppingBag,
  Wrench,
  Truck,
  HeartHandshake,
  AlertTriangle,
  Layers,
  LayoutDashboard,
} from 'lucide-react';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import ProductCard from '../../components/cards/ProductCard';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import { gardeningServiceApi } from '../../services/gardeningServiceApi';

export default function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [prodResult, svcResult] = await Promise.all([
        productService.getCatalog(),
        gardeningServiceApi.getCatalog(),
      ]);

      if (!prodResult.ok) {
        throw new Error(prodResult.data?.error || 'Failed to load botanical catalogue');
      }
      setProducts(prodResult.data.products || []);
      setCategories(prodResult.data.categories || []);

      if (svcResult.ok) {
        setServices(svcResult.data.services || []);
      }
    } catch (err) {
      setError(err.message || 'Unable to load products right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const dashboardPath =
    user?.role === 'admin' ? '/admin' : user?.role === 'gardener' ? '/gardener' : '/customer';

  const featuredProducts = products.slice(0, 4);
  const recommendedProducts = products.length > 4 ? products.slice(4, 8) : products.slice(0, 4);

  return (
    <div className="space-y-16 sm:space-y-20 pb-12">
      {/* 1. Hero Section */}
      <section className="bg-white dark:bg-night-900 border-b border-charcoal-200 dark:border-night-700 py-12 sm:py-16 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <Badge variant="forest" size="md" icon={Sprout}>
                Florva Botanical Storefront
              </Badge>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-forest-900 dark:text-gray-100 leading-tight">
                Fresh Indoor Plants & Botanical Care for{' '}
                <span className="text-forest-700 dark:text-sage-400">Healthy Living Spaces</span>
              </h1>

              <p className="text-sm sm:text-base text-charcoal-700 dark:text-charcoal-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                Explore verified greenery, planters, and gardening essentials cultivated by Florva horticulturists—backed by live nursery stock updates and simple online ordering.
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
                <Link to="/products">
                  <Button variant="primary" size="lg" icon={ShoppingBag}>Shop Plants</Button>
                </Link>
                <Link to="/services">
                  <Button variant="outline" size="lg" icon={Wrench}>Explore Services</Button>
                </Link>
                {isAuthenticated && user ? (
                  <Link to={dashboardPath}>
                    <Button variant="ghost" size="lg" icon={LayoutDashboard}>My Dashboard</Button>
                  </Link>
                ) : (
                  <Link to="/gardener/register">
                    <Button variant="ghost" size="lg" icon={ArrowRight}>Apply as Gardener</Button>
                  </Link>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-5 text-xs font-semibold text-charcoal-700 dark:text-charcoal-300">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                  Live MongoDB Stock
                </span>
                <span className="flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                  Gardener-Verified Specimens
                </span>
                <span className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-forest-700 dark:text-sage-400" />
                  Protected Delivery
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card padding="p-0" className="overflow-hidden rounded-2xl">
                <div className="h-64 sm:h-80 w-full bg-forest-900 relative overflow-hidden">
                  <img
                    src="https://images.unsplash.com/photo-1614594975525-e45190c55d0b?auto=format&fit=crop&w=900&q=80"
                    alt="Lush indoor botanical plant collection"
                    className="w-full h-full object-cover object-center"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge variant="forestSolid" size="sm">Botanical Collection</Badge>
                  </div>
                </div>
                <div className="p-5 flex items-center justify-between gap-4 bg-white dark:bg-night-800">
                  <div>
                    <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
                      {loading ? 'Loading Nursery...' : `${products.length} Specimens Ready to Ship`}
                    </h2>
                    <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                      Across {categories.length || 1} active plant categories
                    </p>
                  </div>
                  <Link to="/products">
                    <Button variant="primary" size="sm" icon={ArrowRight}>Browse</Button>
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
              In-Stock Highlights
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
              Featured Products
            </h2>
          </div>
          <Link to="/products">
            <Button variant="outline" size="sm" icon={ArrowRight}>View All Plants</Button>
          </Link>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={fetchCatalog}>Retry</Button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <Card key={n} padding="p-5" className="animate-pulse space-y-4">
                <div className="h-32 bg-charcoal-100 dark:bg-night-700 rounded-lg" />
                <div className="h-4 w-3/4 bg-charcoal-200 dark:bg-night-700 rounded" />
                <div className="h-3 w-1/2 bg-charcoal-100 dark:bg-night-700 rounded" />
                <div className="h-8 bg-charcoal-100 dark:bg-night-700 rounded-lg" />
              </Card>
            ))}
          </div>
        ) : featuredProducts.length === 0 ? (
          <Card padding="p-10" className="text-center space-y-3">
            <Sprout className="w-9 h-9 text-forest-700 dark:text-sage-400 mx-auto" />
            <h3 className="text-base font-bold text-forest-900 dark:text-gray-100">
              No In-Stock Products Available Right Now
            </h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
              Our gardeners are replenishing the nursery stock. Please check back shortly.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Shop by Category */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
              Curated Collections
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
              Shop by Category
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.name}
                to={`/products?category=${encodeURIComponent(cat.name)}`}
                className="block group"
              >
                <Card hoverable padding="p-5" className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-forest-50 dark:bg-forest-950/70 text-forest-700 dark:text-sage-300 flex items-center justify-center shrink-0 border border-forest-200 dark:border-forest-800">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100 group-hover:text-forest-700 dark:group-hover:text-sage-300 truncate">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-charcoal-600 dark:text-charcoal-300">
                        {cat.count} available item{cat.count === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-charcoal-500 dark:text-charcoal-400 group-hover:text-forest-700 dark:group-hover:text-sage-300 shrink-0" />
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 4. Recommended Plants */}
      {!loading && recommendedProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
                Nursery Picks
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
                Recommended Plants
              </h2>
            </div>
            <Link to="/products" className="text-xs font-semibold text-forest-700 dark:text-sage-300 hover:underline">
              Explore full catalogue →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recommendedProducts.map((product) => (
              <ProductCard key={`rec-${product._id}`} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 5. Gardening Services */}
      {!loading && services.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
                Expert Care
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
                Gardening & Plant-Care Services
              </h2>
            </div>
            <Link to="/services" className="text-xs font-semibold text-forest-700 dark:text-sage-300 hover:underline">
              Browse all services →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {services.slice(0, 3).map((svc) => (
              <Card key={svc._id} padding="p-0" className="overflow-hidden flex flex-col justify-between">
                <div>
                  <Link
                    to={`/services/${svc._id}`}
                    className="block h-40 bg-offwhite-100 dark:bg-night-900 border-b border-charcoal-200 dark:border-night-700 overflow-hidden"
                  >
                    <ProductImage src={svc.image} alt={svc.name} className="w-full h-full object-cover" wrapperClassName="w-full h-full" />
                  </Link>
                  <div className="p-4 space-y-1.5">
                    <Badge variant="default" size="sm">{svc.category}</Badge>
                    <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100 line-clamp-1">{svc.name}</h3>
                    <p className="text-xs text-charcoal-600 dark:text-charcoal-300 line-clamp-2">{svc.description}</p>
                  </div>
                </div>
                <div className="px-4 py-3 border-t border-charcoal-200 dark:border-night-700 flex items-center justify-between text-xs">
                  <span className="font-extrabold text-forest-800 dark:text-sage-300">
                    ৳{Number(svc.price).toLocaleString()}
                  </span>
                  <Link to={`/services/${svc._id}`} className="font-semibold text-forest-700 dark:text-sage-300 hover:underline">
                    View & Book →
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* 6. Account Entry Call-to-Action */}
      {!isAuthenticated && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card padding="p-6" className="space-y-3 bg-forest-50/70 dark:bg-night-800 border-forest-200 dark:border-night-700">
              <h3 className="text-lg font-bold text-forest-900 dark:text-gray-100">
                Shop Plants & Track Your Garden
              </h3>
              <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed">
                Create a free Customer account to order plants, track deliveries, book gardening services, and manage personal plant care schedules.
              </p>
              <Link to="/register" className="inline-block">
                <Button variant="primary" size="sm" icon={ArrowRight}>Create Customer Account</Button>
              </Link>
            </Card>

            <Card padding="p-6" className="space-y-3 bg-white dark:bg-night-800 border-charcoal-200 dark:border-night-700">
              <h3 className="text-lg font-bold text-forest-900 dark:text-gray-100">
                Sell Plants & Offer Services on Florva
              </h3>
              <p className="text-xs text-charcoal-700 dark:text-charcoal-300 leading-relaxed">
                Are you a nursery owner or certified horticulturist? Submit your shop profile and verification PDF for administrator approval.
              </p>
              <Link to="/gardener/register" className="inline-block">
                <Button variant="outline" size="sm" icon={Wrench}>Apply as Verified Gardener</Button>
              </Link>
            </Card>
          </div>
        </section>
      )}

      {/* 7. Why Choose Florva */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-forest-700 dark:text-sage-400">
            Botanical Reliability
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
            Why Choose Florva
          </h2>
          <p className="text-sm text-charcoal-600 dark:text-charcoal-300">
            Built with transparent stock tracking and direct horticulturist care for every order.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Card padding="p-5" className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-forest-50 dark:bg-forest-950/70 text-forest-700 dark:text-sage-300 flex items-center justify-center border border-forest-200 dark:border-forest-800">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">Verified Gardening Products</h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-300 leading-relaxed">
              Every listing reflects real-time nursery availability verified directly by platform gardeners.
            </p>
          </Card>

          <Card padding="p-5" className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-800">
              <Wrench className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">Professional Gardening Assistance</h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-300 leading-relaxed">
              Specimens are prepared by registered horticulture specialists with clear care descriptions.
            </p>
          </Card>

          <Card padding="p-5" className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-forest-50 dark:bg-forest-950/70 text-forest-700 dark:text-sage-300 flex items-center justify-center border border-forest-200 dark:border-forest-800">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">Convenient Ordering</h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-300 leading-relaxed">
              Simple cart management, instant stock verification at checkout, and easy order cancellation.
            </p>
          </Card>

          <Card padding="p-5" className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-forest-900 dark:text-gray-100">Plant Care Support</h3>
            <p className="text-xs text-charcoal-600 dark:text-charcoal-300 leading-relaxed">
              Detailed guidance on indoor light, watering needs, and specimen origins on every product page.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
