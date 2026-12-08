import {
  Award,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPortal } from './components/AdminPortal.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { CustomerWidget } from './components/CustomerWidget.tsx';
import { Navbar } from './components/Navbar.tsx';
import { OrderTrackingSection } from './components/OrderTrackingSection.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { apiRequest, formatCurrency } from './lib/api.ts';
import { UI_COPY } from './lib/i18n.ts';
import type {
  CartItem,
  CustomerUser,
  HeroSlide,
  Lang,
  OrderRecord,
  Product,
  StorefrontPayload,
  ThemeMode,
} from './types.ts';

function formatYemenDisplayPhone(num: string): string {
  const digits = String(num ?? '').replace(/[^\d]/g, '');
  const local = digits.startsWith('967') ? digits.slice(3) : digits;
  return local ? `+967 ${local}` : '+967 775959064';
}

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [storefront, setStorefront] = useState<StorefrontPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Customer session kept cleanly in React memory
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [promoCode, setPromoCode] = useState('');

  // Storefront interactive state
  const [heroIndex, setHeroIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'register'>('login');
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [toastMessage, setToastMessage] = useState('');

  // Hidden Admin Portal trigger (10 consecutive clicks on logo)
  const [adminOpen, setAdminOpen] = useState(false);
  const logoClicksRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  const t = UI_COPY[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(''), 3500);
  }, []);

  const loadStorefront = useCallback(async () => {
    try {
      setLoadError('');
      const data = await apiRequest<StorefrontPayload>('/api/storefront');
      setStorefront(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المتجر');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCart = useCallback(async (tok: string | null) => {
    if (!tok) {
      setCartItems([]);
      return;
    }
    try {
      const res = await apiRequest<{ items: CartItem[] }>('/api/cart', { token: tok });
      setCartItems(res.items);
    } catch {
      setCartItems([]);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const heroSlides = useMemo<HeroSlide[]>(() => {
    if (!storefront?.settings.hero_slides_json) return [];
    try {
      return JSON.parse(storefront.settings.hero_slides_json) as HeroSlide[];
    } catch {
      return [];
    }
  }, [storefront]);

  // Automatic Hero image transitions (no manual navigation arrows/icons)
  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [heroSlides.length]);

  const handleLogoClick = () => {
    const now = Date.now();
    if (now - logoClicksRef.current.lastTs < 8000) {
      logoClicksRef.current.count += 1;
    } else {
      logoClicksRef.current.count = 1;
    }
    logoClicksRef.current.lastTs = now;

    if (logoClicksRef.current.count >= 10) {
      logoClicksRef.current.count = 0;
      setAdminOpen(true);
      return;
    }
    if (logoClicksRef.current.count === 1) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navigateTo = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleAddToCart = async (
    product: Product,
    size: string,
    color: string,
    quantity: number,
    buyNow: boolean
  ) => {
    if (!customerToken || !customerUser) {
      showToast(t.registerRequiredToast);
      setActiveProduct(null);
      setAuthInitialTab('register');
      setAuthModalOpen(true);
      return;
    }
    try {
      await apiRequest('/api/cart', {
        method: 'POST',
        token: customerToken,
        body: {
          product_id: product.id,
          selected_size: size || product.sizes[0] || 'M',
          selected_color: color || product.colors[0] || '',
          quantity,
        },
      });
      await loadCart(customerToken);
      setActiveProduct(null);
      if (buyNow) {
        setCheckoutOpen(true);
      } else {
        setCartDrawerOpen(true);
        showToast(`تمت إضافة "${product.name_ar}" إلى السلة`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الإضافة إلى السلة');
    }
  };

  const filteredProducts = useMemo(() => {
    if (!storefront) return [];
    const q = searchQuery.trim().toLowerCase();
    return storefront.products.filter((p) => {
      const catOk =
        selectedCategory === 'all' ||
        (selectedCategory === 'offers'
          ? p.discount_price !== null && p.discount_price < p.price
          : p.category_slug === selectedCategory);
      const searchOk =
        !q ||
        p.name_ar.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.category_name_ar.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [storefront, selectedCategory, searchQuery]);

  const latestProducts = useMemo(() => storefront?.products.slice(0, 6) ?? [], [storefront]);
  const bestsellerProducts = useMemo(
    () =>
      [...(storefront?.products ?? [])]
        .sort((a, b) => b.sales_count - a.sales_count)
        .slice(0, 3),
    [storefront]
  );
  const offerProducts = useMemo(
    () =>
      (storefront?.products ?? []).filter(
        (p) => p.discount_price !== null && p.discount_price > 0 && p.discount_price < p.price
      ),
    [storefront]
  );

  const settings = storefront?.settings ?? {};
  const currency = settings.currency_label ?? 'ر.س';
  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#111111] flex flex-col items-center justify-center p-6 text-center">
        <p className="font-display text-3xl font-bold text-[#111111] dark:text-[#FAF7F2]">وَقَــــار | WAQAR</p>
        <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 mt-2">جاري تجهيز المعرض الفاخر...</p>
      </div>
    );
  }

  if (loadError || !storefront) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#111111] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2]">تعذر تحميل المتجر</p>
        <p className="text-sm text-[#6B5B4E] dark:text-[#EFE8DC]/70">{loadError}</p>
        <button
          type="button"
          onClick={loadStorefront}
          className="px-5 py-2.5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-sm font-semibold"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] transition-colors">
      <Navbar
        logoUrl={settings.logo_url ?? ''}
        announcement={lang === 'ar' ? settings.announcement_ar : settings.announcement_en}
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onLogoClick={handleLogoClick}
        onNavigate={navigateTo}
        categories={storefront.categories}
        onSelectCategory={setSelectedCategory}
        user={customerUser}
        cartCount={totalCartCount}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenAuth={() => {
          setAuthInitialTab(customerUser ? 'login' : 'register');
          setAuthModalOpen(true);
        }}
        onOpenCart={() => {
          if (!customerToken) {
            showToast(t.registerRequiredToast);
            setAuthInitialTab('register');
            setAuthModalOpen(true);
            return;
          }
          setCartDrawerOpen(true);
        }}
      />

      {toastMessage && (
        <div className="fixed top-20 start-1/2 -translate-x-1/2 z-50 bg-[#111111] text-[#FAF7F2] border border-[#C6A15B] px-5 py-2.5 rounded-xl text-xs font-semibold shadow-xl">
          {toastMessage}
        </div>
      )}

      <main className="flex-1">
        {/* Framed Boutique Hero Banner with 5-Image Automatic Crossfade */}
        <section id="hero" className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-6">
          <div className="relative h-[400px] sm:h-[540px] w-full overflow-hidden rounded-2xl bg-[#111111] shadow-md border border-[#E2D7C5]/60 dark:border-white/10">
            {heroSlides.map((slide, idx) => (
              <div
                key={slide.image + idx}
                className={`absolute inset-0 transition-opacity duration-1000 ${
                  idx === heroIndex ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
              >
                <img
                  src={slide.image}
                  alt={slide.title_ar}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/20" />
              </div>
            ))}

            {heroSlides[heroIndex] && (
              <div className="relative z-20 h-full px-6 sm:px-10 flex flex-col justify-end pb-8 sm:pb-12">
                <div className="max-w-xl space-y-3">
                  <p className="text-xs font-semibold tracking-wider text-[#C6A15B]">
                    {settings.store_name} · {settings.location_ar}
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#FAF7F2] leading-tight text-balance">
                    {heroSlides[heroIndex].title_ar}
                  </h1>
                  <p className="text-xs sm:text-base text-[#EFE8DC] leading-relaxed">
                    {heroSlides[heroIndex].subtitle_ar}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(heroSlides[heroIndex].category_slug || 'all');
                        navigateTo('shop');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#9E2A2B] text-white font-bold text-xs sm:text-sm hover:bg-[#7D1F20] transition-colors shadow-sm"
                    >
                      {heroSlides[heroIndex].cta_ar}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('categories')}
                      className="px-5 py-2.5 rounded-xl bg-black/40 border border-[#C6A15B]/70 text-[#FAF7F2] text-xs sm:text-sm font-medium hover:bg-[#C6A15B] hover:text-[#111111] transition-colors"
                    >
                      {t.browseCategories}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Categories Showcase */}
        <section id="categories" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#A6823F] dark:text-[#C6A15B]">{t.categoriesKicker}</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-[#FAF7F2] mt-1">
                {t.categoriesTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                navigateTo('shop');
              }}
              className="text-xs font-semibold text-[#3B2B20] dark:text-[#C6A15B] border-b border-[#C6A15B] pb-0.5 hover:text-[#111111] dark:hover:text-white"
            >
              {t.viewAll}
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {storefront.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  navigateTo('shop');
                }}
                className="group text-start bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-xl overflow-hidden hover:border-[#C6A15B] transition-all"
              >
                <div className="aspect-[4/3] bg-[#EFE8DC] dark:bg-[#111111] overflow-hidden">
                  <img
                    src={cat.image_url}
                    alt={cat.name_ar}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3">
                  <h3 className="font-display text-base font-bold text-[#111111] dark:text-[#FAF7F2]">
                    {lang === 'ar' ? cat.name_ar : cat.name_en || cat.name_ar}
                  </h3>
                  <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65 line-clamp-1 mt-0.5">
                    {cat.description_ar}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Main Interactive Catalog & Latest Products */}
        <section id="shop" className="py-14 px-4 sm:px-6 max-w-7xl mx-auto border-t border-[#E2D7C5] dark:border-white/10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold text-[#A6823F] dark:text-[#C6A15B]">{t.shopKicker}</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-[#FAF7F2] mt-1">
                {t.shopTitle}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFE8DC] dark:bg-[#1E1C1A] rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  selectedCategory === 'all'
                    ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111]'
                    : 'text-[#3B2B20] dark:text-[#EFE8DC] hover:text-[#111111] dark:hover:text-white'
                }`}
              >
                {t.allFilter}
              </button>
              {storefront.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    selectedCategory === cat.slug
                      ? 'bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111]'
                      : 'text-[#3B2B20] dark:text-[#EFE8DC] hover:text-[#111111] dark:hover:text-white'
                  }`}
                >
                  {lang === 'ar' ? cat.name_ar : cat.name_en || cat.name_ar}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedCategory('offers')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  selectedCategory === 'offers'
                    ? 'bg-[#C6A15B] text-[#111111]'
                    : 'text-[#A6823F] dark:text-[#C6A15B] hover:text-[#111111] dark:hover:text-white'
                }`}
              >
                {t.offersFilter}
              </button>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-2xl p-12 text-center space-y-3">
              <p className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2]">{t.emptyTitle}</p>
              <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70">{t.emptyDesc}</p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="px-5 py-2.5 rounded-xl bg-[#111111] dark:bg-[#C6A15B] text-[#FAF7F2] dark:text-[#111111] text-xs font-semibold"
              >
                {t.viewAll}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  currency={currency}
                  lang={lang}
                  onSelect={setActiveProduct}
                  onQuickAdd={(p) => handleAddToCart(p, p.sizes[0] ?? 'M', p.colors[0] ?? '', 1, false)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Bestsellers & Special Offers Split Band */}
        {(bestsellerProducts.length > 0 || offerProducts.length > 0) && (
          <section className="py-14 px-4 sm:px-6 bg-[#111111] dark:bg-[#0B0A09] text-[#FAF7F2] border-y border-white/10">
            <div className="max-w-7xl mx-auto space-y-12">
              {bestsellerProducts.length > 0 && (
                <div>
                  <div className="flex items-end justify-between gap-4 mb-6">
                    <div>
                      <p className="text-xs font-semibold text-[#C6A15B]">{t.bestsellersKicker}</p>
                      <h2 className="font-display text-3xl font-bold text-[#FAF7F2] mt-1">{t.bestsellersTitle}</h2>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {bestsellerProducts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setActiveProduct(p)}
                        className="text-start bg-[#1E1C1A] border border-white/10 rounded-xl overflow-hidden hover:border-[#C6A15B] transition-colors flex items-center gap-4 p-3"
                      >
                        <img
                          src={p.images[0] || ''}
                          alt={p.name_ar}
                          referrerPolicy="no-referrer"
                          className="h-20 w-24 rounded-lg object-cover shrink-0 bg-[#3B2B20]"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] text-[#C6A15B]">{p.category_name_ar}</p>
                          <h3 className="font-display text-lg font-bold text-[#FAF7F2] line-clamp-1">{p.name_ar}</h3>
                          <p className="text-xs font-bold tabular-nums text-[#EFE8DC] mt-1">
                            {formatCurrency(p.discount_price ?? p.price, currency)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {offerProducts.length > 0 && (
                <div className="pt-8 border-t border-white/10">
                  <div className="flex items-end justify-between gap-4 mb-6">
                    <div>
                      <p className="text-xs font-semibold text-[#C6A15B]">{t.offersKicker}</p>
                      <h2 className="font-display text-3xl font-bold text-[#FAF7F2] mt-1">{t.offersTitle}</h2>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {offerProducts.slice(0, 3).map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        currency={currency}
                        lang={lang}
                        onSelect={setActiveProduct}
                        onQuickAdd={(prod) =>
                          handleAddToCart(prod, prod.sizes[0] ?? 'M', prod.colors[0] ?? '', 1, false)
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Store Features & About */}
        <section id="about" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-[#A6823F] dark:text-[#C6A15B]">{t.aboutKicker}</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#111111] dark:text-[#FAF7F2]">
                {settings.about_title_ar || 'حكاية وَقَــــار'}
              </h2>
              <p className="text-sm text-[#3B2B20] dark:text-[#EFE8DC]/85 leading-relaxed">{settings.about_body_ar}</p>
              <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65 leading-relaxed border-t border-[#E2D7C5] dark:border-white/10 pt-3">
                {settings.policies_ar}
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: Award,
                  title: 'جودة الأقمشة والخياطة',
                  desc: 'خامات يابانية وسويسرية وإنجليزية منتقاة بعناية لتدوم طويلاً بمظهر أنيق.',
                },
                {
                  icon: Sparkles,
                  title: 'أناقة التصميم السعودي',
                  desc: 'قصات كلاسيكية وعصرية تبرز الوقار والهيبة في المناسبات الرسمية واليومية.',
                },
                {
                  icon: Truck,
                  title: 'التوصيل لجميع محافظات اليمن',
                  desc: settings.delivery_info_ar,
                },
                {
                  icon: ShieldCheck,
                  title: 'سهولة الطلب وخدمة العملاء',
                  desc: 'حفظ فوري للطلبات، متابعة مراحل الشحن، ودعم مباشر عبر واتساب.',
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-xl p-5 space-y-2"
                  >
                    <Icon className="h-5 w-5 text-[#C6A15B]" />
                    <h3 className="font-display text-xl font-bold text-[#111111] dark:text-[#FAF7F2]">{feat.title}</h3>
                    <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 leading-relaxed">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {latestProducts.length > 0 && (
            <div className="mt-10 pt-8 border-t border-[#E2D7C5] dark:border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">
              <span>المقر الرئيسي: {settings.location_ar}</span>
              <span>التوصيل متاح إلى {storefront.governorates.length} محافظة يمنية</span>
              <span>كود خصم نشط: {storefront.discounts[0]?.code ?? 'WAQAR10'}</span>
            </div>
          )}
        </section>

        {/* Order Tracking */}
        <OrderTrackingSection
          initialOrder={trackedOrder}
          token={customerToken}
          currency={currency}
          lang={lang}
        />

        {/* Contact & Social Channels */}
        <section id="contact" className="py-16 px-4 sm:px-6 max-w-7xl mx-auto">
          <div className="bg-[#111111] dark:bg-[#1E1C1A] border border-white/10 text-[#FAF7F2] rounded-2xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[#C6A15B]">{t.contactKicker}</p>
              <h2 className="font-display text-3xl font-bold">{t.contactTitle}</h2>
              <div className="space-y-2 text-sm text-[#EFE8DC]">
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#C6A15B]" />
                  <span>{settings.location_ar}</span>
                </p>
                <p className="flex items-center gap-2 tabular-nums">
                  <Phone className="h-4 w-4 text-[#C6A15B]" />
                  <span dir="ltr">
                    {formatYemenDisplayPhone(settings.phone_primary)} ·{' '}
                    {formatYemenDisplayPhone(settings.phone_secondary)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-4">
              <div className="flex items-center gap-3">
                <a
                  href={settings.whatsapp_primary}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="h-12 w-12 rounded-full bg-neutral-700 text-neutral-200 flex items-center justify-center hover:bg-[#25D366] hover:text-white transition-colors"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                    <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.11c-.24.68-1.42 1.3-1.97 1.38-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.18-.31.4-.45.54-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.48.13.66-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.4z" />
                  </svg>
                </a>

                <a
                  href={settings.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="h-12 w-12 rounded-full bg-neutral-700 text-neutral-200 flex items-center justify-center hover:bg-gradient-to-tr hover:from-[#F58529] hover:via-[#DD2A7B] hover:to-[#8134AF] hover:text-white transition-colors"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                    <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" />
                  </svg>
                </a>

                <a
                  href={settings.facebook_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="h-12 w-12 rounded-full bg-neutral-700 text-neutral-200 flex items-center justify-center hover:bg-[#1877F2] hover:text-white transition-colors"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                    <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
                  </svg>
                </a>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <a
                  href={settings.whatsapp_secondary}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="px-3.5 py-2 rounded-lg border border-white/20 hover:border-[#C6A15B] text-[#EFE8DC] tabular-nums"
                >
                  +967 734743771
                </a>
                <a
                  href={settings.whatsapp_group}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-lg bg-[#C6A15B] text-[#111111] font-semibold hover:bg-[#A6823F] hover:text-white"
                >
                  انضم لمجموعة العملاء
                </a>
              </div>
            </div>
          </div>
        </section>
        {/* Verified Customer Reviews Strip */}
        {storefront.products.length >= 3 && (
          <section className="py-12 px-4 sm:px-6 max-w-7xl mx-auto border-t border-[#E2D7C5] dark:border-white/10">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs font-semibold text-[#A6823F] dark:text-[#C6A15B]">تجارب عملائنا في اليمن</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111111] dark:text-[#FAF7F2] mt-1">
                  آراء العملاء الموثقة
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  author: 'علي المنصور — تعز',
                  quote: 'خامة القماش الياباني فاخرة جداً وثباتها ممتاز طوال اليوم، والتوصيل وصل في الموعد المحدد.',
                  product: storefront.products[0],
                },
                {
                  author: 'سالم باوزير — حضرموت',
                  quote: 'بشت الشيوخ بتطريز الزري الذهبي فخم في المجالس والمناسبات، تغليف أنيق وجودة عالية.',
                  product: storefront.products[1],
                },
                {
                  author: 'عبدالله الحميري — صنعاء',
                  quote: 'قماش ربع وقفة بارد ومريح في اللبس وخياطة متقنة، تعامل راقٍ عبر الواتساب.',
                  product: storefront.products[3] ?? storefront.products[2],
                },
              ].map((rev) => (
                <div
                  key={rev.author}
                  className="bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111111] dark:text-[#FAF7F2]">{rev.author}</span>
                      <span className="text-[11px] font-semibold text-[#A6823F] dark:text-[#C6A15B]">موثق ✓</span>
                    </div>
                    <p className="text-[#C6A15B] text-sm tracking-widest" aria-label="تقييم 5 نجوم">
                      ★★★★★
                    </p>
                    <p className="text-xs text-[#3B2B20] dark:text-[#EFE8DC]/85 leading-relaxed">{rev.quote}</p>
                  </div>

                  {rev.product && (
                    <button
                      type="button"
                      onClick={() => setActiveProduct(rev.product)}
                      className="pt-3 border-t border-[#EFE8DC] dark:border-white/10 flex items-center gap-3 text-start hover:opacity-85 transition-opacity"
                    >
                      <img
                        src={rev.product.images[0] || ''}
                        alt={rev.product.name_ar}
                        referrerPolicy="no-referrer"
                        className="h-11 w-14 rounded-lg object-cover bg-[#EFE8DC] shrink-0"
                      />
                      <span className="text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] line-clamp-1">
                        {rev.product.name_ar}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="bg-[#1A1918] text-[#EFE8DC] border-t border-[#C6A15B]/30 py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-white/10 text-xs">
            <div className="space-y-2">
              <p className="font-display text-xl font-bold text-[#FAF7F2]">وَقَــــار | WAQAR ⚜️</p>
              <p className="text-[#EFE8DC]/75 leading-relaxed">
                متجر متخصص في الأزياء الرجالية السعودية الفاخرة · تعز – الجمهورية اليمنية · توصيل لجميع المحافظات.
              </p>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-[#C6A15B]">روابط مهمة</p>
              <div className="flex flex-col items-start gap-1.5 text-[#EFE8DC]/80">
                <button type="button" onClick={() => navigateTo('about')} className="hover:text-[#C6A15B]">
                  سياسة الاستخدام والخصوصية
                </button>
                <button type="button" onClick={() => navigateTo('about')} className="hover:text-[#C6A15B]">
                  سياسة الاستبدال والاسترجاع
                </button>
                <button type="button" onClick={() => navigateTo('tracking')} className="hover:text-[#C6A15B]">
                  {t.navTracking}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-[#C6A15B]">بيانات المتجر والتوصيل</p>
              <p className="text-[#EFE8DC]/80">
                {settings.location_ar} · الدفع عند الاستلام متاح لجميع المحافظات
              </p>
              <p className="tabular-nums text-[#EFE8DC]/80" dir="ltr">
                {formatYemenDisplayPhone(settings.phone_primary)} · {formatYemenDisplayPhone(settings.phone_secondary)}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#EFE8DC]/65">
            <span>© {new Date().getFullYear()} وَقَــــار للأزياء الرجالية — جميع الحقوق محفوظة</span>
            <span>تعز · صنعاء · عدن · إب · حضرموت وجميع محافظات اليمن</span>
          </div>
        </div>
      </footer>

      <CustomerWidget whatsappUrl={settings.whatsapp_primary || 'https://wa.me/967775959064'} />

      <ProductModal
        product={activeProduct}
        currency={currency}
        lang={lang}
        onClose={() => setActiveProduct(null)}
        onSelectRelated={setActiveProduct}
        onAddToCart={handleAddToCart}
      />

      <AuthModal
        open={authModalOpen}
        initialTab={authInitialTab}
        onClose={() => setAuthModalOpen(false)}
        user={customerUser}
        token={customerToken}
        oauth={storefront.oauth}
        currency={currency}
        onAuthSuccess={(tok, usr) => {
          setCustomerToken(tok);
          setCustomerUser(usr);
          loadCart(tok);
          showToast(`أهلاً بك ${usr.first_name}`);
        }}
        onLogout={async () => {
          if (customerToken) {
            await apiRequest('/api/auth/logout', { method: 'POST', token: customerToken }).catch(() => {});
          }
          setCustomerToken(null);
          setCustomerUser(null);
          setCartItems([]);
          setAuthModalOpen(false);
        }}
        onSelectOrderToTrack={(ord) => {
          setTrackedOrder(ord);
          navigateTo('tracking');
        }}
      />

      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        items={cartItems}
        currency={currency}
        lang={lang}
        promoCode={promoCode}
        onPromoCodeChange={setPromoCode}
        activeDiscounts={storefront.discounts}
        onUpdateQty={async (cartItemId, nextQty) => {
          if (!customerToken) return;
          await apiRequest(`/api/cart/${cartItemId}`, {
            method: 'PATCH',
            token: customerToken,
            body: { quantity: nextQty },
          });
          loadCart(customerToken);
        }}
        onRemoveItem={async (cartItemId) => {
          if (!customerToken) return;
          await apiRequest(`/api/cart/${cartItemId}`, {
            method: 'DELETE',
            token: customerToken,
          });
          loadCart(customerToken);
        }}
        onProceedCheckout={() => {
          setCartDrawerOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        onClose={() => {
          setCheckoutOpen(false);
          if (trackedOrder) {
            navigateTo('tracking');
          }
        }}
        user={customerUser}
        token={customerToken}
        items={cartItems}
        governorates={storefront.governorates}
        promoCode={promoCode}
        activeDiscounts={storefront.discounts}
        currency={currency}
        onOrderConfirmed={(ord) => {
          setTrackedOrder(ord);
          setCartItems([]);
          loadStorefront();
        }}
      />

      <AdminPortal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        onStorefrontRefresh={loadStorefront}
      />
    </div>
  );
}
