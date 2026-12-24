import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, RotateCcw, Sprout, AlertTriangle, Store } from 'lucide-react';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import ProductCard from '../../components/cards/ProductCard';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';

export default function ProductCatalogPage() {
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (category !== 'All') params.category = category;
      if (sort) params.sort = sort;

      const { ok, data } = await productService.getCatalog(params);
      if (!ok) throw new Error(data?.error || 'Failed to load product catalogue');

      setProducts(data.products || []);
      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, category, sort]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const handleCategorySelect = (nextCategory) => {
    setCategory(nextCategory);
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategory === 'All') {
      nextParams.delete('category');
    } else {
      nextParams.set('category', nextCategory);
    }
    setSearchParams(nextParams, { replace: true });
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setSort('newest');
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(search.trim() || category !== 'All' || sort !== 'newest');
  const dashboardPath = user?.role === 'admin' ? '/admin' : user?.role === 'gardener' ? '/gardener' : '/customer';

  return (
    <div
      className={
        isAuthenticated
          ? 'space-y-6'
          : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6'
      }
    >
      {/* Header & Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-charcoal-200 dark:border-night-700 pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-charcoal-600 dark:text-charcoal-400">
            <Link to="/" className="hover:text-forest-700 dark:hover:text-sage-300">Home</Link>
            {isAuthenticated && (
              <>
                <span>/</span>
                <Link to={dashboardPath} className="hover:text-forest-700 dark:hover:text-sage-300">Dashboard</Link>
              </>
            )}
            <span>/</span>
            <span className="font-semibold text-forest-900 dark:text-sage-300">Catalogue</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Store className="w-6 h-6 text-forest-700 dark:text-sage-400" />
            <h1 className="text-2xl sm:text-3xl font-bold text-forest-900 dark:text-gray-100 tracking-tight">
              Botanical Plant Catalogue
            </h1>
          </div>

          <p className="text-sm text-charcoal-600 dark:text-charcoal-300 max-w-2xl">
            Browse verified in-stock plants and gardening supplies prepared by Florva horticulturists.
          </p>
        </div>

        <div className="text-xs font-semibold text-charcoal-700 dark:text-charcoal-300 shrink-0">
          {loading ? 'Updating catalogue...' : `${products.length} available specimen${products.length === 1 ? '' : 's'}`}
        </div>
      </div>

      {/* Search, Category & Sort Controls */}
      <Card padding="p-4" className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-charcoal-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plants by name, category, or description..."
              aria-label="Search products"
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-charcoal-900 dark:text-gray-100 placeholder-charcoal-500 focus:outline-none focus:ring-2 focus:ring-forest-600"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={category}
              onChange={(e) => handleCategorySelect(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name} ({cat.count})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort products"
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-charcoal-300 dark:border-night-600 bg-white dark:bg-night-900 text-charcoal-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-forest-600"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>

          <div className="md:col-span-1 flex justify-end">
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" icon={RotateCcw} onClick={resetFilters} title="Reset filters">
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Category Filter Pills */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-charcoal-200 dark:border-night-700 no-scrollbar">
            <button
              type="button"
              onClick={() => handleCategorySelect('All')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                category === 'All'
                  ? 'bg-forest text-white dark:bg-forest-600'
                  : 'bg-offwhite-100 dark:bg-night-900 text-charcoal-800 dark:text-gray-200 border border-charcoal-300 dark:border-night-700 hover:border-forest'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => handleCategorySelect(cat.name)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  category === cat.name
                    ? 'bg-forest text-white dark:bg-forest-600'
                    : 'bg-offwhite-100 dark:bg-night-900 text-charcoal-800 dark:text-gray-200 border border-charcoal-300 dark:border-night-700 hover:border-forest'
                }`}
              >
                {cat.name} ({cat.count})
              </button>
            ))}
          </div>
        )}
      </Card>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchCatalog}>Retry</Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <Card key={n} padding="p-5" className="animate-pulse space-y-4">
              <div className="h-32 bg-charcoal-100 dark:bg-night-700 rounded-lg" />
              <div className="h-4 w-3/4 bg-charcoal-200 dark:bg-night-700 rounded" />
              <div className="h-3 w-1/2 bg-charcoal-100 dark:bg-night-700 rounded" />
              <div className="h-8 bg-charcoal-100 dark:bg-night-700 rounded-lg" />
            </Card>
          ))}
        </div>
      ) : products.length === 0 ? (
        <Card padding="p-10" className="text-center space-y-3 border-dashed border-2 border-charcoal-300 dark:border-night-700">
          <Sprout className="w-10 h-10 text-forest-700 dark:text-sage-400 mx-auto" />
          <h2 className="text-base font-bold text-forest-900 dark:text-gray-100">
            No Available Products Found
          </h2>
          <p className="text-xs text-charcoal-600 dark:text-charcoal-300 max-w-md mx-auto">
            {hasActiveFilters
              ? 'No in-stock products matched your current search or category filters.'
              : 'There are currently no in-stock products available in the catalogue.'}
          </p>
          {hasActiveFilters && (
            <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
              Clear Filters
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
