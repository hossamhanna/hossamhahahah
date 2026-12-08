import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { Lang, Product } from '../types.ts';

interface ProductModalProps {
  product: Product | null;
  currency: string;
  lang: Lang;
  onClose: () => void;
  onSelectRelated: (product: Product) => void;
  onAddToCart: (product: Product, size: string, color: string, quantity: number, buyNow: boolean) => void;
}

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

export function ProductModal({
  product,
  currency,
  lang,
  onClose,
  onSelectRelated,
  onAddToCart,
}: ProductModalProps) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [related, setRelated] = useState<Product[]>([]);
  const t = UI_COPY[lang];

  const availableSizes = product
    ? product.sizes.length > 0
      ? product.sizes
      : STANDARD_SIZES
    : STANDARD_SIZES;

  useEffect(() => {
    if (!product) return;
    setSelectedImage(0);
    setSelectedSize(product.sizes[0] ?? STANDARD_SIZES[0]);
    setSelectedColor(product.colors[0] ?? '');
    setQuantity(1);

    apiRequest<{ product: Product; related: Product[] }>(`/api/products/${product.id}`)
      .then((res) => setRelated(res.related))
      .catch(() => setRelated([]));
  }, [product]);

  if (!product) return null;

  const hasDiscount =
    product.discount_price !== null && product.discount_price > 0 && product.discount_price < product.price;
  const activePrice = hasDiscount ? product.discount_price! : product.price;
  const images = product.images.length > 0 ? product.images : [''];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-2xl shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق تفاصيل المنتج"
          className="sticky top-4 float-end me-4 mt-4 z-10 p-2 rounded-full bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 text-[#111111] dark:text-[#FAF7F2] hover:border-[#C6A15B]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 sm:p-8">
          <div className="space-y-3">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#EFE8DC] dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10">
              {images[selectedImage] ? (
                <img
                  src={images[selectedImage]}
                  alt={product.name_ar}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display text-3xl text-[#3B2B20] dark:text-[#C6A15B]">
                  وَقَــــار
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(idx)}
                    className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                      selectedImage === idx ? 'border-[#C6A15B]' : 'border-[#E2D7C5] dark:border-white/15'
                    }`}
                  >
                    <img src={img} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">
                <span>{lang === 'ar' ? product.category_name_ar : product.category_name_en || product.category_name_ar}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {product.stock_qty > 0 ? `${t.inStock} (${product.stock_qty})` : t.outOfStock}
                </span>
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#FAF7F2] text-balance">
                {lang === 'ar' ? product.name_ar : product.name_en || product.name_ar}
              </h2>

              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-2xl font-bold text-[#111111] dark:text-[#C6A15B]">
                  {formatCurrency(activePrice, currency)}
                </span>
                {hasDiscount && (
                  <span className="text-base text-[#6B5B4E] dark:text-[#EFE8DC]/50 line-through">
                    {formatCurrency(product.price, currency)}
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed text-[#3B2B20] dark:text-[#EFE8DC]/85">
                {lang === 'ar' ? product.description_ar : product.description_en || product.description_ar}
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-2">
                  {t.sizeLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {availableSizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                        selectedSize === size
                          ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B]'
                          : 'bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border-[#E2D7C5] dark:border-white/15 hover:border-[#C6A15B]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {product.colors.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-2">
                    {t.colorLabel}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setSelectedColor(color)}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          selectedColor === color
                            ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] border-[#111111] dark:border-[#C6A15B]'
                            : 'bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border-[#E2D7C5] dark:border-white/15 hover:border-[#C6A15B]'
                        }`}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-2">
                  {t.qtyLabel}
                </label>
                <div className="inline-flex items-center border border-[#E2D7C5] dark:border-white/15 rounded-lg bg-white dark:bg-[#111111]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-[#111111] dark:text-[#FAF7F2] hover:text-[#C6A15B]"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-4 text-sm font-bold tabular-nums dark:text-[#FAF7F2]">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock_qty), q + 1))}
                    className="p-2.5 text-[#111111] dark:text-[#FAF7F2] hover:text-[#C6A15B]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#E2D7C5] dark:border-white/10">
              <button
                type="button"
                disabled={product.stock_qty <= 0}
                onClick={() => onAddToCart(product, selectedSize, selectedColor, quantity, false)}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#C6A15B] text-[#111111] font-semibold text-sm hover:bg-[#A6823F] hover:text-white disabled:opacity-45 transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{t.addToBag}</span>
              </button>

              <button
                type="button"
                disabled={product.stock_qty <= 0}
                onClick={() => onAddToCart(product, selectedSize, selectedColor, quantity, true)}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#111111] dark:bg-[#FAF7F2] text-[#FAF7F2] dark:text-[#111111] font-semibold text-sm hover:bg-[#3B2B20] dark:hover:bg-[#EFE8DC] disabled:opacity-45 transition-colors"
              >
                <span>{t.checkoutNow}</span>
              </button>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <div className="px-6 sm:px-8 pb-8 pt-4 border-t border-[#E2D7C5] dark:border-white/10">
            <h3 className="font-display text-xl font-bold text-[#111111] dark:text-[#FAF7F2] mb-4">
              {lang === 'ar' ? 'منتجات مشابهة قد تنال إعجابك' : lang === 'fr' ? 'Articles Similaires' : 'Related Menswear'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {related.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectRelated(item)}
                  className="text-start bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl overflow-hidden hover:border-[#C6A15B] transition-colors"
                >
                  <div className="aspect-[4/3] bg-[#EFE8DC] dark:bg-[#1E1C1A]">
                    {item.images[0] && (
                      <img
                        src={item.images[0]}
                        alt={item.name_ar}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] line-clamp-1">{item.name_ar}</p>
                    <p className="text-xs font-bold text-[#A6823F] dark:text-[#C6A15B] tabular-nums mt-0.5">
                      {formatCurrency(item.discount_price ?? item.price, currency)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
