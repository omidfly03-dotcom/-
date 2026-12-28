import React, { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, ShieldAlert, CheckCircle2, Ban, CalendarPlus } from 'lucide-react';
import type { SellerAccount } from '../types/gold';
import type { SubscriptionSnapshot } from './LoginGate';

interface AdminSellerRow extends SellerAccount {
  subscription: SubscriptionSnapshot;
}

interface AdminSummary {
  totalSellers: number;
  activeCount: number;
  expiringSoonCount: number;
  lockedCount: number;
  pendingRenewalsCount: number;
  mrrToman: number;
}

interface AdminSubscriptionsViewProps {
  authToken: string;
}

export const AdminSubscriptionsView: React.FC<AdminSubscriptionsViewProps> = ({ authToken }) => {
  const [sellers, setSellers] = useState<AdminSellerRow[]>([]);
  const [summary, setSummary] = useState<AdminSummary>({
    totalSellers: 0,
    activeCount: 0,
    expiringSoonCount: 0,
    lockedCount: 0,
    pendingRenewalsCount: 0,
    mrrToman: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('تهران');
  const [pin, setPin] = useState('1234');
  const [monthlyFeeToman, setMonthlyFeeToman] = useState(2_500_000);
  const [initialDays, setInitialDays] = useState(30);
  const [createMessage, setCreateMessage] = useState<string | null>(null);

  const loadSellers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/sellers', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'خطا در دریافت لیست اشتراک فروشندگان.');
        return;
      }
      setSellers(data.sellers || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setError('ارتباط با سرور برای دریافت اشتراک‌ها برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadSellers();
  }, [loadSellers]);

  const handleAction = async (id: string, action: string, extra?: Record<string, unknown>) => {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/sellers/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'اجرای عملیات ناموفق بود.');
        return;
      }
      await loadSellers();
    } catch {
      setError('خطا در بروزرسانی وضعیت اشتراک.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreateMessage(null);
    try {
      const res = await fetch('/api/admin/sellers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ shopName, ownerName, phone, city, pin, monthlyFeeToman, initialDays }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'ایجاد حساب فروشنده ناموفق بود.');
        return;
      }
      setCreateMessage(`فروشنده جدید با شناسه ${data.seller.id} و رمز عبور ${pin} ساخته شد.`);
      setShopName('');
      setOwnerName('');
      setPhone('');
      setShowCreateForm(false);
      await loadSellers();
    } catch {
      setError('خطا در ایجاد حساب جدید.');
    }
  };

  const pendingRenewals = sellers.filter((s) => Boolean(s.renewalRequestedAt));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">مدیریت اشتراک‌های ماهانه فروشندگان</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            کنترل شناسه اختصاصی، قفل خودکار انقضا، تایید فیش تمدید و درآمد تکرارشونده ماهانه (MRR)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSellers()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            بروزرسانی
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-700 hover:bg-amber-800 text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            افزودن فروشنده جدید
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {createMessage && (
        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-xs text-emerald-800 dark:text-emerald-200">
          {createMessage}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">درآمد ماهانه فعال (MRR)</div>
          <div className="text-xl font-bold font-numeric mt-1.5 text-amber-800 dark:text-amber-400">
            {summary.mrrToman.toLocaleString('fa-IR')}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">تومان / ماه</div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">فروشندگان فعال</div>
          <div className="text-xl font-bold font-numeric mt-1.5 text-emerald-700 dark:text-emerald-400">
            {summary.activeCount.toLocaleString('fa-IR')}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">از کل {summary.totalSellers.toLocaleString('fa-IR')} حساب</div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">در آستانه انقضا (≤۵ روز)</div>
          <div className="text-xl font-bold font-numeric mt-1.5 text-amber-700 dark:text-amber-400">
            {summary.expiringSoonCount.toLocaleString('fa-IR')}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">نیازمند یادآوری تمدید</div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">قطع‌شده / منقضی</div>
          <div className="text-xl font-bold font-numeric mt-1.5 text-red-700 dark:text-red-400">
            {summary.lockedCount.toLocaleString('fa-IR')}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">دسترسی قفل‌شده</div>
        </div>
      </div>

      {/* Pending Renewal Requests */}
      {pendingRenewals.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4" />
            درخواست‌های تمدید در انتظار تایید ({pendingRenewals.length.toLocaleString('fa-IR')})
          </div>
          <div className="space-y-2">
            {pendingRenewals.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-white dark:bg-[#141210] border border-amber-200 dark:border-amber-900/60"
              >
                <div className="text-xs space-y-0.5">
                  <div className="font-bold">
                    {s.shopName} · <span className="font-numeric">{s.id}</span>
                  </div>
                  <div className="text-stone-600 dark:text-stone-400">
                    رسید ارسالی: <span className="font-medium text-stone-900 dark:text-stone-100">{s.renewalReceiptNote}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => void handleAction(s.id, 'approve_renewal', { days: 30 })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  تایید و فعال‌سازی ۳۰ روزه
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Seller Form */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-4"
        >
          <div className="font-bold text-sm">تعریف فروشنده و صدور شناسه اختصاصی جدید</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block mb-1 text-stone-600 dark:text-stone-400">نام گالری / فروشگاه</label>
              <input
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="مثلاً: گالری طلای بهار"
                className="w-full px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </div>
            <div>
              <label className="block mb-1 text-stone-600 dark:text-stone-400">نام مالک / مدیر</label>
              <input
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="مثلاً: علی محمدی"
                className="w-full px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </div>
            <div>
              <label className="block mb-1 text-stone-600 dark:text-stone-400">شماره تماس</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="۰۹۱۲..."
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </div>
            <div>
              <label className="block mb-1 text-stone-600 dark:text-stone-400">شهر</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </div>
            <div>
              <label className="block mb-1 text-stone-600 dark:text-stone-400">رمز ورود اولیه (حداقل ۴ رقم)</label>
              <input
                required
                minLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </div>
            <div>
              <label className="block mb-1 text-stone-600 dark:text-stone-400">حق اشتراک ماهانه (تومان)</label>
              <input
                type="number"
                min={0}
                value={monthlyFeeToman}
                onChange={(e) => setMonthlyFeeToman(Number(e.target.value))}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs text-stone-600 dark:text-stone-400">اعتبار اولیه (روز):</label>
            <input
              type="number"
              min={1}
              max={365}
              value={initialDays}
              onChange={(e) => setInitialDays(Number(e.target.value))}
              className="w-24 px-2.5 py-1.5 rounded-lg text-xs font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              dir="ltr"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white"
            >
              ثبت و صدور شناسه
            </button>
          </div>
        </form>
      )}

      {/* Sellers Table */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] overflow-x-auto">
        <table className="w-full text-right text-xs min-w-[780px]">
          <thead className="bg-stone-50 dark:bg-stone-900/80 text-stone-600 dark:text-stone-400 border-b border-stone-200 dark:border-stone-800">
            <tr>
              <th className="py-3 px-4 font-semibold">شناسه</th>
              <th className="py-3 px-4 font-semibold">فروشگاه و مالک</th>
              <th className="py-3 px-4 font-semibold">شهر / تماس</th>
              <th className="py-3 px-4 font-semibold">حق اشتراک ماهانه</th>
              <th className="py-3 px-4 font-semibold">وضعیت و اعتبار</th>
              <th className="py-3 px-4 font-semibold">تاریخ انقضا</th>
              <th className="py-3 px-4 font-semibold">عملیات اشتراک</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-stone-500">
                  در حال دریافت فهرست اشتراک‌ها...
                </td>
              </tr>
            ) : (
              sellers.map((s) => {
                const statusLabel =
                  s.subscription.effectiveStatus === 'active'
                    ? 'فعال'
                    : s.subscription.effectiveStatus === 'expiring_soon'
                      ? 'رو به انقضا'
                      : s.subscription.effectiveStatus === 'suspended'
                        ? 'مسدود'
                        : 'منقضی';
                const statusColor =
                  s.subscription.effectiveStatus === 'active'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : s.subscription.effectiveStatus === 'expiring_soon'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-700 dark:text-red-400';

                return (
                  <tr key={s.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-900/40">
                    <td className="py-3 px-4 font-numeric font-bold">{s.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-stone-900 dark:text-stone-100">{s.shopName}</div>
                      <div className="text-[11px] text-stone-500">{s.ownerName}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{s.city}</div>
                      <div className="text-[11px] text-stone-500"><span className="font-numeric">{s.phone}</span></div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-numeric">{s.monthlyFeeToman.toLocaleString('fa-IR')}</span> تومان
                    </td>
                    <td className="py-3 px-4">
                      <div className={`font-semibold ${statusColor}`}>{statusLabel}</div>
                      <div className="text-[11px] text-stone-500">
                        {s.subscription.isLocked
                          ? 'دسترسی قطع'
                          : <><span className="font-numeric">{s.subscription.daysRemaining}</span> روز باقی‌مانده</>}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-numeric">
                      {new Date(s.expiresAt).toLocaleDateString('fa-IR')}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={() => void handleAction(s.id, 'extend_30')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          +۳۰ روز
                        </button>
                        {s.subscription.isLocked ? (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleAction(s.id, 'activate')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            فعال‌سازی
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === s.id}
                            onClick={() => void handleAction(s.id, 'suspend')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            قطع دسترسی
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
