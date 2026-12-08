import { MessageCircle, X } from 'lucide-react';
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
        <div className="pointer-events-auto max-w-[260px] bg-white border border-[#E2D7C5] rounded-2xl p-3.5 shadow-lg text-xs text-[#111111]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-bold text-[#111111]">خدمة عملاء وَقَــــار</p>
              <p className="text-[#6B5B4E] mt-1 leading-relaxed">
                أهلاً بك! يسعدنا مساعدتك في اختيار المقاس أو الاستفسار عن التوصيل لمحافظتك.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDismissed(true);
                setGreetingVisible(false);
              }}
              aria-label="إغلاق رسالة الترحيب"
              className="p-1 text-[#6B5B4E] hover:text-[#111111]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#128C7E] hover:underline"
          >
            تحدث معنا عبر واتساب
          </a>
        </div>
      )}

      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="التواصل الفوري عبر واتساب"
        className="pointer-events-auto h-12 w-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-[#111111]"
      >
        <MessageCircle className="h-6 w-6" />
      </a>
    </div>
  );
}
