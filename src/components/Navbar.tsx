import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useState } from 'react';
import type { CustomerUser, Lang } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface NavbarProps {
  logoUrl: string;
  announcement: string;
  lang: Lang;
  onToggleLang: () => void;
  onLogoClick: () => void;
  onNavigate: (sectionId: string) => void;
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
  onToggleLang,
  onLogoClick,
  onNavigate,
  user,
  cartCount,
  searchQuery,
  onSearchChange,
  onOpenAuth,
  onOpenCart,
}: NavbarProps) {
  const [bannerOpen, setBannerOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems =
    lang === 'ar'
      ? [
          { id: 'hero', label: 'الرئيسية' },
          { id: 'shop', label: 'المتجر' },
          { id: 'categories', label: 'التصنيفات' },
          { id: 'tracking', label: 'تتبع الطلب' },
          { id: 'about', label: 'من نحن' },
          { id: 'contact', label: 'تواصل معنا' },
        ]
      : [
          { id: 'hero', label: 'Home' },
          { id: 'shop', label: 'Shop' },
          { id: 'categories', label: 'Categories' },
          { id: 'tracking', label: 'Track Order' },
          { id: 'about', label: 'About' },
          { id: 'contact', label: 'Contact' },
        ];

  const handleNavClick = (id: string) => {
    setMobileMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E2D7C5]">
      {bannerOpen && announcement && (
        <div className="bg-[#111111] text-[#FAF7F2] text-xs px-4 py-1.5 flex items-center justify-between gap-4">
          <div className="w-5 shrink-0 hidden sm:block" />
          <p className="truncate text-center font-medium text-[#EFE8DC]">{announcement}</p>
          <button
            type="button"
            onClick={() => setBannerOpen(false)}
            aria-label="إغلاق شريط الإعلان"
            className="text-[#C6A15B] hover:text-white transition-colors shrink-0 p-0.5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 lg:gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="فتح القائمة"
            className="lg:hidden p-2 -ms-2 text-[#111111] hover:text-[#A6823F] transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo logoUrl={logoUrl} onLogoClick={onLogoClick} />
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#3B2B20]">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className="whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#C6A15B] hover:text-[#111111] transition-colors"
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div className="hidden md:flex items-center relative w-48 xl:w-56">
            <Search className="h-4 w-4 text-[#6B5B4E] absolute start-3 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (e.target.value.trim().length > 0) {
                  onNavigate('shop');
                }
              }}
              placeholder={lang === 'ar' ? 'ابحث عن ثوب، بشت، شماغ...' : 'Search menswear...'}
              className="w-full ps-9 pe-3 py-1.5 text-xs bg-[#EFE8DC]/70 border border-[#E2D7C5] rounded-lg text-[#111111] placeholder:text-[#6B5B4E] focus:outline-none focus:border-[#C6A15B]"
            />
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="px-2.5 py-1.5 text-xs font-medium text-[#3B2B20] hover:text-[#111111] border border-[#E2D7C5] rounded-lg whitespace-nowrap shrink-0"
          >
            {lang === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button
            type="button"
            onClick={onOpenAuth}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111111] hover:text-[#A6823F] border border-[#E2D7C5] rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            <User className="h-4 w-4 text-[#C6A15B]" />
            <span className="hidden sm:inline max-w-[90px] truncate">
              {user ? user.first_name : lang === 'ar' ? 'حسابي' : 'Account'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#111111] text-[#FAF7F2] hover:bg-[#3B2B20] rounded-lg whitespace-nowrap shrink-0 transition-colors"
          >
            <ShoppingBag className="h-4 w-4 text-[#C6A15B]" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'السلة' : 'Bag'}</span>
            <span className="tabular-nums font-bold text-[#C6A15B]">{cartCount}</span>
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="md:hidden px-4 pb-2.5">
        <div className="relative">
          <Search className="h-4 w-4 text-[#6B5B4E] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (e.target.value.trim().length > 0) {
                onNavigate('shop');
              }
            }}
            placeholder={lang === 'ar' ? 'ابحث في تشكيلة وَقَــــار...' : 'Search WAQAR collection...'}
            className="w-full ps-9 pe-3 py-2 text-xs bg-[#EFE8DC]/70 border border-[#E2D7C5] rounded-lg text-[#111111] placeholder:text-[#6B5B4E] focus:outline-none focus:border-[#C6A15B]"
          />
        </div>
      </div>

      {/* Mobile Side Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[82vw] h-full bg-[#FAF7F2] border-e border-[#E2D7C5] p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E2D7C5]">
                <span className="font-display text-xl font-bold text-[#111111]">
                  وَقَــــار <span className="text-[#C6A15B]">WAQAR</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="p-1.5 text-[#3B2B20]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-3">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className="text-start py-2.5 px-2 text-base font-medium text-[#111111] hover:text-[#A6823F] border-b border-[#EFE8DC]"
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
            <div className="pt-4 border-t border-[#E2D7C5] text-xs text-[#6B5B4E] space-y-1">
              <p>تعز – الجمهورية اليمنية</p>
              <p className="tabular-nums">775959064 · 734743771</p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
