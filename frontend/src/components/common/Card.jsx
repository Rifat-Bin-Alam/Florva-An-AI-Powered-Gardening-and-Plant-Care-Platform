import React from 'react';
import clsx from 'clsx';

/**
 * Reusable Florva Botanical Card Surface
 * Supports explicit theme variants so surface backgrounds never conflict in CSS cascade.
 */
export default function Card({
  children,
  variant = 'default',
  className = '',
  hoverable = false,
  padding = 'p-6',
  onClick,
  ...props
}) {
  const variants = {
    default: 'bg-white dark:bg-night-800 text-charcoal-800 dark:text-gray-100 border border-charcoal-200 dark:border-night-600 shadow-botanical dark:shadow-botanical-dark',
    muted: 'bg-offwhite-100 dark:bg-night-900 text-charcoal-800 dark:text-gray-100 border border-charcoal-200 dark:border-night-700',
    forest: 'bg-forest-800 dark:bg-night-800 text-white dark:text-gray-100 border border-forest-700 dark:border-night-600 shadow-botanical-lg'
  };

  return (
    <div
      onClick={onClick}
      className={clsx(
        'rounded-xl transition-all duration-200',
        variants[variant] || variants.default,
        padding,
        hoverable && 'hover:shadow-botanical-lg dark:hover:shadow-none hover:border-forest-300 dark:hover:border-sage-500/50 hover:-translate-y-0.5 cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
