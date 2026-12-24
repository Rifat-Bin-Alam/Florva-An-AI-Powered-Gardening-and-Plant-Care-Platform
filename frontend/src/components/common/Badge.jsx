import React from 'react';
import clsx from 'clsx';

/**
 * Reusable Florva Botanical Status Badge
 * High-contrast colors in both light and dark modes.
 */
export default function Badge({
  children,
  variant = 'default',
  size = 'md',
  icon: Icon,
  className = '',
}) {
  const variants = {
    default: 'bg-sage-100 dark:bg-night-700 text-forest-900 dark:text-sage-200 border-sage-300 dark:border-night-600',
    forest: 'bg-forest-50 dark:bg-forest-950/80 text-forest-800 dark:text-sage-300 border-forest-200 dark:border-forest-800',
    forestSolid: 'bg-forest-700 dark:bg-forest-600 text-white border-forest-800 dark:border-forest-500',
    success: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800/70',
    warning: 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800/70',
    danger: 'bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-300 border-rose-300 dark:border-rose-800/70',
    info: 'bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-300 border-sky-300 dark:border-sky-800/70',
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
    lg: 'text-sm px-3 py-1.5 gap-2',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center font-semibold rounded-full border',
        variants[variant] || variants.default,
        sizes[size],
        className
      )}
    >
      {Icon && <Icon className="w-3 h-3 flex-shrink-0" />}
      {children}
    </span>
  );
}
