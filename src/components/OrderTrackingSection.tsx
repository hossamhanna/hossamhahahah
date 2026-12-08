import { CheckCircle2, PackageSearch } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { Lang, OrderRecord } from '../types.ts';

const TRACKING_STEPS = [
  'جديد',
  'قيد المراجعة',
  'تم التأكيد',
  'قيد التجهيز',
  'تم الشحن',
  'خرج للتوصيل',
  'مكتمل',
] as const;

interface OrderTrackingSectionProps {
  initialOrder: OrderRecord | null;
  token: string | null;
  currency: string;
  lang: Lang;
}

export function OrderTrackingSection({ initialOrder, token, currency, lang }: OrderTrackingSectionProps) {
  const [orderNumber, setOrderNumber] = useState(initialOrder?.order_number ?? '');
  const [phone, setPhone] = useState(initialOrder?.phone ?? '');
  const [order, setOrder] = useState<OrderRecord | null>(initialOrder);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const t = UI_COPY[lang];

  useEffect(() => {
    if (initialOrder) {
      setOrder(initialOrder);
      setOrderNumber(initialOrder.order_number);
      setPhone(initialOrder.phone);
      setError('');
    }
  }, [initialOrder]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const qs = phone.trim() ? `?phone=${encodeURIComponent(phone.trim())}` : '';
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/orders/track/${encodeURIComponent(orderNumber.trim())}${qs}`,
        { token }
      );
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'تعذر العثور على الطلب');
    } finally {
      setLoading(false);
    }
  };

  const currentIdx = order ? TRACKING_STEPS.indexOf(order.status as (typeof TRACKING_STEPS)[number]) : -1;

  return (
    <section id="tracking" className="py-16 px-4 sm:px-6 border-t border-[#E2D7C5] dark:border-white/10 bg-[#EFE8DC]/45 dark:bg-[#1E1C1A]/50">
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <p className="text-xs font-semibold text-[#A6823F] dark:text-[#C6A15B] tracking-wider">{t.trackKicker}</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-[#FAF7F2] mt-1">
            {t.trackTitle}
          </h2>
          <p className="text-sm text-[#6B5B4E] dark:text-[#EFE8DC]/70 mt-2">{t.trackDesc}</p>
        </div>

        <form
          onSubmit={handleLookup}
          className="bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="WQR-2026-12345"
            className="px-4 py-2.5 text-sm bg-[#FAF7F2] dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl tabular-nums focus:outline-none focus:border-[#C6A15B]"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+967 775959064"
            dir="ltr"
            className="px-4 py-2.5 text-sm bg-[#FAF7F2] dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl tabular-nums focus:outline-none focus:border-[#C6A15B]"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-sm font-semibold hover:bg-[#3B2B20] dark:hover:bg-[#A6823F] disabled:opacity-50"
          >
            <PackageSearch className="h-4 w-4 text-[#C6A15B] dark:text-[#111111]" />
            <span>{loading ? '...' : t.trackBtn}</span>
          </button>
        </form>

        {error && (
          <p className="mt-4 text-center text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl p-3">
            {error}
          </p>
        )}

        {order && (
          <div className="mt-6 bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-2xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#EFE8DC] dark:border-white/10">
              <div>
                <span className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">رقم الطلب</span>
                <h3 className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2] tabular-nums">
                  {order.order_number}
                </h3>
                <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 mt-0.5">
                  {order.first_name} {order.last_name} · {order.governorate} – {order.city}
                </p>
              </div>
              <div className="text-end">
                <span className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">الحالة الحالية</span>
                <p className="text-base font-bold text-[#A6823F] dark:text-[#C6A15B]">{order.status}</p>
                <p className="text-xs font-bold tabular-nums text-[#111111] dark:text-[#FAF7F2] mt-0.5">
                  الإجمالي: {formatCurrency(order.total, currency)}
                </p>
              </div>
            </div>

            {order.status === 'ملغي' ? (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
                تم إلغاء هذا الطلب. للاستفسار يرجى التواصل مع خدمة العملاء.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {TRACKING_STEPS.map((step, idx) => {
                  const completed = currentIdx >= idx;
                  return (
                    <div
                      key={step}
                      className={`p-2.5 rounded-xl border text-center transition-colors ${
                        completed
                          ? 'bg-[#111111] dark:bg-[#C6A15B] border-[#111111] dark:border-[#C6A15B] text-[#FAF7F2] dark:text-[#111111]'
                          : 'bg-[#FAF7F2] dark:bg-[#111111] border-[#E2D7C5] dark:border-white/10 text-[#6B5B4E] dark:text-[#EFE8DC]/60'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-4 w-4 mx-auto mb-1 ${
                          completed ? 'text-[#C6A15B] dark:text-[#111111]' : 'text-[#C6A15B]/35'
                        }`}
                      />
                      <span className="text-[11px] font-medium block">{step}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[#EFE8DC] dark:border-white/10">
              <h4 className="text-xs font-bold text-[#111111] dark:text-[#FAF7F2]">تفاصيل القطع المطلوبة</h4>
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between text-xs text-[#3B2B20] dark:text-[#EFE8DC]">
                  <span>
                    {item.product_name} ({[item.selected_size, item.selected_color].filter(Boolean).join(' / ') || 'M'}) ×{' '}
                    {item.quantity}
                  </span>
                  <span className="tabular-nums font-semibold">{formatCurrency(item.line_total, currency)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
