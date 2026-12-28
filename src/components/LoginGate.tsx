import React, { useState } from 'react';
import { Lock, LogOut, ShieldCheck, Send, CheckCircle2, AlertTriangle, Moon, Sun } from 'lucide-react';
import type { SellerAccount } from '../types/gold';

export interface SubscriptionSnapshot {
  effectiveStatus: 'active' | 'expiring_soon' | 'expired' | 'suspended';
  daysRemaining: number;
  isLocked: boolean;
}

interface LoginGateProps {
  mode: 'login' | 'locked';
  lockedUser?: SellerAccount | null;
  lockedSub?: SubscriptionSnapshot | null;
  authToken?: string | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLoginSuccess: (token: string, user: SellerAccount, sub: SubscriptionSnapshot) => void;
  onRenewalSubmitted?: (user: SellerAccount, sub: SubscriptionSnapshot) => void;
  onLogout?: () => void;
}

export const LoginGate: React.FC<LoginGateProps> = ({
  mode,
  lockedUser,
  lockedSub,
  authToken,
  theme,
  onToggleTheme,
  onLoginSuccess,
  onRenewalSubmitted,
  onLogout,
}) => {
  const [sellerId, setSellerId] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [receiptNote, setReceiptNote] = useState('');
  const [renewalBusy, setRenewalBusy] = useState(false);
  const [renewalSuccess, setRenewalSuccess] = useState<string | null>(null);

  const performLogin = async (idToUse: string, pinToUse: string) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: idToUse.trim().toUpperCase(), pin: pinToUse.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'ورود ناموفق بود.');
        return;
      }
      onLoginSuccess(data.token, data.user, data.subscription);
    } catch {
      setError('ارتباط با سرور احراز هویت برقرار نشد.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerId.trim() || !pin.trim()) {
      setError('شناسه کاربری و رمز عبور را وارد کنید.');
      return;
    }
    void performLogin(sellerId, pin);
  };

  const handleRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiptNote.trim() || !authToken) return;
    setRenewalBusy(true);
    setError(null);
    setRenewalSuccess(null);
    try {
      const res = await fetch('/api/auth/request-renewal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ receiptNote: receiptNote.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'ثبت درخواست تمدید ناموفق بود.');
        return;
      }
      setRenewalSuccess('درخواست تمدید با موفقیت ارسال شد. پس از تایید مدیر کل، اشتراک شما بلافاصله فعال می‌شود.');
      setReceiptNote('');
      onRenewalSubmitted?.(data.user, data.subscription);
    } catch {
      setError('خطا در ارسال درخواست تمدید.');
    } finally {
      setRenewalBusy(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#FAF9F6] dark:bg-[#0C0B0A] text-stone-900 dark:text-stone-100 flex flex-col justify-between p-4 sm:p-6"
    >
      <div className="w-full max-w-5xl mx-auto flex items-center justify-between py-2">
        <div className="flex items-center gap-3">
          <img
            src="/src/assets/images/zarban_bullion_emblem_1798381249243.jpg"
            alt="زربان"
            className="w-9 h-9 rounded-lg object-cover border border-stone-300 dark:border-stone-700"
          />
          <div>
            <div className="font-bold text-base tracking-tight">زربان</div>
            <div className="text-xs text-stone-500 dark:text-stone-400">سامانه جامع بازار طلای ایران</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap shrink-0"
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          {theme === 'light' ? 'حالت شب' : 'حالت روز'}
        </button>
      </div>

      <div className="w-full max-w-4xl mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 rounded-xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
        {/* Visual Side Panel */}
        <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-[460px] flex flex-col justify-end p-6 overflow-hidden">
          <img
            src="/src/assets/images/iran_gold_market_banner_1798381250317.jpg"
            alt="بازار طلای ایران"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/25" />
          <div className="relative z-10 text-white space-y-2">
            <div className="text-xs text-amber-300 font-medium">مدیریت یکپارچه گالری، بنکداری و آبشده</div>
            <h1 className="text-2xl font-bold leading-snug">کنترل لحظه‌ای قیمت، انبارگردانی ضدسرقت و CRM قسطی</h1>
            <p className="text-xs text-stone-200 leading-relaxed">
              پلتفرم اشتراکی ویژه طلافروشان با شناسه اختصاصی، دستیار صوتی فارسی و کارتابل تعاملی مشتریان.
            </p>
          </div>
        </div>

        {/* Form Side */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
          {mode === 'locked' && lockedUser ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 pb-4 border-b border-stone-200 dark:border-stone-800">
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-stone-900 dark:text-stone-50">
                    {lockedSub?.effectiveStatus === 'suspended'
                      ? 'دسترسی اشتراک موقتاً مسدود است'
                      : 'دوره اشتراک ماهانه شما به پایان رسیده است'}
                  </h2>
                  <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
                    {lockedUser.shopName} · شناسه <span className="font-numeric font-semibold">{lockedUser.id}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900/70 border border-stone-200 dark:border-stone-800">
                  <div className="text-xs text-stone-500 dark:text-stone-400">هزینه تمدید ماهانه</div>
                  <div className="font-bold mt-1 text-base">
                    <span className="font-numeric">{lockedUser.monthlyFeeToman.toLocaleString('fa-IR')}</span> تومان
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900/70 border border-stone-200 dark:border-stone-800">
                  <div className="text-xs text-stone-500 dark:text-stone-400">تاریخ انقضا</div>
                  <div className="font-bold font-numeric mt-1 text-base">
                    {new Date(lockedUser.expiresAt).toLocaleDateString('fa-IR')}
                  </div>
                </div>
              </div>

              {lockedUser.renewalRequestedAt && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    درخواست تمدید شما در حال بررسی توسط مدیر کل است. رسید ثبت‌شده:{' '}
                    <span className="font-semibold">{lockedUser.renewalReceiptNote}</span>
                  </div>
                </div>
              )}

              {renewalSuccess && (
                <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-900 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{renewalSuccess}</span>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleRenewal} className="space-y-3">
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                  ثبت شماره پیگیری پرداخت / فیش تمدید ماهانه
                </label>
                <input
                  type="text"
                  value={receiptNote}
                  onChange={(e) => setReceiptNote(e.target.value)}
                  placeholder="مثلاً: شماره پیگیری کارت‌به‌کارت ۵۸۲۹۱۰ یا توضیحات پرداخت"
                  className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 focus:outline-none focus:border-amber-600"
                />
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={renewalBusy || !receiptNote.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-amber-700 hover:bg-amber-800 text-white disabled:opacity-50 whitespace-nowrap"
                  >
                    <Send className="w-4 h-4" />
                    {renewalBusy ? 'در حال ارسال...' : 'ارسال درخواست تمدید اشتراک'}
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
                  >
                    <LogOut className="w-4 h-4" />
                    خروج / تعویض حساب
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold">ورود به حساب اشتراکی زربان</h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  با شناسه اختصاصی فروشنده یا مدیریت مرکزی وارد شوید.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                    شناسه کاربری (Seller ID)
                  </label>
                  <input
                    type="text"
                    value={sellerId}
                    onChange={(e) => setSellerId(e.target.value)}
                    placeholder="ZAR-1001"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm font-numeric text-right bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 focus:outline-none focus:border-amber-600"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                    رمز عبور / پین
                  </label>
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700 focus:outline-none focus:border-amber-600"
                    dir="ltr"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold bg-amber-700 hover:bg-amber-800 text-white disabled:opacity-50"
                >
                  {loading ? 'در حال بررسی اشتراک...' : 'ورود به سامانه'}
                </button>
              </form>

              <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600 dark:text-stone-400">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-500" />
                  ورود سریع نسخه آزمایشی (مخصوص طلافروشان تست‌کننده):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void performLogin('ZAR-1001', '1234')}
                    className="text-right p-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/25 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/45 transition-colors"
                  >
                    <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">فروشنده فعال (تست کامل)</div>
                    <div className="text-[11px] font-numeric text-stone-600 dark:text-stone-400 mt-0.5">
                      ZAR-1001 · 1234
                    </div>
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void performLogin('ZAR-1002', '1234')}
                    className="text-right p-2.5 rounded-lg border border-red-300 dark:border-red-900 bg-red-50/60 dark:bg-red-950/25 hover:bg-red-100/60 dark:hover:bg-red-950/45 transition-colors"
                  >
                    <div className="text-xs font-bold text-red-900 dark:text-red-200">تست صفحه قفل انقضا</div>
                    <div className="text-[11px] font-numeric text-stone-600 dark:text-stone-400 mt-0.5">
                      ZAR-1002 · 1234
                    </div>
                  </button>
                </div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  حساب مدیریت مرکزی با شناسه و رمز اختصاصی از فرم بالا وارد می‌شود.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="w-full max-w-5xl mx-auto text-center text-[11px] text-stone-500 dark:text-stone-500 pb-2">
        زربان · زیرساخت اشتراکی چندفروشندگی با قفل خودکار انقضا و حفظ محرمانگی ابزارهای مدیریتی
      </div>
    </div>
  );
};
