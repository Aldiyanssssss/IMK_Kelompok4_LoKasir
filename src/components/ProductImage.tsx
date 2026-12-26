import { useEffect, useState } from 'react';
import { Coffee, Cookie, Package, Sparkles, Utensils } from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { resolveProductImage } from '../data/seed';

interface ProductImageProps {
  src?: string;
  imageUrl?: string;
  imagePath?: string;
  product?: Pick<Product, 'image' | 'imageUrl' | 'imagePath'>;
  alt: string;
  category: ProductCategory;
  className?: string;
  grayscale?: boolean;
}

export function ProductImage({
  src,
  imageUrl,
  imagePath,
  product,
  alt,
  category,
  className = 'w-full h-full object-cover',
  grayscale = false,
}: ProductImageProps) {
  const resolvedSrc = resolveProductImage({
    image: product?.image ?? src,
    imageUrl: product?.imageUrl ?? imageUrl,
    imagePath: product?.imagePath ?? imagePath,
  });

  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (resolvedSrc && !hasError) {
    return (
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`${className} object-cover ${grayscale ? 'grayscale' : ''}`}
      />
    );
  }

  const iconProps = {
    className: 'w-7 h-7 text-primary',
    strokeWidth: 1.75,
  };

  const renderCategoryVisual = () => {
    switch (category) {
      case 'Minuman':
        return <Coffee {...iconProps} />;
      case 'Paket':
        return <Package {...iconProps} />;
      case 'Snack':
        return <Cookie {...iconProps} />;
      case 'Lainnya':
        return <Sparkles {...iconProps} />;
      default:
        return <Utensils {...iconProps} />;
    }
  };

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low via-surface-container to-primary-fixed/40 text-center p-2 ${
        grayscale ? 'grayscale opacity-75' : ''
      }`}
      aria-label={alt}
    >
      <div className="w-11 h-11 rounded-xl bg-surface-container-lowest/90 border border-outline-variant/60 flex items-center justify-center shadow-xs">
        {renderCategoryVisual()}
      </div>
    </div>
  );
}
