import { AlertCircle, CheckCircle2, LogOut, Package, User as UserIcon, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest, formatCurrency } from '../lib/api.ts';
import type { CustomerUser, OAuthAvailability, OrderRecord } from '../types.ts';

interface AuthModalProps {
  open: boolean;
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

export function AuthModal({
  open,
  onClose,
  user,
  token,
  oauth,
  currency,
  onAuthSuccess,
  onLogout,
  onSelectOrderToTrack,
}: AuthModalProps) {
  const [mode, setMode] = useState<TabMode>(user ? 'profile' : 'login');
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
      setProfPhone(user.phone);
      setProfNewPass('');
      if (token) {
        apiRequest<{ orders: OrderRecord[] }>('/api/orders/my', { token })
          .then((res) => setMyOrders(res.orders))
          .catch(() => setMyOrders([]));
      }
    } else {
      setMode((prev) => (prev === 'profile' ? 'login' : prev));
    }
  }, [open, user, token]);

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
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: CustomerUser }>('/api/auth/register', {
        method: 'POST',
        body: {
          first_name: firstName,
          last_name: lastName,
          email: regEmail,
          phone: regPhone,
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
          phone: profPhone,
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
      const label = provider === 'google' ? 'Google' : provider === 'facebook' ? 'Facebook' : 'Apple';
      setNotice(
        `تسجيل الدخول عبر ${label} يتطلب إضافة مفاتيح التطبيق الحقيقية (Client ID / Secret) في إعدادات الخادم قبل التفعيل.`
      );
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FAF7F2] border border-[#E2D7C5] rounded-2xl p-6 sm:p-8 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق نافذة الحساب"
          className="absolute top-4 end-4 p-2 rounded-full border border-[#E2D7C5] bg-white text-[#111111] hover:border-[#C6A15B]"
        >
          <X className="h-4 w-4" />
        </button>

        {!user && (
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[#111111]">
              {mode === 'login'
                ? 'تسجيل الدخول إلى وَقَــــار'
                : mode === 'register'
                  ? 'إنشاء حساب عميل جديد'
                  : 'استعادة كلمة المرور'}
            </h2>
            <p className="text-xs text-[#6B5B4E] mt-1">
              سجل دخولك لإضافة المنتجات إلى السلة وإتمام الطلبات ومتابعتها بسهولة.
            </p>
            <div className="mt-4 flex gap-2 border-b border-[#E2D7C5] pb-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login' ? 'bg-[#111111] text-[#FAF7F2]' : 'text-[#3B2B20] hover:bg-[#EFE8DC]'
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
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'register' ? 'bg-[#111111] text-[#FAF7F2]' : 'text-[#3B2B20] hover:bg-[#EFE8DC]'
                }`}
              >
                حساب جديد
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#C6A15B]/50 bg-[#EFE8DC] p-3 text-xs text-[#3B2B20]">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#A6823F]" />
            <span>{notice}</span>
          </div>
        )}

        {mode === 'login' && !user && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">البريد الإلكتروني</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">كلمة المرور</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError('');
                  setNotice('');
                }}
                className="text-xs text-[#A6823F] hover:underline"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#111111] text-[#FAF7F2] text-sm font-semibold hover:bg-[#3B2B20] disabled:opacity-50 transition-colors"
            >
              {busy ? 'جاري التحقق...' : 'دخول'}
            </button>
          </form>
        )}

        {mode === 'register' && !user && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">الاسم الأول</label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">اسم العائلة</label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">البريد الإلكتروني</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">رقم الهاتف</label>
              <input
                type="tel"
                required
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="77xxxxxxx"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">تأكيد كلمة المرور</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={regConfirm}
                  onChange={(e) => setRegConfirm(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl focus:outline-none focus:border-[#C6A15B]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[#C6A15B] text-[#111111] text-sm font-semibold hover:bg-[#A6823F] hover:text-white disabled:opacity-50 transition-colors"
            >
              {busy ? 'جاري إنشاء الحساب...' : 'إنشاء الحساب'}
            </button>
          </form>
        )}

        {mode === 'forgot' && !user && (
          <form onSubmit={handleForgotSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1">البريد الإلكتروني المسجل</label>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D7C5] rounded-xl"
              />
            </div>
            {resetStep === 'verify' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">رمز الاستعادة</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D7C5] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">كلمة المرور الجديدة</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPass}
                    onChange={(e) => setResetNewPass(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2D7C5] rounded-xl"
                  />
                </div>
              </>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-3 rounded-xl bg-[#111111] text-[#FAF7F2] text-sm font-semibold"
              >
                {resetStep === 'request' ? 'إرسال رمز الاستعادة' : 'تعيين كلمة المرور'}
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="px-4 py-3 rounded-xl border border-[#E2D7C5] text-xs font-semibold"
              >
                رجوع
              </button>
            </div>
          </form>
        )}

        {!user && (mode === 'login' || mode === 'register') && (
          <div className="mt-6 pt-5 border-t border-[#E2D7C5]">
            <p className="text-xs text-center text-[#6B5B4E] mb-3">أو المتابعة عبر الحسابات الخارجية</p>
            <div className="grid grid-cols-3 gap-2">
              {(['google', 'apple', 'facebook'] as const).map((provider) => (
                <button
                  key={provider}
                  type="button"
                  onClick={() => handleOAuthClick(provider)}
                  className="py-2 px-2 rounded-xl border border-[#E2D7C5] bg-white text-xs font-semibold text-[#111111] hover:border-[#C6A15B] transition-colors flex flex-col items-center gap-0.5"
                >
                  <span className="capitalize">{provider}</span>
                  <span className="text-[10px] text-[#6B5B4E]">
                    {oauth[provider] ? 'مفعل' : 'يتطلب إعداد'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {user && mode === 'profile' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E2D7C5]">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-[#111111] text-[#C6A15B] flex items-center justify-center">
                  <UserIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#111111]">
                    {user.first_name} {user.last_name}
                  </h2>
                  <p className="text-xs text-[#6B5B4E]">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>خروج</span>
              </button>
            </div>

            <form onSubmit={handleProfileSave} className="space-y-3">
              <h3 className="text-sm font-bold text-[#111111]">تعديل معلومات الحساب</h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={profFirst}
                  onChange={(e) => setProfFirst(e.target.value)}
                  placeholder="الاسم الأول"
                  className="px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl"
                />
                <input
                  type="text"
                  required
                  value={profLast}
                  onChange={(e) => setProfLast(e.target.value)}
                  placeholder="اسم العائلة"
                  className="px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl"
                />
              </div>
              <input
                type="tel"
                required
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                placeholder="رقم الهاتف"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl"
              />
              <input
                type="password"
                minLength={8}
                value={profNewPass}
                onChange={(e) => setProfNewPass(e.target.value)}
                placeholder="كلمة مرور جديدة (اختياري)"
                className="w-full px-3 py-2 text-sm bg-white border border-[#E2D7C5] rounded-xl"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-[#111111] text-[#FAF7F2] text-xs font-semibold hover:bg-[#3B2B20]"
              >
                حفظ التغييرات
              </button>
            </form>

            <div className="pt-4 border-t border-[#E2D7C5]">
              <h3 className="text-sm font-bold text-[#111111] mb-3 flex items-center gap-2">
                <Package className="h-4 w-4 text-[#C6A15B]" />
                <span>طلباتي السابقة ({myOrders.length})</span>
              </h3>
              {myOrders.length === 0 ? (
                <p className="text-xs text-[#6B5B4E]">لا توجد طلبات مسجلة حتى الآن.</p>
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
                      className="w-full text-start p-3 rounded-xl bg-white border border-[#E2D7C5] hover:border-[#C6A15B] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold tabular-nums text-[#111111]">{ord.order_number}</p>
                        <p className="text-[11px] text-[#6B5B4E]">
                          {ord.governorate} · {ord.status}
                        </p>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[#A6823F]">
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
