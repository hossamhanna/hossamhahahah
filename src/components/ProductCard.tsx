import { Heart, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency } from '../lib/api.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { Lang, Product } from '../types.ts';

interface ProductCardProps {
  product: Product;
  currency: string;
  lang: Lang;
  onSelect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({ product, currency, lang, onSelect, onQuickAdd }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const t = UI_COPY[lang];
  const coverImage = product.images[0] || '';
  const hasDiscount =
    product.discount_price !== null && product.discount_price > 0 && product.discount_price < product.price;
  const activePrice = hasDiscount ? product.discount_price! : product.price;
  const outOfStock = product.stock_qty <= 0;

  return (
    <article className="group flex flex-col bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE8DC] dark:bg-[#111111]">
        <button
          type="button"
          onClick={() => onSelect(product)}
          className="h-full w-full text-start focus-visible:outline-2 focus-visible:outline-[#C6A15B]"
        >
          {coverImage && !imgFailed ? (
            <img
              src={coverImage}
              alt={lang === 'ar' ? product.name_ar : product.name_en || product.name_ar}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EFE8DC] to-[#E2D7C5] dark:from-[#1E1C1A] dark:to-[#111111] p-6 text-center">
              <span className="font-display text-2xl text-[#3B2B20] dark:text-[#C6A15B]">وَقَــــار</span>
              <span className="mt-1 text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70">{product.category_name_ar}</span>
            </div>
          )}
        </button>

        {/* Subtle single editorial corner label (max 1 tag) */}
        {(hasDiscount || Boolean(product.is_featured)) && (
          <span className="pointer-events-none absolute top-3 start-3 bg-[#9E2A2B] text-white text-[11px] font-semibold px-2.5 py-1 rounded-md shadow-xs">
            {hasDiscount ? t.specialOffer : 'إصدار وَقَــــار'}
          </span>
        )}

        <button
          type="button"
          onClick={() => setWishlisted((w) => !w)}
          aria-label="حفظ في المفضلة"
          className={`absolute top-3 end-3 h-8 w-8 rounded-full border flex items-center justify-center transition-colors ${
            wishlisted
              ? 'bg-[#9E2A2B] border-[#9E2A2B] text-white'
              : 'bg-white/90 dark:bg-[#111111]/80 border-[#E2D7C5] dark:border-white/15 text-[#3B2B20] dark:text-[#FAF7F2] hover:border-[#C6A15B]'
          }`}
        >
          <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">
            <span>{lang === 'ar' ? product.category_name_ar : product.category_name_en || product.category_name_ar}</span>
            <span aria-hidden="true">·</span>
            <span className={outOfStock ? 'text-red-700 dark:text-red-400 font-medium' : 'text-[#3B2B20] dark:text-[#C6A15B]'}>
              {outOfStock ? t.outOfStock : t.inStock}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="mt-1.5 text-start block w-full"
          >
            <h3 className="font-display text-lg font-bold text-[#111111] dark:text-[#FAF7F2] leading-snug line-clamp-2 group-hover:text-[#A6823F] dark:group-hover:text-[#C6A15B] transition-colors">
              {lang === 'ar' ? product.name_ar : product.name_en || product.name_ar}
            </h3>
          </button>
        </div>

        <div className="pt-2.5 border-t border-[#EFE8DC] dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-bold text-[#111111] dark:text-[#FAF7F2]">
              {formatCurrency(activePrice, currency)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/50 line-through">
                {formatCurrency(product.price, currency)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#C6A15B] text-[#111111] hover:bg-[#A6823F] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{t.addToBag}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
