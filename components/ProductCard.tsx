'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FaArrowRight } from 'react-icons/fa';
import { FiHeart } from 'react-icons/fi';
import { useWishlistIds } from '@/features/wishlist/wishlistStorage';
import { Product } from '@/lib/models/product';
import { getProductImage, getProductPath, getProductSubtitle } from '@/lib/utils/productDisplay';

interface ProductCardProps {
  id?: string | number;
  title?: string;
  subtitle?: string;
  imageSrc?: string;
  product?: Product;
}

export default function ProductCard({ id, title, subtitle, imageSrc, product }: ProductCardProps) {
  const productId = product?.id ?? id;
  const productTitle = product?.name ?? title ?? 'Dive Pro Product';
  const productSubtitle = product ? getProductSubtitle(product) : subtitle ?? 'Dive Pro gear';
  const productImageSrc = product ? getProductImage(product) : imageSrc ?? '/products/Dumm/iamge1.png';
  const wishlist = useWishlistIds();
  const numericProductId = Number(productId);
  const canToggleWishlist = Number.isFinite(numericProductId) && numericProductId > 0;
  const isSaved = canToggleWishlist && wishlist.has(numericProductId);
  const productHref = product ? getProductPath(product) : `/products/${productId}`;

  const showTypeBadge = Boolean(product?.type && product.type !== 'None');

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-[22px] border border-[#E5ECF6] bg-white shadow-[0_6px_24px_rgba(0,17,58,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C9D8F2] hover:shadow-[0_18px_40px_rgba(0,17,58,0.10)]">
      {/* Heart Icon */}
      <button
        type="button"
        disabled={!canToggleWishlist}
        onClick={() => wishlist.toggle(numericProductId)}
        className={`absolute right-3.5 top-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-sm transition-all hover:scale-105 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 ${
          isSaved ? 'text-[#0037AD]' : 'text-[#0037AD]/80 hover:text-[#0037AD]'
        }`}
        aria-label={isSaved ? `Remove ${productTitle} from wishlist` : `Save ${productTitle} to wishlist`}
        aria-pressed={isSaved}
      >
        <FiHeart size={18} className={isSaved ? 'fill-current' : ''} />
      </button>

      {/* Product Image */}
      <Link
        href={productHref}
        className="relative block aspect-[4/4.2] w-full overflow-hidden bg-[#EAECEF]"
      >
        <Image
          src={productImageSrc}
          alt={productTitle}
          fill
          draggable={false}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
      </Link>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="truncate text-xs font-semibold uppercase tracking-[0.08em] text-[#6B7280]">
            {productSubtitle}
          </p>
          {showTypeBadge && (
            <span className="flex-shrink-0 rounded-full bg-[#EEF3FF] px-2.5 py-0.5 text-[11px] font-bold text-[#0037AD]">
              {product?.type}
            </span>
          )}
        </div>

        <Link href={productHref} className="block">
          <h3 className="line-clamp-2 break-words text-[17px] font-bold leading-snug text-[#00113A] transition-colors group-hover:text-[#0037AD] [overflow-wrap:anywhere]">
            {productTitle}
          </h3>
        </Link>

        {/* Action Button */}
        <div className="mt-auto pt-4">
          <Link
            href={productHref}
            className="inline-flex w-full items-center justify-center rounded-full bg-[#0037AD] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#00267A]"
          >
            View Details <FaArrowRight className="ml-2 text-xs transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
