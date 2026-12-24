import React from 'react';
import { Star } from 'lucide-react';

/**
 * Reusable Star Rating component supporting both read-only display and interactive 1-5 selection.
 */
export default function StarRating({
  value = 0,
  onChange = null,
  size = 'sm',
  showNumeric = false,
  className = ''
}) {
  const interactive = typeof onChange === 'function';
  const sizeClass =
    size === 'lg' ? 'w-6 h-6' : size === 'md' ? 'w-5 h-5' : 'w-4 h-4';

  const rounded = Math.round(Number(value) * 2) / 2;

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <div className="inline-flex items-center gap-0.5" role={interactive ? 'radiogroup' : undefined}>
        {[1, 2, 3, 4, 5].map((star) => {
          const isFilled = interactive ? star <= Number(value) : star <= Math.round(rounded);
          if (interactive) {
            return (
              <button
                key={star}
                type="button"
                onClick={() => onChange(star)}
                aria-label={`Rate ${star} out of 5 stars`}
                aria-checked={Number(value) === star}
                role="radio"
                className="p-0.5 rounded transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-forest/40 cursor-pointer"
              >
                <Star
                  className={`${sizeClass} ${
                    isFilled
                      ? 'fill-amber-400 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                      : 'text-charcoal-300 dark:text-night-600'
                  }`}
                />
              </button>
            );
          }

          return (
            <Star
              key={star}
              className={`${sizeClass} ${
                isFilled
                  ? 'fill-amber-400 text-amber-500 dark:fill-amber-400 dark:text-amber-400'
                  : 'text-charcoal-300 dark:text-night-600'
              }`}
            />
          );
        })}
      </div>
      {showNumeric && (
        <span className="text-xs font-semibold text-charcoal-700 dark:text-charcoal-300 ml-1">
          {Number(value).toFixed(1)}
        </span>
      )}
    </div>
  );
}
