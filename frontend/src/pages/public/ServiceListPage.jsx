import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Wrench,
  Search,
  Clock,
  ArrowRight,
  RotateCcw,
  AlertTriangle,
  UserCheck
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import ProductImage from '../../components/cards/ProductImage';
import { useAuth } from '../../context/AuthContext';
import { gardeningServiceApi } from '../../services/gardeningServiceApi';

export default function ServiceCatalogPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');

  const fetchServices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (searchInput.trim()) params.search = searchInput.trim();
      if (selectedCategory && selectedCategory !== 'All') params.category = selectedCategory;
      if (sortBy) params.sort = sortBy;

      const { ok, data } = await gardeningServiceApi.getCatalog(params);
      if (!ok) throw new Error(data?.error || 'Failed to load gardening services');

      setServices(data.services || []);
      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchInput, selectedCategory, sortBy]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat === 'All') next.delete('category');
    else next.set('category', cat);
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchInput('');
    setSelectedCategory('All');
    setSortBy('newest');
    setSearchParams({});
  };

  return (
    <div
      className={
        isAuthenticated
          ? 'space-y-6'
          : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-charcoal-200 dark:border-night-700 pb-5">
        <div className="space-y-1">
          <Badge variant="forest" size="sm" icon={Wrench}>
            Horticultural Services
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100">
            Gardening & Plant Care Services
          </h1>
          <p className="text-sm text-charcoal-600 dark:text-charcoal-300">
            Book verified Florva gardeners for consultations, repotting, maintenance, and garden care.
          </p>
        </div>
        <span className="text-xs font-semibold text-charcoal-600 dark:text-charcoal-400">
          {services.length} available {services.length === 1 ? 'service' : 'services'}
        </span>
      </div>

      {/* Search & Filters */}
      <Card padding="p-4" className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-charcoal-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search services by name, category, or description..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-xs text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest/40"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
            >
              <option value="All">All Categories</option>
              {categories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 px-3 py-2 text-xs text-charcoal-900 dark:text-gray-100"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>
      </Card>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchServices}>
            Retry
          </Button>
        </div>
      )}

      {loading && services.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} padding="p-5" className="h-72 animate-pulse bg-offwhite-100 dark:bg-night-800" />
          ))}
        </div>
      ) : services.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-3">
          <Wrench className="w-10 h-10 text-forest-700 dark:text-sage-400 mx-auto" />
          <h2 className="text-lg font-bold text-forest-900 dark:text-gray-100">
            No Available Gardening Services Found
          </h2>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
            No services match your current search or filters, or none are currently available for booking.
          </p>
          {(searchInput || selectedCategory !== 'All') && (
            <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
              Reset Filters
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {services.map((svc) => (
            <Card key={svc._id} padding="p-0" className="overflow-hidden flex flex-col justify-between">
              <div>
                <Link
                  to={`/services/${svc._id}`}
                  className="block h-48 bg-offwhite-100 dark:bg-night-900 border-b border-charcoal-200 dark:border-night-700 relative overflow-hidden"
                >
                  <ProductImage
                    src={svc.image}
                    alt={svc.name}
                    className="w-full h-full object-cover"
                    wrapperClassName="w-full h-full"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge variant="default" size="sm">
                      {svc.category}
                    </Badge>
                  </div>
                </Link>

                <div className="p-5 space-y-2.5">
                  <Link to={`/services/${svc._id}`}>
                    <h2 className="text-base font-bold text-forest-900 dark:text-gray-100 hover:underline line-clamp-1">
                      {svc.name}
                    </h2>
                  </Link>
                  <p className="text-xs text-charcoal-600 dark:text-charcoal-300 line-clamp-2 min-h-[2.4rem]">
                    {svc.description}
                  </p>

                  {svc.gardener && (
                    <div className="flex items-center gap-1.5 text-[11px] text-charcoal-700 dark:text-charcoal-300">
                      <UserCheck className="w-3.5 h-3.5 text-forest-700 dark:text-sage-400 shrink-0" />
                      <span className="truncate">
                        {svc.gardener.shopInfo?.shopName
                          ? `${svc.gardener.shopInfo.shopName}${svc.gardener.shopInfo.city ? ` (${svc.gardener.shopInfo.city})` : ''}`
                          : svc.gardener.name}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-between">
                    <span className="text-lg font-extrabold text-forest-800 dark:text-sage-300">
                      ৳{Number(svc.price).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-charcoal-600 dark:text-charcoal-400">
                      <Clock className="w-3.5 h-3.5" />
                      {svc.estimatedDuration}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-charcoal-200 dark:border-night-700">
                <Link to={`/services/${svc._id}`} className="block">
                  <Button variant="primary" size="sm" icon={ArrowRight} className="w-full">
                    View Details & Book
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
