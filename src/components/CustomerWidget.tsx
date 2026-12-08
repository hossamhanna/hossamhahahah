import { MessageCircle, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CustomerWidgetProps {
  whatsappUrl: string;
}

export function CustomerWidget({ whatsappUrl }: CustomerWidgetProps) {
  const [greetingVisible, setGreetingVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Respect >= 10s dwell rule before showing non-intrusive customer service greeting
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!dismissed) {
        setGreetingVisible(true);
      }
    }, 10500);
    return () => window.clearTimeout(timer);
  }, [dismissed]);

  return (
    <div className="fixed bottom-4 start-4 z-30 flex flex-col items-start gap-2.5 pointer-events-none">
      {greetingVisible && !dismissed && (
        <div className="pointer-events-auto max-w-[275px] bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-2xl p-3.5 shadow-xl text-xs text-[#111111] dark:text-[#FAF7F2]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-[#128C7E]/15 text-[#128C7E] dark:text-[#25D366] flex items-center justify-center shrink-0">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-[#111111] dark:text-[#FAF7F2] leading-snug">
                👋 يا هلا فيك! كيف نقدر نساعدك؟
              </p>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-[11px] font-bold text-[#128C7E] dark:text-[#25D366] hover:underline"
              >
                تواصل مع خدمة عملاء وَقَــــار
              </a>
            </div>
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                setGreetingVisible(false);
              }}
              aria-label="إغلاق رسالة الترحيب"
              className="p-1 text-[#6B5B4E] dark:text-[#EFE8DC]/70 hover:text-[#111111] dark:hover:text-white self-start"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="واتساب"
        className="pointer-events-auto relative h-13 w-13 rounded-full bg-[#25D366] text-white shadow-xl flex items-center justify-center hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-[#111111]"
      >
        <MessageCircle className="h-6 w-6" />
      </a>
    </div>
  );
}
