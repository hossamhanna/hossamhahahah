import { Eye, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { formatCurrency } from '../lib/api.ts';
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
  const coverImage = product.images[0] || '';
  const hasDiscount =
    product.discount_price !== null && product.discount_price > 0 && product.discount_price < product.price;
  const activePrice = hasDiscount ? product.discount_price! : product.price;
  const outOfStock = product.stock_qty <= 0;

  return (
    <article className="group flex flex-col bg-white border border-[#E2D7C5] rounded-xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE8DC] text-start focus-visible:outline-2 focus-visible:outline-[#C6A15B]"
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
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EFE8DC] to-[#E2D7C5] p-6 text-center">
            <span className="font-display text-2xl text-[#3B2B20]">وَقَــــار</span>
            <span className="mt-1 text-xs text-[#6B5B4E]">{product.category_name_ar}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end justify-end p-3">
          <span className="inline-flex items-center gap-1.5 bg-[#111111]/85 text-[#FAF7F2] text-xs px-2.5 py-1 rounded-md">
            <Eye className="h-3.5 w-3.5 text-[#C6A15B]" />
            {lang === 'ar' ? 'معاينة' : 'View'}
          </span>
        </div>
      </button>

      <div className="flex flex-1 flex-col justify-between p-4 gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#6B5B4E]">
            <span>{lang === 'ar' ? product.category_name_ar : product.category_name_en || product.category_name_ar}</span>
            <span aria-hidden="true">·</span>
            <span className={outOfStock ? 'text-red-700 font-medium' : 'text-[#3B2B20]'}>
              {outOfStock
                ? lang === 'ar'
                  ? 'نفذت الكمية'
                  : 'Out of stock'
                : hasDiscount
                  ? lang === 'ar'
                    ? 'عرض خاص'
                    : 'Special Offer'
                  : lang === 'ar'
                    ? 'متوفر'
                    : 'In Stock'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelect(product)}
            className="mt-1.5 text-start block w-full"
          >
            <h3 className="font-display text-lg font-bold text-[#111111] leading-snug line-clamp-2 group-hover:text-[#A6823F] transition-colors">
              {lang === 'ar' ? product.name_ar : product.name_en || product.name_ar}
            </h3>
          </button>
        </div>

        <div className="pt-2 border-t border-[#EFE8DC] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-bold text-[#111111]">{formatCurrency(activePrice, currency)}</span>
            {hasDiscount && (
              <span className="text-xs text-[#6B5B4E] line-through">
                {formatCurrency(product.price, currency)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#C6A15B] text-[#111111] hover:bg-[#A6823F] hover:text-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'أضف للسلة' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
