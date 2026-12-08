import { ChevronLeft, ChevronRight, Menu, Moon, Search, ShoppingBag, Sun, User, X } from 'lucide-react';
import { useState } from 'react';
import { UI_COPY } from '../lib/i18n.ts';
import type { Category, CustomerUser, Lang, ThemeMode } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface NavbarProps {
  logoUrl: string;
  announcement: string;
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onLogoClick: () => void;
  onNavigate: (sectionId: string) => void;
  categories: Category[];
  onSelectCategory: (slug: string) => void;
  user: CustomerUser | null;
  cartCount: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onOpenAuth: () => void;
  onOpenCart: () => void;
}

export function Navbar({
  logoUrl,
  announcement,
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  onLogoClick,
  onNavigate,
  categories,
  onSelectCategory,
  user,
  cartCount,
  searchQuery,
  onSearchChange,
  onOpenAuth,
  onOpenCart,
}: NavbarProps) {
  const [bannerOpen, setBannerOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const t = UI_COPY[lang];
  const ChevronDir = lang === 'ar' ? ChevronLeft : ChevronRight;

  const navItems = [
    { id: 'hero', label: t.navHome },
    { id: 'shop', label: t.navShop },
    { id: 'categories', label: t.navCategories },
    { id: 'tracking', label: t.navTracking },
    { id: 'about', label: t.navAbout },
    { id: 'contact', label: t.navContact },
  ];

  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    onNavigate(id);
  };

  const handleCategoryJump = (slug: string) => {
    setMobileMenuOpen(false);
    onSelectCategory(slug);
    onNavigate('shop');
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-[#111111]/95 backdrop-blur-md border-b border-[#E2D7C5] dark:border-white/10 transition-colors">
      {/* Top Metallic Gold Announcement Strip */}
      {bannerOpen && announcement && (
        <div className="bg-[#A89158] dark:bg-[#8E7742] text-white text-xs px-4 py-1.5 flex items-center justify-between gap-3">
          <div className="w-5 shrink-0 hidden sm:block" />
          <p className="truncate text-center font-medium tracking-wide">{announcement}</p>
          <button
            type="button"
            onClick={() => setBannerOpen(false)}
            aria-label="إغلاق شريط الإعلان"
            className="text-white/90 hover:text-white transition-colors shrink-0 p-0.5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Utility Row: Language/Currency + Search Bar (matching clean boutique mobile header) */}
      <div className="md:hidden px-4 pt-2.5 pb-1.5 flex items-center gap-2 border-b border-[#EFE8DC] dark:border-white/10">
        <select
          aria-label="اللغة"
          value={lang}
          onChange={(e) => onChangeLang(e.target.value as Lang)}
          className="px-2.5 py-2 text-xs font-semibold bg-[#FAF7F2] dark:bg-[#1E1C1A] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-full focus:outline-none focus:border-[#C6A15B] shrink-0"
        >
          <option value="ar">العربية | ر.س</option>
          <option value="en">EN | SAR</option>
          <option value="fr">FR | SAR</option>
        </select>

        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#6B5B4E] dark:text-[#EFE8DC]/60 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (e.target.value.trim().length > 0) {
                onNavigate('shop');
              }
            }}
            placeholder={t.searchPlaceholder}
            className="w-full ps-9 pe-3 py-2 text-xs bg-[#F5F2EC] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-full text-[#111111] dark:text-[#FAF7F2] placeholder:text-[#6B5B4E] dark:placeholder:text-[#EFE8DC]/50 focus:outline-none focus:border-[#C6A15B]"
          />
        </div>
      </div>

      {/* Main Header Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="فتح القائمة"
            className="lg:hidden p-2 -ms-1.5 text-[#A89158] hover:text-[#111111] dark:hover:text-white transition-colors"
          >
            <Menu className="h-6 w-6" />
          </button>
          <BrandLogo logoUrl={logoUrl} onLogoClick={onLogoClick} />
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#3B2B20] dark:text-[#EFE8DC]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className="whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C6A15B] hover:text-[#111111] dark:hover:text-white transition-colors"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center relative w-48 xl:w-56">
            <Search className="h-4 w-4 text-[#6B5B4E] dark:text-[#EFE8DC]/60 absolute start-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (e.target.value.trim().length > 0) {
                  onNavigate('shop');
                }
              }}
              placeholder={t.searchPlaceholder}
              className="w-full ps-9 pe-3 py-1.5 text-xs bg-[#F5F2EC] dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-full text-[#111111] dark:text-[#FAF7F2] placeholder:text-[#6B5B4E] dark:placeholder:text-[#EFE8DC]/50 focus:outline-none focus:border-[#C6A15B]"
            />
          </div>

          <select
            aria-label="اللغة"
            value={lang}
            onChange={(e) => onChangeLang(e.target.value as Lang)}
            className="hidden md:block px-2.5 py-1.5 text-xs font-semibold bg-[#FAF7F2] dark:bg-[#1E1C1A] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-full focus:outline-none focus:border-[#C6A15B] cursor-pointer"
          >
            <option value="ar">العربية</option>
            <option value="en">EN</option>
            <option value="fr">FR</option>
          </select>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
            className="h-9 w-9 flex items-center justify-center rounded-full border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#1E1C1A] text-[#111111] dark:text-[#C6A15B] hover:border-[#C6A15B] transition-colors shrink-0"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            aria-label={user ? user.first_name : 'حسابي'}
            className="relative h-9 w-9 flex items-center justify-center rounded-full border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#1E1C1A] text-[#3B2B20] dark:text-[#FAF7F2] hover:border-[#C6A15B] transition-colors shrink-0"
          >
            <User className="h-4 w-4 text-[#3B2B20] dark:text-[#C6A15B]" />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="سلة التسوق"
            className="relative h-9 w-9 flex items-center justify-center rounded-full border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#1E1C1A] text-[#111111] dark:text-[#FAF7F2] hover:border-[#C6A15B] transition-colors shrink-0"
          >
            <ShoppingBag className="h-4 w-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9E2A2B] text-white text-[10px] font-bold tabular-nums flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Boutique Mobile Slide-Out Drawer (matching clean category & navigation list) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/55" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex h-full max-w-[90vw]">
            <div className="w-72 sm:w-80 h-full bg-white dark:bg-[#111111] border-e border-[#E2D7C5] dark:border-white/15 overflow-y-auto flex flex-col justify-between shadow-2xl">
              <div>
                <div className="px-5 py-4 border-b border-[#EFE8DC] dark:border-white/10 flex items-center justify-between">
                  <span className="text-sm font-bold text-[#111111] dark:text-[#FAF7F2]">القائمة الرئيسية</span>
                  <span className="font-display text-sm font-bold text-[#C6A15B]">WAQAR</span>
                </div>

                <nav className="divide-y divide-[#EFE8DC] dark:divide-white/10">
                  <button
                    type="button"
                    onClick={() => handleCategoryJump('all')}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-[#111111] dark:text-[#FAF7F2] hover:bg-[#FAF7F2] dark:hover:bg-white/5"
                  >
                    <span>وصل حديثاً</span>
                    <ChevronDir className="h-4 w-4 text-[#6B5B4E]" />
                  </button>

                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryJump(cat.slug)}
                      className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-[#111111] dark:text-[#FAF7F2] hover:bg-[#FAF7F2] dark:hover:bg-white/5"
                    >
                      <span>{lang === 'ar' ? cat.name_ar : cat.name_en || cat.name_ar}</span>
                      <ChevronDir className="h-4 w-4 text-[#6B5B4E]" />
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleCategoryJump('offers')}
                    className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-[#9E2A2B] dark:text-[#C6A15B] hover:bg-[#FAF7F2] dark:hover:bg-white/5"
                  >
                    <span>العروض والباقات</span>
                    <ChevronDir className="h-4 w-4" />
                  </button>

                  {navItems
                    .filter((item) => ['tracking', 'about', 'contact'].includes(item.id))
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        className="w-full flex items-center justify-between px-5 py-3.5 text-sm font-medium text-[#3B2B20] dark:text-[#EFE8DC] hover:bg-[#FAF7F2] dark:hover:bg-white/5"
                      >
                        <span>{item.label}</span>
                        <ChevronDir className="h-4 w-4 text-[#6B5B4E]" />
                      </button>
                    ))}
                </nav>
              </div>

              <div className="p-5 border-t border-[#E2D7C5] dark:border-white/15 bg-[#FAF7F2] dark:bg-[#1E1C1A] text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 space-y-1">
                <p>تعز – الجمهورية اليمنية</p>
                <p className="tabular-nums" dir="ltr">
                  +967 775 959 064 · +967 734 743 771
                </p>
              </div>
            </div>

            {/* External Close Tab Strip */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="إغلاق القائمة"
              className="h-12 w-11 bg-[#C6A15B] text-[#111111] flex items-center justify-center shadow-lg hover:bg-[#A6823F] hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
