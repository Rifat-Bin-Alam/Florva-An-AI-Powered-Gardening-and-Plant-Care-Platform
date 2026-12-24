import React, { useState, useEffect } from 'react';
import { Sprout } from 'lucide-react';
import clsx from 'clsx';

/**
 * Resolve product image paths consistently across Vite proxy and direct backend hosts.
 */
export function resolveProductImageUrl(imagePath) {
  if (!imagePath) return '';
  if (
    imagePath.startsWith('http://') ||
    imagePath.startsWith('https://') ||
    imagePath.startsWith('data:') ||
    imagePath.startsWith('blob:')
  ) {
    return imagePath;
  }
  return imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
}

/**
 * Shared product thumbnail/image component with graceful backend host retry and botanical fallback.
 */
export default function ProductImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  wrapperClassName = '',
  width,
  height
}) {
  const [imgSrc, setImgSrc] = useState(() => resolveProductImageUrl(src));
  const [triedBackend, setTriedBackend] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setImgSrc(resolveProductImageUrl(src));
    setTriedBackend(false);
    setFailed(false);
  }, [src]);

  const handleError = () => {
    if (
      !triedBackend &&
      src &&
      !src.startsWith('http') &&
      !src.startsWith('blob:') &&
      !src.startsWith('data:')
    ) {
      const host = window.location.hostname || 'localhost';
      setTriedBackend(true);
      setImgSrc(`http://${host}:5000${src.startsWith('/') ? '' : '/'}${src}`);
      return;
    }
    setFailed(true);
  };

  if (!imgSrc || failed) {
    return (
      <div
        className={clsx(
          'flex items-center justify-center bg-forest-50 dark:bg-night-900 text-forest/60 dark:text-sage-400/60',
          wrapperClassName || className
        )}
        aria-label={alt || 'Botanical specimen'}
      >
        <Sprout className="w-7 h-7" />
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      width={width}
      height={height}
      onError={handleError}
      className={className}
    />
  );
}
