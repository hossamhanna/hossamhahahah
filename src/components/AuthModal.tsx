import { AlertCircle, CheckCircle2, Lock, LogOut, Mail, Package, User as UserIcon, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import type { CustomerUser, OAuthAvailability, OrderRecord } from '../types.ts';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'login' | 'register';
  onClose: () => void;
  user: CustomerUser | null;
  token: string | null;
  oauth: OAuthAvailability;
  currency: string;
  onAuthSuccess: (token: string, user: CustomerUser) => void;
  onLogout: () => void;
  onSelectOrderToTrack: (order: OrderRecord) => void;
}

type TabMode = 'login' | 'register' | 'forgot' | 'profile';

function formatYemenPhoneInput(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('967')) {
    return digits.slice(3, 12);
  }
  return digits.slice(0, 9);
}

function toFullYemenPhone(localDigits: string): string {
  const clean = formatYemenPhoneInput(localDigits);
  return clean ? `+967${clean}` : '';
}

export function AuthModal({
  open,
  initialTab = 'login',
  onClose,
  user,
  token,
  oauth,
  currency,
  onAuthSuccess,
  onLogout,
  onSelectOrderToTrack,
}: AuthModalProps) {
  const [mode, setMode] = useState<TabMode>(user ? 'profile' : initialTab);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');

  // Forgot/reset fields
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');

  // Profile & Orders
  const [profFirst, setProfFirst] = useState('');
  const [profLast, setProfLast] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profNewPass, setProfNewPass] = useState('');
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setNotice('');
    if (user) {
      setMode('profile');
      setProfFirst(user.first_name);
      setProfLast(user.last_name);
      setProfPhone(formatYemenPhoneInput(user.phone));
      setProfNewPass('');
      if (token) {
        apiRequest<{ orders: OrderRecord[] }>('/api/orders/my', { token })
          .then((res) => setMyOrders(res.orders))
          .catch(() => setMyOrders([]));
      }
    } else {
      setMode(initialTab);
    }
  }, [open, user, token, initialTab]);

  useEffect(() => {
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'waqar-oauth-success' && typeof event.data.token === 'string') {
        try {
          const me = await apiRequest<{ user: CustomerUser }>('/api/auth/me', {
            token: event.data.token,
          });
          onAuthSuccess(event.data.token, me.user);
          onClose();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'تعذر إتمام تسجيل الدخول الخارجي');
        }
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onAuthSuccess, onClose]);

  if (!open) return null;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: CustomerUser }>('/api/auth/login', {
        method: 'POST',
        body: { email: loginEmail, password: loginPassword },
      });
      onAuthSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل تسجيل الدخول');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (regPassword !== regConfirm) {
      setError('كلمتا المرور غير متطابقتين');
      return;
    }
    const fullPhone = toFullYemenPhone(regPhone);
    if (fullPhone.length < 12) {
      setError('يرجى إدخال رقم هاتف يمني صحيح بعد مفتاح الدولة +967');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: CustomerUser }>('/api/auth/register', {
        method: 'POST',
        body: {
          first_name: firstName,
          last_name: lastName,
          email: regEmail,
          phone: fullPhone,
          password: regPassword,
          confirm_password: regConfirm,
        },
      });
      onAuthSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء الحساب');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (resetStep === 'request') {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: resetEmail },
        });
        setNotice(res.message);
        setResetStep('verify');
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: { email: resetEmail, code: resetCode, new_password: resetNewPass },
        });
        setNotice(res.message);
        setMode('login');
        setResetStep('request');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء استعادة كلمة المرور');
    } finally {
      setBusy(false);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const res = await apiRequest<{ user: CustomerUser }>('/api/auth/profile', {
        method: 'PUT',
        token,
        body: {
          first_name: profFirst,
          last_name: profLast,
          phone: toFullYemenPhone(profPhone),
          new_password: profNewPass,
        },
      });
      onAuthSuccess(token, res.user);
      setProfNewPass('');
      setNotice('تم تحديث بيانات حسابك بنجاح');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث البيانات');
    } finally {
      setBusy(false);
    }
  };

  const handleOAuthClick = (provider: 'google' | 'facebook' | 'apple') => {
    setError('');
    setNotice('');
    if (!oauth[provider]) {
      setNotice('خدمة الربط الخارجي غير مفعلة على الخادم حالياً. يرجى استخدام البريد الإلكتروني.');
      return;
    }
    const popup = window.open(
      `/api/auth/oauth/${provider}/start`,
      `waqar_oauth_${provider}`,
      'width=520,height=640'
    );
    if (!popup) {
      window.location.assign(`/api/auth/oauth/${provider}/start`);
    }
  };

  const OAuthRow = (
    <div className="grid grid-cols-3 gap-2.5">
      <button
        type="button"
        aria-label="Apple"
        onClick={() => handleOAuthClick('apple')}
        className="h-11 rounded-xl border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] flex items-center justify-center hover:border-[#C6A15B] transition-colors"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
          <path d="M16.36 12.76c0-2.06 1.68-3.05 1.76-3.1-.96-1.4-2.46-1.6-2.99-1.62-1.26-.13-2.48.75-3.12.75-.65 0-1.63-.73-2.69-.71-1.37.02-2.65.8-3.35 2.02-1.44 2.5-.37 6.19 1.02 8.21.69.99 1.5 2.1 2.56 2.06 1.04-.04 1.43-.66 2.68-.66 1.25 0 1.61.66 2.69.64 1.11-.02 1.81-1 2.49-2 .79-1.15 1.11-2.27 1.13-2.33-.03-.01-2.18-.84-2.18-3.26zM14.3 6.72c.57-.69.96-1.64.85-2.6-.82.03-1.83.55-2.42 1.24-.52.61-.98 1.58-.86 2.51.92.07 1.86-.46 2.43-1.15z" />
        </svg>
      </button>

      <button
        type="button"
        aria-label="Facebook"
        onClick={() => handleOAuthClick('facebook')}
        className="h-11 rounded-xl border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111] text-[#1877F2] flex items-center justify-center hover:border-[#C6A15B] transition-colors"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
          <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
        </svg>
      </button>

      <button
        type="button"
        aria-label="Google"
        onClick={() => handleOAuthClick('google')}
        className="h-11 rounded-xl border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111] flex items-center justify-center hover:border-[#C6A15B] transition-colors"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5">
          <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
        </svg>
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-xs">
      <div className="relative w-full max-w-md max-h-[92vh] overflow-y-auto bg-white dark:bg-[#1E1C1A] border border-[#E2D7C5] dark:border-white/15 rounded-t-3xl sm:rounded-2xl p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق نافذة الحساب"
          className="absolute top-4 end-4 p-2 rounded-full border border-[#E2D7C5] dark:border-white/15 bg-[#FAF7F2] dark:bg-[#111111] text-[#9E2A2B] dark:text-[#FAF7F2] hover:border-[#C6A15B]"
        >
          <X className="h-4 w-4" />
        </button>

        {!user && (
          <div className="text-center mb-6">
            <div className="mx-auto mb-3 h-12 w-12 rounded-full border border-[#E2D7C5] dark:border-white/15 bg-[#FAF7F2] dark:bg-[#111111] flex items-center justify-center text-[#3B2B20] dark:text-[#C6A15B]">
              <UserIcon className="h-5 w-5" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#111111] dark:text-[#FAF7F2]">
              {mode === 'login'
                ? 'تسجيل الدخول'
                : mode === 'register'
                  ? 'إنشاء حساب جديد'
                  : 'استعادة كلمة المرور'}
            </h2>
            <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/70 mt-1">
              {mode === 'register'
                ? 'انضم إلى وَقَــــار لإضافة المنتجات وإتمام طلبك'
                : 'سجل دخولك لمتابعة سلتك وطلباتك'}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F5F2EC] dark:bg-[#111111]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#1E1C1A] text-[#111111] dark:text-[#FAF7F2] shadow-xs'
                    : 'text-[#6B5B4E] dark:text-[#EFE8DC]/70'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#1E1C1A] text-[#111111] dark:text-[#FAF7F2] shadow-xs'
                    : 'text-[#6B5B4E] dark:text-[#EFE8DC]/70'
                }`}
              >
                حساب جديد
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/50 dark:border-red-800 p-3 text-xs text-red-800 dark:text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#C6A15B]/50 bg-[#EFE8DC] dark:bg-[#111111] p-3 text-xs text-[#3B2B20] dark:text-[#EFE8DC]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#A6823F] dark:text-[#C6A15B]" />
            <span>{notice}</span>
          </div>
        )}

        {mode === 'login' && !user && (
          <div className="space-y-4">
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#6B5B4E] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="your@email.com"
                    className="w-full ps-10 pe-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">كلمة المرور</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-[#6B5B4E] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full ps-10 pe-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setNotice('');
                  }}
                  className="text-xs text-[#A6823F] dark:text-[#C6A15B] hover:underline"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#B5945B] text-white text-sm font-bold hover:bg-[#9E7D44] disabled:opacity-50 transition-colors"
              >
                {busy ? 'جاري التحقق...' : 'دخول'}
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-[#E2D7C5] dark:border-white/15" />
              <span className="px-3 text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/60">أو سجل دخولك من خلال</span>
              <div className="flex-1 border-t border-[#E2D7C5] dark:border-white/15" />
            </div>

            {OAuthRow}
          </div>
        )}

        {mode === 'register' && !user && (
          <div className="space-y-4">
            {OAuthRow}

            <div className="relative flex items-center">
              <div className="flex-1 border-t border-[#E2D7C5] dark:border-white/15" />
              <span className="px-3 text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/60">أو</span>
              <div className="flex-1 border-t border-[#E2D7C5] dark:border-white/15" />
            </div>

            <form onSubmit={handleRegister} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">الاسم الأول</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">اسم العائلة</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#6B5B4E] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full ps-10 pe-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                  رقم الهاتف (اليمن +967)
                </label>
                <div
                  className="flex items-center overflow-hidden rounded-xl border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111] focus-within:border-[#B5945B]"
                  dir="ltr"
                >
                  <span className="px-3 py-2 text-xs font-bold tabular-nums bg-[#F5F2EC] dark:bg-white/10 text-[#111111] dark:text-[#C6A15B] border-r border-[#E2D7C5] dark:border-white/15 shrink-0">
                    🇾🇪 +967
                  </span>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={9}
                    value={regPhone}
                    onChange={(e) => setRegPhone(formatYemenPhoneInput(e.target.value))}
                    placeholder="775959064"
                    className="w-full px-3 py-2 text-sm bg-transparent text-[#111111] dark:text-[#FAF7F2] tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">كلمة المرور</label>
                  <div className="relative">
                    <Lock className="h-3.5 w-3.5 text-[#6B5B4E] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full ps-8 pe-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                    تأكيد كلمة المرور
                  </label>
                  <div className="relative">
                    <Lock className="h-3.5 w-3.5 text-[#6B5B4E] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="••••••••"
                      className="w-full ps-8 pe-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl focus:outline-none focus:border-[#B5945B]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl bg-[#B5945B] text-white text-sm font-bold hover:bg-[#9E7D44] disabled:opacity-50 transition-colors"
              >
                {busy ? 'جاري إنشاء الحساب...' : 'إنشاء الحساب'}
              </button>
            </form>
          </div>
        )}

        {mode === 'forgot' && !user && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                البريد الإلكتروني المسجل
              </label>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
              />
            </div>
            {resetStep === 'verify' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">رمز الاستعادة</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] dark:text-[#FAF7F2] mb-1">
                    كلمة المرور الجديدة
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                  />
                </div>
              </>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-3 rounded-xl bg-[#B5945B] text-white text-sm font-bold"
              >
                {resetStep === 'request' ? 'إرسال رمز الاستعادة' : 'تعيين كلمة المرور'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="px-4 py-3 rounded-xl border border-[#E2D7C5] dark:border-white/15 text-xs font-semibold dark:text-[#FAF7F2]"
              >
                رجوع
              </button>
            </div>
          </form>
        )}

        {user && mode === 'profile' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2D7C5] dark:border-white/15">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-[#111111] text-[#C6A15B] flex items-center justify-center">
                  <UserIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#111111] dark:text-[#FAF7F2]">
                    {user.first_name} {user.last_name}
                  </h2>
                  <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج</span>
              </button>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-3">
              <h3 className="text-sm font-bold text-[#111111] dark:text-[#FAF7F2]">تعديل معلومات الحساب</h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={profFirst}
                  onChange={(e) => setProfFirst(e.target.value)}
                  placeholder="الاسم الأول"
                  className="px-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                />
                <input
                  type="text"
                  required
                  value={profLast}
                  onChange={(e) => setProfLast(e.target.value)}
                  placeholder="اسم العائلة"
                  className="px-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
                />
              </div>
              <div className="flex items-center overflow-hidden rounded-xl border border-[#E2D7C5] dark:border-white/15 bg-white dark:bg-[#111111]" dir="ltr">
                <span className="px-3 py-2 text-xs font-bold tabular-nums bg-[#EFE8DC] dark:bg-white/10 text-[#111111] dark:text-[#C6A15B] border-r border-[#E2D7C5] dark:border-white/15 shrink-0">
                  🇾🇪 +967
                </span>
                <input
                  type="tel"
                  required
                  inputMode="numeric"
                  maxLength={9}
                  value={profPhone}
                  onChange={(e) => setProfPhone(formatYemenPhoneInput(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-transparent text-[#111111] dark:text-[#FAF7F2] tabular-nums focus:outline-none"
                />
              </div>
              <input
                type="password"
                minLength={8}
                value={profNewPass}
                onChange={(e) => setProfNewPass(e.target.value)}
                placeholder="كلمة مرور جديدة (اختياري)"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#111111] text-[#111111] dark:text-[#FAF7F2] border border-[#E2D7C5] dark:border-white/15 rounded-xl"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-[#B5945B] text-white text-xs font-bold"
              >
                حفظ التغييرات
              </button>
            </form>

            <div className="pt-4 border-t border-[#E2D7C5] dark:border-white/15">
              <h3 className="text-sm font-bold text-[#111111] dark:text-[#FAF7F2] mb-3 flex items-center gap-2">
                <Package className="h-4 w-4 text-[#C6A15B]" />
                <span>طلباتي السابقة ({myOrders.length})</span>
              </h3>
              {myOrders.length === 0 ? (
                <p className="text-xs text-[#6B5B4E] dark:text-[#EFE8DC]/65">لا توجد طلبات مسجلة حتى الآن.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {myOrders.map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        onSelectOrderToTrack(ord);
                        onClose();
                      }}
                      className="w-full text-start p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#111111] border border-[#E2D7C5] dark:border-white/15 hover:border-[#C6A15B] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold tabular-nums text-[#111111] dark:text-[#FAF7F2]">
                          {ord.order_number}
                        </p>
                        <p className="text-[11px] text-[#6B5B4E] dark:text-[#EFE8DC]/65">
                          {ord.governorate} · {ord.status}
                        </p>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[#A6823F] dark:text-[#C6A15B]">
                        {formatCurrency(ord.total, currency)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
