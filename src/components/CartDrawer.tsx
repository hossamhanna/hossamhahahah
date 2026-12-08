import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatCurrency } from '../lib/api.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { CartItem, Discount, Lang } from '../types.ts';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  currency: string;
  lang: Lang;
  promoCode: string;
  onPromoCodeChange: (code: string) => void;
  activeDiscounts: Discount[];
  onUpdateQty: (cartItemId: number, nextQty: number) => void;
  onRemoveItem: (cartItemId: number) => void;
  onProceedCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  currency,
  lang,
  promoCode,
  onPromoCodeChange,
  activeDiscounts,
  onUpdateQty,
  onRemoveItem,
  onProceedCheckout,
}: CartDrawerProps) {
  if (!open) return null;
  const t = UI_COPY[lang];

  let rawSubtotal = 0;
  let productSavings = 0;

  for (const item of items) {
    const effective = item.discount_price && item.discount_price < item.price ? item.discount_price : item.price;
    rawSubtotal += effective * item.quantity;
    if (item.discount_price && item.discount_price < item.price) {
      productSavings += (item.price - item.discount_price) * item.quantity;
    }
  }

  const matchedCoupon = activeDiscounts.find(
    (d) => d.code.toUpperCase() === promoCode.trim().toUpperCase()
  );
  const couponSavings = matchedCoupon
    ? Math.round(((rawSubtotal * matchedCoupon.discount_percent) / 100) * 100) / 100
    : 0;
  const totalDiscount = productSavings + couponSavings;
  const finalSubtotal = Math.max(0, rawSubtotal - couponSavings);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md h-full bg-[#FAF7F2] dark:bg-[#1E1C1A] border-s border-[#E2D7C5] dark:border-white/15 flex flex-col justify-between shadow-2xl">
        <div className="p-5 border-b border-[#E2D7C5] dark:border-white/15 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#C6A15B]" />
            <h2 className="font-display text-xl font-bold text-[#111111] dark:text-[#FAF7F2]">{t.bagTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="p-2 rounded-lg text-[#3B2B20] dark:text-[#EFE8DC] hover:bg-[#EFE8DC] dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="font-display text-xl text-[#3B2B20] dark:text-[#FAF7F2]">{t.bagEmpty}</p>
              <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">{t.bagEmptyDesc}</p>
            </div>
          ) : (
            items.map((item) => {
              const unitPrice =
                item.discount_price && item.discount_price < item.price ? item.discount_price : item.price;
              return (
                <div
                  key={item.id}
                  className="flex gap-3 p-3 rounded-xl bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10"
                >
                  <div className="h-20 w-20 shrink-0 rounded-lg overflow-hidden bg-[#EFE8DC] dark:bg-[#1E1C1A]">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.name_ar}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#111111] dark:text-[#FAF7F2] truncate">{item.name_ar}</h3>
                      <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65 mt-0.5">
                        {[item.selected_size, item.selected_color].filter(Boolean).join(' · ') || 'M'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="inline-flex items-center border border-[#E2D7C5] dark:border-white/15 rounded-lg dark:text-[#FAF7F2]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          className="p-1.5 disabled:opacity-40"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                          disabled={item.quantity >= item.stock_qty}
                          className="p-1.5 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold tabular-nums text-[#111111] dark:text-[#C6A15B]">
                          {formatCurrency(unitPrice * item.quantity, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label="حذف المنتج"
                          className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-5 border-t border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111] space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#3B2B20] dark:text-[#EFE8DC] mb-1">
                كود الخصم (إن وجد)
              </label>
              <input
                type="text"
                value={promoCode}
                onChange={(e) => onPromoCodeChange(e.target.value)}
                placeholder="WAQAR10"
                className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-lg uppercase"
              />
              {matchedCoupon && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                  تم تفعيل: {matchedCoupon.title_ar} ({matchedCoupon.discount_percent}%)
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6B5B4E] dark:text-[#EFE8DC]/70">
                <span>المجموع قبل كود الخصم</span>
                <span className="tabular-nums font-semibold text-[#111111] dark:text-[#FAF7F2]">
                  {formatCurrency(rawSubtotal, currency)}
                </span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>إجمالي التوفير والخصم</span>
                  <span className="tabular-nums font-semibold">-{formatCurrency(totalDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#111111] dark:text-[#FAF7F2] pt-2 border-t border-[#EFE8DC] dark:border-white/10">
                <span>الإجمالي المستحق (قبل التوصيل)</span>
                <span className="tabular-nums text-[#A6823F] dark:text-[#C6A15B]">
                  {formatCurrency(finalSubtotal, currency)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedCheckout}
              className="w-full py-3 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-sm font-semibold hover:bg-[#3B2B20] dark:hover:bg-[#A6823F] transition-colors"
            >
              {t.proceedCheckout}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
