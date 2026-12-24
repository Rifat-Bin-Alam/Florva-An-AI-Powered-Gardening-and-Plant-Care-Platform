import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingBag, PackageCheck } from 'lucide-react';
import Card from '../common/Card';
import Badge from '../common/Badge';
import Button from '../common/Button';
import ProductImage from './ProductImage';
import StarRating from '../common/StarRating';
import { useCart } from '../../context/CartContext';

/**
 * Shared Botanical Product Card for Homepage and Customer Catalogue.
 * Maintains consistent card height, crisp 100x100 thumbnail framing, and light/dark mode contrast.
 */
export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const isAvailable = Boolean(product?.inStock && product?.stock > 0 && product?.status === 'in_stock');

  return (
    <Card
      padding="p-0"
      className="overflow-hidden flex flex-col justify-between hover:border-forest-400 dark:hover:border-sage-500/60 transition-colors"
    >
      <div>
        {/* Thumbnail Showcase */}
        <div className="bg-offwhite-100 dark:bg-night-900 border-b border-charcoal-200 dark:border-night-700 p-5 flex flex-col items-center justify-center relative">
          <Link
            to={`/products/${product._id}`}
            className="w-[100px] h-[100px] rounded-xl overflow-hidden border border-charcoal-200 dark:border-night-600 shadow-sm bg-white dark:bg-night-800 block"
          >
            <ProductImage
              src={product.image}
              alt={product.name}
              width={100}
              height={100}
              className="w-[100px] h-[100px] object-cover"
            />
          </Link>
          <div className="absolute top-3 left-3">
            <Badge variant="default" size="sm">
              {product.category}
            </Badge>
          </div>
        </div>

        {/* Product Info */}
        <div className="p-4 space-y-2">
          <Link to={`/products/${product._id}`} className="block group">
            <h3
              className="text-base font-bold text-forest-900 dark:text-gray-100 group-hover:text-forest-700 dark:group-hover:text-sage-300 line-clamp-1"
              title={product.name}
            >
              {product.name}
            </h3>
          </Link>

          <p className="text-xs text-charcoal-600 dark:text-charcoal-300 line-clamp-2 leading-relaxed min-h-[2.4rem]">
            {product.description}
          </p>

          {/* Real Reviews Summary — shown ONLY when genuine reviews exist */}
          {product.totalReviews > 0 && (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <StarRating value={product.averageRating} size="sm" showNumeric />
                <span className="text-[11px] text-charcoal-600 dark:text-charcoal-400">
                  ({product.totalReviews})
                </span>
              </div>
              <Link
                to={`/products/${product._id}#customer-reviews`}
                className="text-[11px] font-semibold text-forest-700 dark:text-sage-300 hover:underline"
              >
                Read Reviews
              </Link>
            </div>
          )}

          <div className="pt-2 flex items-center justify-between">
            <span className="text-lg font-extrabold text-forest-800 dark:text-sage-300">
              ৳{Number(product.price).toLocaleString()}
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-400">
              <PackageCheck className="w-3.5 h-3.5" />
              {isAvailable ? `${product.stock} in stock` : 'Out of stock'}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="px-4 pb-4 pt-3 border-t border-charcoal-200/70 dark:border-night-700 grid grid-cols-2 gap-2">
        <Link to={`/products/${product._id}`} className="block">
          <Button variant="outline" size="sm" icon={ArrowRight} className="w-full">
            Details
          </Button>
        </Link>
        <Button
          variant="primary"
          size="sm"
          icon={ShoppingBag}
          onClick={() => addToCart(product, 1)}
          disabled={!isAvailable}
          className="w-full"
        >
          Add to Cart
        </Button>
      </div>
    </Card>
  );
}
