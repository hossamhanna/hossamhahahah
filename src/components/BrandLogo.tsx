import { useState } from 'react';

interface BrandLogoProps {
  logoUrl: string;
  onLogoClick: () => void;
  variant?: 'light' | 'dark';
}

export function BrandLogo({ logoUrl, onLogoClick, variant = 'light' }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);
  const [pulse, setPulse] = useState(false);

  const handleClick = () => {
    setPulse(true);
    window.setTimeout(() => setPulse(false), 220);
    onLogoClick();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="وَقَــــار WAQAR — العودة للرئيسية"
      className={`group flex items-center gap-3 shrink-0 rounded-lg py-1 px-1.5 transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-[#C6A15B] ${
        pulse ? 'scale-95' : 'hover:scale-[1.01] active:scale-95'
      }`}
    >
      <div className="waqar-logo-shine relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#C6A15B]/70 bg-[#111111] shadow-[0_0_16px_rgba(198,161,91,0.35)]">
        {!imgError && logoUrl ? (
          <img
            src={logoUrl}
            alt="شعار متجر وَقَــــار"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#111111] text-[#C6A15B] font-display text-lg font-bold">
            و
          </div>
        )}
      </div>
      <div className="flex flex-col items-start leading-none whitespace-nowrap">
        <span
          className={`font-display text-lg sm:text-xl font-bold tracking-wide ${
            variant === 'dark' ? 'text-[#FAF7F2]' : 'text-[#111111] dark:text-[#FAF7F2]'
          }`}
        >
          وَقَــــار <span className="text-[#C6A15B] font-semibold text-base">WAQAR</span>
        </span>
      </div>
    </button>
  );
}
