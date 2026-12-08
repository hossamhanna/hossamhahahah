import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import type { CartItem, CustomerUser, Discount, Governorate, OrderRecord } from '../types.ts';

interface CheckoutModalProps {
  open: boolean;
  onClose: () => void;
  user: CustomerUser | null;
  token: string | null;
  items: CartItem[];
  governorates: Governorate[];
  promoCode: string;
  activeDiscounts: Discount[];
  currency: string;
  onOrderConfirmed: (order: OrderRecord) => void;
}

function formatYemenLocal(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('967')) {
    return digits.slice(3, 12);
  }
  return digits.slice(0, 9);
}

export function CheckoutModal({
  open,
  onClose,
  user,
  token,
  items,
  governorates,
  promoCode,
  activeDiscounts,
  currency,
  onOrderConfirmed,
}: CheckoutModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('');
  const [city, setCity] = useState('');
  const [addressDetails, setAddressDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmedOrder(null);
    if (user) {
      setFirstName(user.first_name);
      setLastName(user.last_name);
      setPhone(formatYemenLocal(user.phone));
    }
    if (governorates.length > 0 && !governorate) {
      setGovernorate(governorates[0].name_ar);
      setCity(governorates[0].cities[0] ?? '');
    }
  }, [open, user, governorates, governorate]);

  if (!open) return null;

  const selectedGov = governorates.find((g) => g.name_ar === governorate) ?? governorates[0];
  const cities = selectedGov?.cities ?? [];
  const deliveryFee = selectedGov?.delivery_fee ?? 0;

  let subtotal = 0;
  for (const item of items) {
    const unit = item.discount_price && item.discount_price < item.price ? item.discount_price : item.price;
    subtotal += unit * item.quantity;
  }
  const matchedCoupon = activeDiscounts.find(
    (d) => d.code.toUpperCase() === promoCode.trim().toUpperCase()
  );
  const couponDiscount = matchedCoupon
    ? Math.round(((subtotal * matchedCoupon.discount_percent) / 100) * 100) / 100
    : 0;
  const grandTotal = Math.max(0, subtotal - couponDiscount + deliveryFee);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    const local = formatYemenLocal(phone);
    if (local.length < 9) {
      setError('يرجى إدخال رقم هاتف يمني مكون من 9 أرقام بعد مفتاح الدولة +967');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        token,
        body: {
          first_name: firstName,
          last_name: lastName,
          phone: `+967${local}`,
          governorate,
          city,
          address_details: addressDetails,
          notes,
          discount_code: promoCode,
        },
      });
      setConfirmedOrder(res.order);
      onOrderConfirmed(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تأكيد الطلب');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق إتمام الطلب"
          className="absolute top-4 end-4 p-2 rounded-full border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2]"
        >
          <X className="h-4 w-4" />
        </button>

        {confirmedOrder ? (
          <div className="py-8 text-center space-y-4">
            <div className="mx-auto h-14 w-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2]">تم تسجيل طلبك بنجاح</h2>
            <p className="text-sm text-[#3B2B20] dark:text-[#EFE8DC]">
              رقم الطلب الخاص بك:{' '}
              <span className="font-bold tabular-nums text-[#111111] dark:text-[#C6A15B]">
                {confirmedOrder.order_number}
              </span>
            </p>
            <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70">
              تم حفظ الطلب في قاعدة بيانات المتجر بنجاح. يمكنك متابعة حالته مباشرة من قسم تتبع الطلبات.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-sm font-semibold"
            >
              عرض تفاصيل وتتبع الطلب
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2]">إتمام الطلب والتوصيل</h2>
              <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 mt-1">
                توصيل من تعز إلى جميع محافظات الجمهورية اليمنية · الدفع عند الاستلام متاح.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/50 dark:border-red-800 p-3 text-xs text-red-800 dark:text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">الاسم الأول</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">اسم العائلة</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                رقم الهاتف للتواصل (اليمن +967)
              </label>
              <div className="flex items-center overflow-hidden rounded-xl border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111]" dir="ltr">
                <span className="px-3 py-2.5 text-xs font-bold tabular-nums bg-[#EFE8DC] dark:bg-white/10 text-[#111111] dark:text-[#C6A15B] border-r border-[#E2D7C5] dark:border-white/15 shrink-0">
                  🇾🇪 +967
                </span>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={9}
                  value={phone}
                  onChange={(e) => setPhone(formatYemenLocal(e.target.value))}
                  placeholder="775959064"
                  className="w-full px-3 py-2.5 text-sm bg-transparent text-[#111111] dark:text-[#FAF7F2] tabular-nums focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">المحافظة</label>
                <select
                  value={governorate}
                  onChange={(e) => {
                    const nextGov = e.target.value;
                    setGovernorate(nextGov);
                    const found = governorates.find((g) => g.name_ar === nextGov);
                    setCity(found?.cities[0] ?? '');
                  }}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                >
                  {governorates.map((g) => (
                    <option key={g.id} value={g.name_ar}>
                      {g.name_ar} ({formatCurrency(g.delivery_fee, currency)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                  المدينة / المديرية
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                >
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">العنوان بالتفصيل</label>
              <input
                type="text"
                required
                value={addressDetails}
                onChange={(e) => setAddressDetails(e.target.value)}
                placeholder="الحي، الشارع، أقرب معلم بارز..."
                className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                ملاحظات إضافية (اختياري)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
              />
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 space-y-2 text-xs">
              <p className="font-bold text-[#111111] dark:text-[#FAF7F2] mb-2">ملخص المنتجات ({items.length})</p>
              {items.map((item) => {
                const unit = item.discount_price && item.discount_price < item.price ? item.discount_price : item.price;
                return (
                  <div key={item.id} className="flex justify-between text-[#3B2B20] dark:text-[#EFE8DC]">
                    <span className="truncate max-w-[70%]">
                      {item.name_ar} × {item.quantity}
                    </span>
                    <span className="tabular-nums font-semibold">
                      {formatCurrency(unit * item.quantity, currency)}
                    </span>
                  </div>
                );
              })}
              <div className="pt-2 border-t border-[#EFE8DC] dark:border-white/10 flex justify-between text-[#6B5B4E] dark:text-[#EFE8DC]/70">
                <span>تكلفة التوصيل ({governorate})</span>
                <span className="tabular-nums">{formatCurrency(deliveryFee, currency)}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>خصم الكوبون ({promoCode})</span>
                  <span className="tabular-nums">-{formatCurrency(couponDiscount, currency)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-[#EFE8DC] dark:border-white/10 flex justify-between text-sm font-bold text-[#111111] dark:text-[#FAF7F2]">
                <span>الإجمالي النهائي</span>
                <span className="tabular-nums text-[#A6823F] dark:text-[#C6A15B]">
                  {formatCurrency(grandTotal, currency)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-xl bg-[#C6A15B] text-[#111111] font-bold text-sm hover:bg-[#A6823F] hover:text-white disabled:opacity-50 transition-colors"
            >
              {busy ? 'جاري حفظ الطلب...' : 'تأكيد الطلب وإرساله'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
