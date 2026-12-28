import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Search, ShieldAlert, Trash2 } from 'lucide-react';
import type { ChequeRecord, ChequeStatus, OverdueReceivable } from '../types/gold';
import {
  computeDaysPastDue,
  summarizeChequesAndDebts,
  validateSayadId,
} from '../utils/accountingPrecision';
import { formatToman } from '../utils/goldMath';

interface ChequesAndDebtsPanelProps {
  cheques: ChequeRecord[];
  overdueItems: OverdueReceivable[];
  onUpdateCheques: (items: ChequeRecord[]) => void;
  onUpdateOverdueItems: (items: OverdueReceivable[]) => void;
  onPostSettlementToLedger?: (partyName: string, amountToman: number, direction: 'receivable' | 'payable', desc: string) => void;
}

const BANK_LIST = ['بانک ملت', 'بانک ملی ایران', 'بانک صادرات', 'بانک تجارت', 'بانک سامان', 'بانک پاسارگاد', 'بانک سپه'];

export function ChequesAndDebtsPanel({
  cheques,
  overdueItems,
  onUpdateCheques,
  onUpdateOverdueItems,
  onPostSettlementToLedger,
}: ChequesAndDebtsPanelProps) {
  const [inquiryInput, setInquiryInput] = useState('');
  const [inquiryLoading, setInquiryLoading] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  const [inquiryResult, setInquiryResult] = useState<{
    sayadId: string;
    bankName: string;
    colorStatus: ChequeRecord['sayadColorStatus'];
    statusDescription: string;
    checkedAt: string;
    disclaimer: string;
  } | null>(null);

  // Add cheque form
  const [dir, setDir] = useState<'receivable' | 'payable'>('receivable');
  const [sayadId, setSayadId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [nationalId, setNationalId] = useState('');
  const [bankName, setBankName] = useState(BANK_LIST[0]);
  const [amount, setAmount] = useState('');
  const [daysUntilDue, setDaysUntilDue] = useState('15');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Add debt/receivable form
  const [debtKind, setDebtKind] = useState<'receivable' | 'payable'>('receivable');
  const [debtParty, setDebtParty] = useState('');
  const [debtPhone, setDebtPhone] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtDaysOffset, setDebtDaysOffset] = useState('-10');
  const [debtDesc, setDebtDesc] = useState('');

  const summary = useMemo(() => summarizeChequesAndDebts(cheques, overdueItems), [cheques, overdueItems]);

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError(null);
    setInquiryResult(null);
    const localCheck = validateSayadId(inquiryInput);
    if (!localCheck.valid) {
      setInquiryError(localCheck.error || 'شناسه صیادی نامعتبر است.');
      return;
    }
    setInquiryLoading(true);
    try {
      const resp = await fetch('/api/cheque-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sayadId: localCheck.normalizedId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setInquiryError(data?.error || 'خطا در استعلام چک صیادی.');
        return;
      }
      setInquiryResult(data);
      setSayadId(data.sayadId);
      setBankName(data.bankName || BANK_LIST[0]);
    } catch {
      setInquiryError('ارتباط با سرویس استعلام صیاد برقرار نشد.');
    } finally {
      setInquiryLoading(false);
    }
  };

  const handleAddCheque = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const check = validateSayadId(sayadId);
    if (!check.valid) {
      setFormError(check.error || 'شناسه صیادی باید ۱۶ رقم باشد.');
      return;
    }
    const amt = Math.round(Number(amount) || 0);
    if (!partyName.trim() || amt <= 0) {
      setFormError('نام طرف حساب و مبلغ معتبر الزامی است.');
      return;
    }
    const offset = Math.round(Number(daysUntilDue) || 0);
    const dueDateObj = new Date(Date.now() + offset * 86400_000);
    const created: ChequeRecord = {
      id: `chk_${Date.now()}`,
      sayadId: check.normalizedId,
      direction: dir,
      partyName: partyName.trim(),
      nationalId: nationalId.trim(),
      bankName,
      amountToman: amt,
      issueDate: new Date().toLocaleDateString('fa-IR'),
      dueDate: dueDateObj.toLocaleDateString('fa-IR'),
      dueDateIso: dueDateObj.toISOString(),
      status: 'در جریان',
      sayadColorStatus: inquiryResult?.sayadId === check.normalizedId ? inquiryResult.colorStatus : undefined,
      sayadCheckedAt: inquiryResult?.sayadId === check.normalizedId ? inquiryResult.checkedAt : undefined,
      notes: notes.trim() || undefined,
    };
    onUpdateCheques([created, ...cheques]);
    setSayadId('');
    setPartyName('');
    setNationalId('');
    setAmount('');
    setNotes('');
  };

  const handleChequeStatus = (ch: ChequeRecord, status: ChequeStatus) => {
    onUpdateCheques(cheques.map((c) => (c.id === ch.id ? { ...c, status } : c)));
    if ((status === 'وصول‌شده' || status === 'پاس‌شده') && onPostSettlementToLedger) {
      onPostSettlementToLedger(
        ch.partyName,
        ch.amountToman,
        ch.direction,
        `تسویه چک صیادی ${ch.sayadId} (${status})`
      );
    }
  };

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(debtAmount) || 0);
    if (!debtParty.trim() || amt <= 0) return;
    const offset = Math.round(Number(debtDaysOffset) || 0);
    const dueObj = new Date(Date.now() + offset * 86400_000);
    const item: OverdueReceivable = {
      id: `ov_${Date.now()}`,
      kind: debtKind,
      partyName: debtParty.trim(),
      phone: debtPhone.trim(),
      amountToman: amt,
      paidAmountToman: 0,
      dueDate: dueObj.toLocaleDateString('fa-IR'),
      dueDateIso: dueObj.toISOString(),
      status: offset < 0 ? 'معوق' : 'جاری',
      description: debtDesc.trim() || (debtKind === 'receivable' ? 'مطالبه مشتری' : 'تعهد به همکار'),
    };
    onUpdateOverdueItems([item, ...overdueItems]);
    setDebtParty('');
    setDebtPhone('');
    setDebtAmount('');
    setDebtDesc('');
  };

  const handleSettleDebt = (item: OverdueReceivable) => {
    const remaining = Math.max(0, item.amountToman - item.paidAmountToman);
    onUpdateOverdueItems(
      overdueItems.map((x) =>
        x.id === item.id ? { ...x, paidAmountToman: x.amountToman, status: 'تسویه‌شده' } : x
      )
    );
    if (remaining > 0 && onPostSettlementToLedger) {
      onPostSettlementToLedger(item.partyName, remaining, item.kind, `تسویه کامل حساب معوقه: ${item.description}`);
    }
  };

  const colorText = (status?: ChequeRecord['sayadColorStatus']) => {
    if (status === 'سفید') return 'text-emerald-700 dark:text-emerald-400';
    if (status === 'زرد') return 'text-amber-700 dark:text-amber-400';
    if (status === 'نارنجی' || status === 'قهوه‌ای') return 'text-orange-700 dark:text-orange-400';
    if (status === 'قرمز') return 'text-rose-700 dark:text-rose-400';
    return 'text-slate-500';
  };

  return (
    <div className="space-y-6 panel-enter">
      {/* Executive KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-3d rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">چک‌های دریافتی در جریان</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-numeric text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatToman(summary.receivableChequesPending)}
            </span>
            <span className="text-xs text-slate-500">تومان</span>
          </div>
        </div>

        <div className="card-3d rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">چک‌های پرداختی در تعهد</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-numeric text-xl font-bold text-amber-700 dark:text-amber-400">
              {formatToman(summary.payableChequesPending)}
            </span>
            <span className="text-xs text-slate-500">تومان</span>
          </div>
        </div>

        <div className="card-3d rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">سررسید تا ۷ روز آینده / معوق</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-numeric text-xl font-bold text-slate-900 dark:text-white">
              {summary.dueWithin7DaysCount.toLocaleString('fa-IR')}
            </span>
            <span className="text-xs text-slate-500">فقره چک</span>
          </div>
        </div>

        <div className="card-3d rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">چک‌های برگشتی / نیازمند پیگیری</div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="font-numeric text-xl font-bold text-rose-700 dark:text-rose-400">
              {summary.bouncedCount.toLocaleString('fa-IR')}
            </span>
            <span className="text-xs text-slate-500">فقره</span>
          </div>
        </div>
      </div>

      {/* Sayad 16-Digit Inquiry Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              استعلام اعتبار چک صیادی (شناسه ۱۶ رقمی)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              پیش از تحویل طلا یا بستن قرارداد اقساطی، رنگ وضعیت صادرکننده چک صیادی را بررسی کنید. (نسخه شبیه‌ساز آموزشی؛ برای استعلام بانکی نهایی نیاز به اتصال رسمی صیاد/شاپرک است.)
            </p>
          </div>
        </div>

        <form onSubmit={handleInquiry} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={inquiryInput}
            onChange={(e) => setInquiryInput(e.target.value)}
            placeholder="مثلاً: 4521879034125602"
            maxLength={20}
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-sm font-numeric text-right text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={inquiryLoading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-60 px-6 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors"
          >
            <Search className="w-4 h-4" />
            {inquiryLoading ? 'در حال استعلام...' : 'استعلام صیادی'}
          </button>
        </form>

        {inquiryError && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-300">
            {inquiryError}
          </div>
        )}

        {inquiryResult && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                {inquiryResult.colorStatus === 'سفید' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : inquiryResult.colorStatus === 'قرمز' ? (
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <span className={colorText(inquiryResult.colorStatus)}>
                  وضعیت صیاد: {inquiryResult.colorStatus}
                </span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-800 dark:text-slate-200">{inquiryResult.bankName}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="font-numeric text-xs text-slate-500">{inquiryResult.sayadId}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{inquiryResult.statusDescription}</p>
              <p className="text-[11px] text-amber-700 dark:text-amber-400">{inquiryResult.disclaimer}</p>
            </div>
            <div className="text-xs text-slate-500 shrink-0">زمان استعلام: {inquiryResult.checkedAt}</div>
          </div>
        )}
      </div>

      {/* AR / AP Aging Buckets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(
          [
            { title: 'سن‌سنجی مطالبات دریافتی از مشتریان (AR)', data: summary.receivablesAging, accent: 'text-emerald-700 dark:text-emerald-400' },
            { title: 'سن‌سنجی بدهی‌ها و چک‌های پرداختی (AP)', data: summary.payablesAging, accent: 'text-amber-700 dark:text-amber-400' },
          ] as const
        ).map((block) => (
          <div
            key={block.title}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{block.title}</h3>
              <span className="text-xs text-slate-500">
                <span className="font-numeric font-semibold">{block.data.overdueCount}</span> فقره معوق
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="text-slate-500">جاری (آینده)</div>
                <div className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatToman(block.data.currentToman / 1_000_000)}
                </div>
                <div className="text-[11px] text-slate-400">میلیون تومان</div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="text-amber-700 dark:text-amber-400">۱ تا ۳۰ روز</div>
                <div className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatToman(block.data.bucket1to30Toman / 1_000_000)}
                </div>
                <div className="text-[11px] text-slate-400">میلیون تومان</div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="text-orange-700 dark:text-orange-400">۳۱ تا ۶۰ روز</div>
                <div className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatToman(block.data.bucket31to60Toman / 1_000_000)}
                </div>
                <div className="text-[11px] text-slate-400">میلیون تومان</div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                <div className="text-rose-700 dark:text-rose-400">بالای ۶۰ روز</div>
                <div className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatToman(block.data.bucket60PlusToman / 1_000_000)}
                </div>
                <div className="text-[11px] text-slate-400">میلیون تومان</div>
              </div>
            </div>
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500">جمع کل باز</span>
              <span className={`font-semibold ${block.accent}`}>
                <span className="font-numeric">{formatToman(block.data.totalToman)}</span> تومان
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Add & List Cheques */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            ثبت و پیگیری چک‌های دریافتی و پرداختی
          </h3>
          <form onSubmit={handleAddCheque} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">نوع چک</span>
              <select
                value={dir}
                onChange={(e) => setDir(e.target.value as 'receivable' | 'payable')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="receivable">دریافتی از مشتری</option>
                <option value="payable">پرداختی به همکار</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">شناسه صیادی ۱۶ رقمی</span>
              <input
                required
                value={sayadId}
                onChange={(e) => setSayadId(e.target.value)}
                placeholder="4521879034125602"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-right"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">نام طرف حساب</span>
              <input
                required
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="مثلاً: بنکداری رضایی"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">بانک</span>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {BANK_LIST.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">مبلغ (تومان)</span>
              <input
                required
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="100000000"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">فاصله سررسید (روز)</span>
              <input
                type="number"
                value={daysUntilDue}
                onChange={(e) => setDaysUntilDue(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="شرح چک، بابت فاکتور یا حواله..."
              className="lg:col-span-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              ثبت چک
            </button>
          </form>
          {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="text-right font-medium px-5 py-3">شناسه صیادی / بانک</th>
                <th className="text-right font-medium px-4 py-3">جهت / طرف حساب</th>
                <th className="text-right font-medium px-4 py-3">سررسید</th>
                <th className="text-left font-medium px-4 py-3">مبلغ (تومان)</th>
                <th className="text-right font-medium px-4 py-3">وضعیت و رنگ</th>
                <th className="text-left font-medium px-5 py-3">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {cheques.map((ch) => {
                const pastDue = computeDaysPastDue(ch.dueDateIso);
                return (
                  <tr key={ch.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-5 py-3">
                      <div className="font-numeric font-medium text-slate-900 dark:text-slate-100">{ch.sayadId}</div>
                      <div className="text-xs text-slate-500">{ch.bankName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-900 dark:text-slate-100 font-medium">{ch.partyName}</div>
                      <div className="text-xs text-slate-500">
                        {ch.direction === 'receivable' ? 'دریافتی از مشتری' : 'پرداختی به همکار'}
                        {ch.notes ? ` · ${ch.notes}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-slate-800 dark:text-slate-200">{ch.dueDate}</div>
                      {ch.status === 'در جریان' && pastDue > 0 && (
                        <div className="text-[11px] text-rose-600 dark:text-rose-400">
                          {pastDue.toLocaleString('fa-IR')} روز گذشته
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-left font-numeric font-semibold text-slate-900 dark:text-white">
                      {formatToman(ch.amountToman)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <select
                          value={ch.status}
                          onChange={(e) => handleChequeStatus(ch, e.target.value as ChequeStatus)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs"
                        >
                          <option value="در جریان">در جریان</option>
                          <option value="وصول‌شده">وصول‌شده</option>
                          <option value="پاس‌شده">پاس‌شده</option>
                          <option value="برگشتی">برگشتی</option>
                          <option value="لغو‌شده">لغو‌شده</option>
                        </select>
                      </div>
                      {ch.sayadColorStatus && (
                        <div className={`text-[11px] mt-1 ${colorText(ch.sayadColorStatus)}`}>
                          صیاد: {ch.sayadColorStatus}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => onUpdateCheques(cheques.filter((c) => c.id !== ch.id))}
                        aria-label="حذف چک"
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Overdue Receivables & Payables Tracker */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            حساب‌های معوقه، مطالبات باز و بده‌بستان‌های سررسیددار
          </h3>
          <form onSubmit={handleAddDebt} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <select
              value={debtKind}
              onChange={(e) => setDebtKind(e.target.value as 'receivable' | 'payable')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="receivable">طلب از مشتری</option>
              <option value="payable">بدهی به همکار</option>
            </select>
            <input
              required
              value={debtParty}
              onChange={(e) => setDebtParty(e.target.value)}
              placeholder="نام طرف حساب"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <input
              value={debtPhone}
              onChange={(e) => setDebtPhone(e.target.value)}
              placeholder="شماره تماس"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-right"
            />
            <input
              required
              type="number"
              value={debtAmount}
              onChange={(e) => setDebtAmount(e.target.value)}
              placeholder="مبلغ (تومان)"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
            <input
              type="number"
              value={debtDaysOffset}
              onChange={(e) => setDebtDaysOffset(e.target.value)}
              placeholder="روز از امروز"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white whitespace-nowrap"
            >
              ثبت بدهی/طلب
            </button>
            <input
              value={debtDesc}
              onChange={(e) => setDebtDesc(e.target.value)}
              placeholder="شرح معامله یا حواله..."
              className="lg:col-span-6 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </form>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {overdueItems.map((item) => {
            const remaining = Math.max(0, item.amountToman - item.paidAmountToman);
            const pastDue = computeDaysPastDue(item.dueDateIso);
            const settled = item.status === 'تسویه‌شده' || remaining === 0;
            return (
              <div key={item.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.partyName}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      · {item.kind === 'receivable' ? 'طلب دریافتی' : 'بدهی پرداختی'}
                      {item.goldWeightGram18 ? ` · معادل ${item.goldWeightGram18} گرم ۱۸ عیار` : ''}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {item.description} · سررسید: {item.dueDate}
                    {!settled && pastDue > 0 && (
                      <span className="text-rose-600 dark:text-rose-400">
                        {' '}· {pastDue.toLocaleString('fa-IR')} روز معوق
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-left">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      <span className="font-numeric">{formatToman(remaining)}</span>{' '}
                      <span className="text-xs font-normal text-slate-500">تومان</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      از <span className="font-numeric">{formatToman(item.amountToman)}</span>
                    </div>
                  </div>
                  {settled ? (
                    <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">تسویه‌شده</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSettleDebt(item)}
                      className="rounded-lg border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 px-3 py-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 transition-colors"
                    >
                      تسویه و ثبت در دفتر
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
