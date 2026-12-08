import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import type { Category, Discount, Governorate, OrderRecord, Product } from '../types.ts';

interface AdminPortalProps {
  open: boolean;
  onClose: () => void;
  onStorefrontRefresh: () => void;
}

interface AdminDashboardData {
  stats: {
    total_sales: number;
    order_count: number;
    new_orders: number;
    customer_count: number;
    product_count: number;
    out_of_stock: number;
  };
  bestsellers: Product[];
  categories: Category[];
  products: Product[];
  orders: OrderRecord[];
  customers: Array<{
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    is_banned: number;
    oauth_provider: string;
    orders_count: number;
    total_spent: number;
    created_at: string;
  }>;
  discounts: Discount[];
  governorates: Governorate[];
  settings: Record<string, string>;
}

const ORDER_STATUSES = [
  'جديد',
  'قيد المراجعة',
  'تم التأكيد',
  'قيد التجهيز',
  'تم الشحن',
  'خرج للتوصيل',
  'مكتمل',
  'ملغي',
];

type AdminTab =
  | 'stats'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'discounts'
  | 'settings'
  | 'backups';

export function AdminPortal({ open, onClose, onStorefrontRefresh }: AdminPortalProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [username, setUsername] = useState('admin');
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('stats');
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [feedback, setFeedback] = useState('');

  // New Admin Form (only inside authenticated Admin Portal)
  const [newAdminUser, setNewAdminUser] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');

  // Orders Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderDateFilter, setOrderDateFilter] = useState('');

  // Product Form
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodNameAr, setProdNameAr] = useState('');
  const [prodNameEn, setProdNameEn] = useState('');
  const [prodCatId, setProdCatId] = useState<number>(1);
  const [prodPrice, setProdPrice] = useState('');
  const [prodDiscountPrice, setProdDiscountPrice] = useState('');
  const [prodStock, setProdStock] = useState('10');
  const [prodSizes, setProdSizes] = useState('S, M, L, XL, XXL');
  const [prodColors, setProdColors] = useState('أبيض, عاجي');
  const [prodImages, setProdImages] = useState('/src/assets/images/hero_thobe_editorial_1796688929087.jpg');
  const [prodDesc, setProdDesc] = useState('');
  const [prodStatus, setProdStatus] = useState<'active' | 'hidden'>('active');
  const [prodFeatured, setProdFeatured] = useState(true);
  const [prodBestseller, setProdBestseller] = useState(false);

  // Category Form
  const [catNameAr, setCatNameAr] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catImage, setCatImage] = useState('/src/assets/images/hero_thobe_editorial_1796688929087.jpg');
  const [catSort, setCatSort] = useState('1');

  // Discount Form
  const [discTitle, setDiscTitle] = useState('');
  const [discCode, setDiscCode] = useState('');
  const [discPercent, setDiscPercent] = useState('10');
  const [discStart, setDiscStart] = useState('2026-01-01');
  const [discEnd, setDiscEnd] = useState('2027-12-31');

  // Settings Draft
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    apiRequest<{ needs_setup: boolean }>('/api/admin/auth/status')
      .then((res) => setNeedsSetup(res.needs_setup))
      .catch(() => {});
  }, [open]);

  const loadDashboard = async (tok = adminToken) => {
    if (!tok) return;
    const res = await apiRequest<AdminDashboardData>('/api/admin/dashboard', { token: tok });
    setData(res);
    setSettingsDraft(res.settings);
    if (res.categories.length > 0 && !editingProductId) {
      setProdCatId(res.categories[0].id);
    }
  };

  useEffect(() => {
    if (open && adminToken) {
      loadDashboard(adminToken).catch((err) => {
        setAuthError(err instanceof Error ? err.message : 'انتهت جلسة الإدارة');
        setAdminToken(null);
        setCsrfToken(null);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, adminToken]);

  if (!open) return null;

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setBusy(true);
    try {
      const endpoint = needsSetup ? '/api/admin/auth/bootstrap' : '/api/admin/auth/login';
      const res = await apiRequest<{ token: string; csrfToken: string }>(endpoint, {
        method: 'POST',
        body: { username, email: adminEmail, password },
      });
      setAdminToken(res.token);
      setCsrfToken(res.csrfToken);
      setNeedsSetup(false);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'فشل التحقق الإداري');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !csrfToken) return;
    setFeedback('');
    try {
      await apiRequest('/api/admin/admins', {
        method: 'POST',
        token: adminToken,
        csrfToken,
        body: { username: newAdminUser, email: newAdminEmail, password: newAdminPass },
      });
      setNewAdminUser('');
      setNewAdminEmail('');
      setNewAdminPass('');
      setFeedback('تم إنشاء حساب مدير جديد بنجاح');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر إنشاء حساب المدير');
    }
  };

  const handleProductSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !csrfToken) return;
    setFeedback('');
    const body = {
      name_ar: prodNameAr,
      name_en: prodNameEn,
      category_id: Number(prodCatId),
      price: Number(prodPrice),
      discount_price: prodDiscountPrice ? Number(prodDiscountPrice) : null,
      stock_qty: Number(prodStock),
      sizes: prodSizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      colors: prodColors
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      images: prodImages
        .split('\n')
        .map((u) => u.trim())
        .filter(Boolean),
      description_ar: prodDesc,
      status: prodStatus,
      is_featured: prodFeatured,
      is_bestseller: prodBestseller,
    };

    try {
      if (editingProductId) {
        await apiRequest(`/api/admin/products/${editingProductId}`, {
          method: 'PUT',
          token: adminToken,
          csrfToken,
          body,
        });
        setFeedback('تم تحديث المنتج بنجاح');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          token: adminToken,
          csrfToken,
          body,
        });
        setFeedback('تمت إضافة المنتج الجديد بنجاح');
      }
      setEditingProductId(null);
      setProdNameAr('');
      setProdNameEn('');
      setProdPrice('');
      setProdDiscountPrice('');
      setProdDesc('');
      await loadDashboard();
      onStorefrontRefresh();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'تعذر حفظ المنتج');
    }
  };

  const handleEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProdNameAr(p.name_ar);
    setProdNameEn(p.name_en);
    setProdCatId(p.category_id);
    setProdPrice(String(p.price));
    setProdDiscountPrice(p.discount_price ? String(p.discount_price) : '');
    setProdStock(String(p.stock_qty));
    setProdSizes(p.sizes.join(', '));
    setProdColors(p.colors.join(', '));
    setProdImages(p.images.join('\n'));
    setProdDesc(p.description_ar);
    setProdStatus(p.status);
    setProdFeatured(Boolean(p.is_featured));
    setProdBestseller(Boolean(p.is_bestseller));
  };

  const handleDeleteProduct = async (id: number) => {
    if (!adminToken || !csrfToken) return;
    await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE', token: adminToken, csrfToken });
    setFeedback('تم تحديث حالة / حذف المنتج');
    await loadDashboard();
    onStorefrontRefresh();
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !csrfToken) return;
    await apiRequest('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      csrfToken,
      body: {
        name_ar: catNameAr,
        name_en: catNameEn,
        image_url: catImage,
        sort_order: Number(catSort),
      },
    });
    setCatNameAr('');
    setCatNameEn('');
    setFeedback('تمت إضافة التصنيف بنجاح');
    await loadDashboard();
    onStorefrontRefresh();
  };

  const handleAddDiscount = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !csrfToken) return;
    await apiRequest('/api/admin/discounts', {
      method: 'POST',
      token: adminToken,
      csrfToken,
      body: {
        title_ar: discTitle,
        code: discCode,
        discount_percent: Number(discPercent),
        start_date: discStart,
        end_date: discEnd,
      },
    });
    setDiscTitle('');
    setDiscCode('');
    setFeedback('تم إنشاء العرض والخصم');
    await loadDashboard();
    onStorefrontRefresh();
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !csrfToken) return;
    await apiRequest('/api/admin/settings', {
      method: 'PUT',
      token: adminToken,
      csrfToken,
      body: { settings: settingsDraft },
    });
    setFeedback('تم حفظ إعدادات المتجر بنجاح');
    await loadDashboard();
    onStorefrontRefresh();
  };

  const downloadProtectedFile = async (endpoint: string, fallbackName: string) => {
    if (!adminToken) return;
    const resp = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!resp.ok) {
      setFeedback('تعذر تنزيل الملف من الخادم');
      return;
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const currency = data?.settings.currency_label ?? 'ر.س';

  const filteredOrders =
    data?.orders.filter((o) => {
      const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
      const matchesDate = !orderDateFilter || o.created_at.startsWith(orderDateFilter);
      const q = orderSearch.trim().toLowerCase();
      const matchesQuery =
        !q ||
        o.order_number.toLowerCase().includes(q) ||
        `${o.first_name} ${o.last_name}`.toLowerCase().includes(q) ||
        o.phone.includes(q);
      return matchesStatus && matchesDate && matchesQuery;
    }) ?? [];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="relative w-full max-w-6xl max-h-[92vh] overflow-y-auto bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#C6A15B]/50 rounded-2xl shadow-2xl">
        <div className="sticky top-0 z-20 bg-[#111111] text-[#FAF7F2] px-6 py-4 flex items-center justify-between border-b border-[#C6A15B]/30">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#C6A15B]" />
            <h2 className="font-display text-xl font-bold">لوحة إدارة متجر وَقَــــار</h2>
          </div>
          <div className="flex items-center gap-2">
            {adminToken && (
              <button
                type="button"
                onClick={() => {
                  setAdminToken(null);
                  setCsrfToken(null);
                  setData(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C6A15B]/40 text-xs text-[#EFE8DC] hover:bg-[#3B2B20]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>تسجيل خروج</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق لوحة الإدارة"
              className="p-2 rounded-lg text-[#EFE8DC] hover:bg-[#3B2B20]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!adminToken ? (
          <div className="max-w-md mx-auto p-6 sm:p-10">
            <div className="text-center mb-6">
              <div className="mx-auto h-12 w-12 rounded-full bg-[#111111] text-[#C6A15B] flex items-center justify-center mb-3">
                <Lock className="h-5 w-5" />
              </div>
              <h3 className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2]">
                {needsSetup ? 'إنشاء حساب المدير لأول مرة' : 'تسجيل دخول المدير'}
              </h3>
              <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 mt-1">
                {needsSetup
                  ? 'أنشئ حساب الإدارة الرئيسي وكلمة مرور قوية؛ سيتم تشفيرها وحفظها على الخادم.'
                  : 'أدخل بيانات الإدارة المصرح لها للوصول إلى لوحة التحكم.'}
              </p>
            </div>

            {authError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/50 p-3 text-xs text-red-800 dark:text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">اسم المستخدم</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                />
              </div>
              {needsSetup && (
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                    البريد الإلكتروني للإدارة
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@waqar.store"
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={needsSetup ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-sm font-semibold"
              >
                {busy ? 'جاري التحقق...' : needsSetup ? 'إنشاء حساب المدير والدخول' : 'دخول آمن'}
              </button>
            </form>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-6 text-[#111111] dark:text-[#FAF7F2]">
            <div className="flex flex-wrap gap-2 border-b border-[#E2D7C5] dark:border-white/15 pb-3">
              {[
                { id: 'stats', label: 'الإحصائيات' },
                { id: 'products', label: 'المنتجات' },
                { id: 'categories', label: 'التصنيفات' },
                { id: 'orders', label: 'الطلبات' },
                { id: 'customers', label: 'العملاء' },
                { id: 'discounts', label: 'العروض والخصومات' },
                { id: 'settings', label: 'الإعدادات والتوصيل' },
                { id: 'backups', label: 'النسخ الاحتياطي وInfinityFree' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as AdminTab)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    tab === t.id
                      ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#C6A15B] dark:text-[#111111]'
                      : 'bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 text-[#3B2B20] dark:text-[#EFE8DC] hover:border-[#C6A15B]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {feedback && (
              <div className="flex items-center gap-2 rounded-xl border border-[#C6A15B]/50 bg-[#EFE8DC] dark:bg-[#111111] px-4 py-2.5 text-xs">
                <CheckCircle2 className="h-4 w-4 text-[#A6823F] dark:text-[#C6A15B]" />
                <span>{feedback}</span>
              </div>
            )}

            {data && tab === 'stats' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { label: 'إجمالي المبيعات', value: formatCurrency(data.stats.total_sales, currency) },
                    { label: 'عدد الطلبات', value: data.stats.order_count },
                    { label: 'الطلبات الجديدة', value: data.stats.new_orders },
                    { label: 'العملاء المسجلون', value: data.stats.customer_count },
                    { label: 'عدد المنتجات', value: data.stats.product_count },
                    { label: 'نفذت من المخزون', value: data.stats.out_of_stock },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-4">
                      <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65">{kpi.label}</p>
                      <p className="text-lg font-bold tabular-nums mt-1">{kpi.value}</p>
                    </div>
                  ))}
                </div>

                <div className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5">
                  <h3 className="font-display text-xl font-bold mb-3">أفضل المنتجات مبيعاً</h3>
                  <div className="space-y-2">
                    {data.bestsellers.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-xs py-2 border-b border-[#EFE8DC] dark:border-white/10 last:border-0">
                        <span className="font-semibold">{p.name_ar}</span>
                        <span className="tabular-nums text-[#6B5B4E] dark:text-[#EFE8DC]/70">
                          مبيعات: {p.sales_count} · متوفر: {p.stock_qty}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {data && tab === 'products' && (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <form onSubmit={handleProductSave} className="lg:col-span-2 bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3 h-fit">
                  <h3 className="font-display text-xl font-bold">
                    {editingProductId ? 'تعديل منتج' : 'إضافة منتج جديد'}
                  </h3>
                  <input
                    type="text"
                    required
                    value={prodNameAr}
                    onChange={(e) => setProdNameAr(e.target.value)}
                    placeholder="اسم المنتج بالعربية"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <input
                    type="text"
                    value={prodNameEn}
                    onChange={(e) => setProdNameEn(e.target.value)}
                    placeholder="Product Name (English)"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <select
                    value={prodCatId}
                    onChange={(e) => setProdCatId(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  >
                    {data.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_ar}
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      required
                      min="1"
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="السعر"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                    <input
                      type="number"
                      min="0"
                      value={prodDiscountPrice}
                      onChange={(e) => setProdDiscountPrice(e.target.value)}
                      placeholder="سعر الخصم"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                    <input
                      type="number"
                      required
                      min="0"
                      value={prodStock}
                      onChange={(e) => setProdStock(e.target.value)}
                      placeholder="الكمية"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={prodSizes}
                    onChange={(e) => setProdSizes(e.target.value)}
                    placeholder="المقاسات: S, M, L, XL, XXL"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <input
                    type="text"
                    value={prodColors}
                    onChange={(e) => setProdColors(e.target.value)}
                    placeholder="الألوان مفصولة بفاصلة: أبيض, عاجي"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <textarea
                    rows={2}
                    value={prodImages}
                    onChange={(e) => setProdImages(e.target.value)}
                    placeholder="روابط الصور (كل رابط في سطر)"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <textarea
                    rows={2}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="الوصف التفصيلي للمنتج"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <div className="flex flex-wrap gap-3 text-xs">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={prodStatus === 'active'}
                        onChange={(e) => setProdStatus(e.target.checked ? 'active' : 'hidden')}
                      />
                      <span>مفعل بالمتجر</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={prodFeatured} onChange={(e) => setProdFeatured(e.target.checked)} />
                      <span>مميز</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={prodBestseller} onChange={(e) => setProdBestseller(e.target.checked)} />
                      <span>أكثر مبيعاً</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="flex-1 py-2.5 rounded-lg bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold">
                      {editingProductId ? 'حفظ التعديلات' : 'إضافة المنتج'}
                    </button>
                    {editingProductId && (
                      <button
                        type="button"
                        onClick={() => setEditingProductId(null)}
                        className="px-3 py-2.5 rounded-lg border border-[#E2D7C5] dark:border-white/15 text-xs"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-3 space-y-2.5">
                  {data.products.map((p) => (
                    <div key={p.id} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {p.images[0] && (
                          <img src={p.images[0]} alt="" className="h-12 w-12 rounded-lg object-cover bg-[#EFE8DC] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{p.name_ar}</p>
                          <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65 tabular-nums">
                            {p.category_name_ar} · {formatCurrency(p.discount_price ?? p.price, currency)} · المخزون: {p.stock_qty} ·{' '}
                            {p.status === 'active' ? 'ظاهر' : 'مخفي'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditProduct(p)}
                          className="p-2 rounded-lg border border-[#E2D7C5] dark:border-white/15 hover:border-[#C6A15B]"
                          aria-label="تعديل المنتج"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="p-2 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                          aria-label="حذف أو إخفاء المنتج"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data && tab === 'categories' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form onSubmit={handleAddCategory} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3 h-fit">
                  <h3 className="font-display text-xl font-bold">إضافة تصنيف رجالي</h3>
                  <input
                    type="text"
                    required
                    value={catNameAr}
                    onChange={(e) => setCatNameAr(e.target.value)}
                    placeholder="اسم التصنيف بالعربية"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <input
                    type="text"
                    value={catNameEn}
                    onChange={(e) => setCatNameEn(e.target.value)}
                    placeholder="Category Name (English)"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <input
                    type="text"
                    value={catImage}
                    onChange={(e) => setCatImage(e.target.value)}
                    placeholder="رابط صورة التصنيف"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <input
                    type="number"
                    value={catSort}
                    onChange={(e) => setCatSort(e.target.value)}
                    placeholder="ترتيب الظهور"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold">
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة التصنيف</span>
                  </button>
                </form>

                <div className="space-y-2.5">
                  {data.categories.map((c) => (
                    <div key={c.id} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold">{c.name_ar}</p>
                        <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65 tabular-nums">
                          الترتيب: {c.sort_order} · {c.is_active ? 'مفعل' : 'معطل'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!adminToken || !csrfToken) return;
                          try {
                            await apiRequest(`/api/admin/categories/${c.id}`, {
                              method: 'DELETE',
                              token: adminToken,
                              csrfToken,
                            });
                            await loadDashboard();
                            onStorefrontRefresh();
                          } catch (err) {
                            setFeedback(err instanceof Error ? err.message : 'تعذر الحذف');
                          }
                        }}
                        className="p-2 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data && tab === 'orders' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="بحث برقم الطلب أو اسم العميل أو الهاتف..."
                    className="px-3.5 py-2 text-xs bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3.5 py-2 text-xs bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  >
                    <option value="all">جميع الحالات</option>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={orderDateFilter}
                    onChange={(e) => setOrderDateFilter(e.target.value)}
                    className="px-3.5 py-2 text-xs bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                </div>

                {filteredOrders.length === 0 ? (
                  <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65 bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-6 text-center">
                    لا توجد طلبات مطابقة للبحث.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredOrders.map((o) => (
                      <div key={o.id} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-4 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold tabular-nums">
                              {o.order_number} · {o.first_name} {o.last_name} ({o.phone})
                            </p>
                            <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65">
                              {o.governorate} – {o.city} · {o.address_details}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold tabular-nums text-[#A6823F] dark:text-[#C6A15B]">
                              {formatCurrency(o.total, currency)}
                            </span>
                            <select
                              value={o.status}
                              onChange={async (e) => {
                                if (!adminToken || !csrfToken) return;
                                await apiRequest(`/api/admin/orders/${o.id}/status`, {
                                  method: 'PATCH',
                                  token: adminToken,
                                  csrfToken,
                                  body: { status: e.target.value },
                                });
                                setFeedback(`تم تحديث حالة الطلب ${o.order_number}`);
                                await loadDashboard();
                              }}
                              className="px-2.5 py-1.5 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg font-semibold"
                            >
                              {ORDER_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="text-[11px] text-[#3B2B20] dark:text-[#EFE8DC]/80 pt-2 border-t border-[#EFE8DC] dark:border-white/10 flex flex-wrap gap-3">
                          {o.items.map((it) => (
                            <span key={it.id}>
                              {it.product_name} × {it.quantity}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {data && tab === 'customers' && (
              <div className="space-y-2.5">
                {data.customers.length === 0 ? (
                  <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65 bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-6 text-center">
                    لا يوجد عملاء مسجلون بعد.
                  </p>
                ) : (
                  data.customers.map((u) => (
                    <div key={u.id} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold">
                          {u.first_name} {u.last_name} · {u.email}
                        </p>
                        <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65 tabular-nums">
                          {u.phone || 'بدون هاتف'} · الطلبات: {u.orders_count} · الإنفاق: {formatCurrency(u.total_spent, currency)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!adminToken || !csrfToken) return;
                          await apiRequest(`/api/admin/customers/${u.id}/ban`, {
                            method: 'PATCH',
                            token: adminToken,
                            csrfToken,
                            body: { is_banned: !u.is_banned },
                          });
                          await loadDashboard();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                          u.is_banned
                            ? 'border-emerald-300 text-emerald-700 bg-emerald-50'
                            : 'border-red-300 text-red-700 bg-red-50'
                        }`}
                      >
                        {u.is_banned ? 'رفع الحظر' : 'حظر الحساب'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {data && tab === 'discounts' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <form onSubmit={handleAddDiscount} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3 h-fit">
                  <h3 className="font-display text-xl font-bold">إنشاء عرض أو كود خصم</h3>
                  <input
                    type="text"
                    required
                    value={discTitle}
                    onChange={(e) => setDiscTitle(e.target.value)}
                    placeholder="عنوان العرض"
                    className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={discCode}
                      onChange={(e) => setDiscCode(e.target.value)}
                      placeholder="الكود (مثال: EID15)"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg uppercase"
                    />
                    <input
                      type="number"
                      required
                      min="1"
                      max="90"
                      value={discPercent}
                      onChange={(e) => setDiscPercent(e.target.value)}
                      placeholder="نسبة الخصم %"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={discStart}
                      onChange={(e) => setDiscStart(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                    <input
                      type="date"
                      value={discEnd}
                      onChange={(e) => setDiscEnd(e.target.value)}
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <button type="submit" className="px-4 py-2.5 rounded-lg bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold">
                    تفعيل العرض
                  </button>
                </form>

                <div className="space-y-2.5">
                  {data.discounts.map((d) => (
                    <div key={d.id} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold">
                          {d.title_ar} · <span className="text-[#A6823F] dark:text-[#C6A15B]">{d.code}</span> ({d.discount_percent}%)
                        </p>
                        <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65 tabular-nums">
                          {d.start_date} إلى {d.end_date}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!adminToken || !csrfToken) return;
                          await apiRequest(`/api/admin/discounts/${d.id}`, {
                            method: 'PATCH',
                            token: adminToken,
                            csrfToken,
                            body: { is_active: !d.is_active },
                          });
                          await loadDashboard();
                          onStorefrontRefresh();
                        }}
                        className="px-3 py-1 rounded-lg border border-[#E2D7C5] dark:border-white/15 text-xs font-semibold"
                      >
                        {d.is_active ? 'إيقاف' : 'تفعيل'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {data && tab === 'settings' && (
              <div className="space-y-6">
                <form onSubmit={handleSaveSettings} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-4">
                  <h3 className="font-display text-xl font-bold">إعدادات الهوية والتواصل والمحتوى</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {[
                      { key: 'store_name', label: 'اسم المتجر' },
                      { key: 'logo_url', label: 'رابط الشعار الرسمي' },
                      { key: 'phone_primary', label: 'رقم التواصل الأساسي (+967)' },
                      { key: 'phone_secondary', label: 'رقم التواصل الإضافي (+967)' },
                      { key: 'whatsapp_primary', label: 'رابط واتساب الأول' },
                      { key: 'whatsapp_secondary', label: 'رابط واتساب الثاني' },
                      { key: 'whatsapp_group', label: 'رابط مجموعة واتساب' },
                      { key: 'instagram_url', label: 'رابط إنستغرام' },
                      { key: 'facebook_url', label: 'رابط فيسبوك' },
                      { key: 'location_ar', label: 'الموقع الجغرافي' },
                    ].map((field) => (
                      <div key={field.key}>
                        <label className="block font-semibold mb-1">{field.label}</label>
                        <input
                          type="text"
                          value={settingsDraft[field.key] ?? ''}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          className="w-full px-3 py-2 bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">رسالة شريط الإعلان العلوي</label>
                    <input
                      type="text"
                      value={settingsDraft.announcement_ar ?? ''}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, announcement_ar: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">معلومات التوصيل</label>
                    <textarea
                      rows={2}
                      value={settingsDraft.delivery_info_ar ?? ''}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, delivery_info_ar: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">محتوى صفحة من نحن</label>
                    <textarea
                      rows={3}
                      value={settingsDraft.about_body_ar ?? ''}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({ ...prev, about_body_ar: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold">
                    حفظ كافة الإعدادات
                  </button>
                </form>

                <form onSubmit={handleCreateAdmin} className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-xl font-bold flex items-center gap-2">
                    <UserPlus className="h-5 w-5 text-[#C6A15B]" />
                    <span>إنشاء حساب مدير جديد</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={newAdminUser}
                      onChange={(e) => setNewAdminUser(e.target.value)}
                      placeholder="اسم المستخدم للمدير الجديد"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                    <input
                      type="email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="البريد الإلكتروني"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newAdminPass}
                      onChange={(e) => setNewAdminPass(e.target.value)}
                      placeholder="كلمة المرور (8 أحرف فأكثر)"
                      className="px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-lg"
                    />
                  </div>
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold">
                    إضافة المدير
                  </button>
                </form>

                <div className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5">
                  <h3 className="font-display text-xl font-bold mb-3">إدارة رسوم التوصيل لمحافظات اليمن</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {data.governorates.map((g) => (
                      <div key={g.id} className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{g.name_ar}</span>
                        <input
                          type="number"
                          defaultValue={g.delivery_fee}
                          onBlur={async (e) => {
                            if (!adminToken || !csrfToken) return;
                            await apiRequest(`/api/admin/governorates/${g.id}`, {
                              method: 'PUT',
                              token: adminToken,
                              csrfToken,
                              body: {
                                delivery_fee: Number(e.target.value),
                                cities: g.cities,
                                is_active: true,
                              },
                            });
                            setFeedback(`تم تحديث رسوم التوصيل لمحافظة ${g.name_ar}`);
                            onStorefrontRefresh();
                          }}
                          className="w-20 px-2 py-1 text-xs bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 rounded tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {data && tab === 'backups' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3">
                  <Database className="h-6 w-6 text-[#C6A15B]" />
                  <h3 className="font-display text-xl font-bold">نسخة قاعدة البيانات الحية</h3>
                  <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 leading-relaxed">
                    تصدير فوري ومحمي لجميع المنتجات والتصنيفات والطلبات والعملاء والإعدادات بصيغة JSON.
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadProtectedFile('/api/admin/backup/database', 'waqar-db-backup.json')}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    <span>تنزيل نسخة قاعدة البيانات</span>
                  </button>
                </div>

                <div className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3">
                  <Database className="h-6 w-6 text-[#C6A15B]" />
                  <h3 className="font-display text-xl font-bold">ملف MySQL جاهز لـ phpMyAdmin</h3>
                  <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 leading-relaxed">
                    ملف SQL الكامل بجميع الجداول والبيانات الأساسية لاستيراده مباشرة في InfinityFree.
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadProtectedFile('/api/admin/backup/sql', 'waqar_database.sql')}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold"
                  >
                    <Download className="h-4 w-4" />
                    <span>تنزيل waqar_database.sql</span>
                  </button>
                </div>

                <div className="bg-white dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-3">
                  <Download className="h-6 w-6 text-[#C6A15B]" />
                  <h3 className="font-display text-xl font-bold">حزمة InfinityFree النهائية</h3>
                  <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 leading-relaxed">
                    ملف WAQAR-INFINITYFREE-FINAL.zip المتكامل (PHP PDO + MySQL + واجهة المتجر المبنية + .htaccess).
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile('/api/admin/backup/infinityfree-zip', 'WAQAR-INFINITYFREE-FINAL.zip')
                    }
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#C6A15B] text-[#111111] text-xs font-bold hover:bg-[#A6823F] hover:text-white"
                  >
                    <Download className="h-4 w-4" />
                    <span>تنزيل حزمة ZIP</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
