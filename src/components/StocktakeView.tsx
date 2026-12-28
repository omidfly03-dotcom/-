import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  ShieldAlert,
  CheckCircle2,
  Plus,
  RotateCcw,
  Lock,
} from 'lucide-react';
import type {
  CustodyHolding,
  GoldCategoryClass,
  InventoryItem,
  StocktakeAudit,
} from '../types/gold';
import { calculateStocktakeVariance } from '../utils/goldOps';

interface StocktakeViewProps {
  inventory: InventoryItem[];
  custodyHoldings: CustodyHolding[];
  audits: StocktakeAudit[];
  gram18Price: number;
  operatorName: string;
  onUpdateCustody: (next: CustodyHolding[]) => void;
  onAddAudit: (audit: StocktakeAudit) => void;
}

const toGram18 = (weight: number, purity: number) => (weight * purity) / 750;

export const StocktakeView: React.FC<StocktakeViewProps> = ({
  inventory,
  custodyHoldings,
  audits,
  gram18Price,
  operatorName,
  onUpdateCustody,
  onAddAudit,
}) => {
  const buckets = useMemo(() => {
    let vault = 0;
    let showcase = 0;
    for (const item of inventory) {
      const g18 = toGram18(item.weightGrams * item.quantity, item.purity);
      if (item.custodyLocation === 'vault') vault += g18;
      else if (item.custodyLocation === 'showcase') showcase += g18;
    }

    let inCustomers = 0;
    let inWorkshops = 0;
    for (const h of custodyHoldings) {
      if (h.status !== 'در دست مشتری/همکار') continue;
      if (h.holderType === 'مشتری (امانی/اقساط)') inCustomers += h.weightGrams18;
      else inWorkshops += h.weightGrams18;
    }

    const total = vault + showcase + inCustomers + inWorkshops;
    return {
      vault: Number(vault.toFixed(2)),
      showcase: Number(showcase.toFixed(2)),
      inCustomers: Number(inCustomers.toFixed(2)),
      inWorkshops: Number(inWorkshops.toFixed(2)),
      total: Number(total.toFixed(2)),
    };
  }, [inventory, custodyHoldings]);

  const [countedVault, setCountedVault] = useState(buckets.vault);
  const [countedShowcase, setCountedShowcase] = useState(buckets.showcase);
  const [auditNotes, setAuditNotes] = useState('');
  const [auditBanner, setAuditBanner] = useState<{ text: string; alert: boolean } | null>(null);

  const [showAddCustody, setShowAddCustody] = useState(false);
  const [holderName, setHolderName] = useState('');
  const [holderType, setHolderType] = useState<CustodyHolding['holderType']>('مشتری (امانی/اقساط)');
  const [itemTitle, setItemTitle] = useState('');
  const [goldClass, setGoldClass] = useState<GoldCategoryClass>('سرویس و گردنبند');
  const [weightGrams18, setWeightGrams18] = useState(10);
  const [dueReturnDate, setDueReturnDate] = useState('۱۴۰۵/۱۰/۲۰');

  const previewVariance = useMemo(
    () =>
      calculateStocktakeVariance({
        bookVaultGrams: buckets.vault,
        countedVaultGrams: countedVault,
        bookShowcaseGrams: buckets.showcase,
        countedShowcaseGrams: countedShowcase,
        gram18Price,
      }),
    [buckets.vault, buckets.showcase, countedVault, countedShowcase, gram18Price]
  );

  const handleSaveAudit = (e: React.FormEvent) => {
    e.preventDefault();
    const audit: StocktakeAudit = {
      id: `st_${Date.now()}`,
      date: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
      operatorName,
      bookVaultGrams: buckets.vault,
      countedVaultGrams: countedVault,
      bookShowcaseGrams: buckets.showcase,
      countedShowcaseGrams: countedShowcase,
      inCustomerHandsGrams: buckets.inCustomers,
      inWorkshopGrams: buckets.inWorkshops,
      varianceGrams: previewVariance.totalVarianceGrams,
      varianceToman: previewVariance.varianceToman,
      status: previewVariance.status,
      notes:
        auditNotes.trim() ||
        (previewVariance.alertTriggered
          ? 'هشدار مغایرت وزنی ثبت شد؛ نیازمند بازبینی فوری دوربین و دفاتر.'
          : 'شمارش فیزیکی با موجودی دفتری مطابقت دارد.'),
    };
    onAddAudit(audit);
    setAuditBanner({
      text: previewVariance.alertTriggered
        ? `هشدار ضدسرقت: مغایرت ${previewVariance.totalVarianceGrams} گرم (${previewVariance.varianceToman.toLocaleString('fa-IR')} تومان) در گزارش امروز ثبت شد!`
        : 'انبارگردانی روزانه با موفقیت و بدون مغایرت ثبت شد.',
      alert: previewVariance.alertTriggered,
    });
    setAuditNotes('');
  };

  const handleAddCustody = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holderName.trim() || !itemTitle.trim()) return;
    const item: CustodyHolding = {
      id: `cus_${Date.now()}`,
      holderName: holderName.trim(),
      holderType,
      itemTitle: itemTitle.trim(),
      goldClass,
      weightGrams18: Math.max(0.01, weightGrams18),
      handedOverDate: new Date().toLocaleDateString('fa-IR'),
      dueReturnDate: dueReturnDate.trim() || 'نامشخص',
      status: 'در دست مشتری/همکار',
      receiptCode: `AM-${Math.floor(1000 + Math.random() * 8999)}`,
    };
    onUpdateCustody([item, ...custodyHoldings]);
    setHolderName('');
    setItemTitle('');
    setShowAddCustody(false);
  };

  const handleToggleReturn = (id: string) => {
    onUpdateCustody(
      custodyHoldings.map((h) =>
        h.id === id
          ? {
              ...h,
              status: h.status === 'در دست مشتری/همکار' ? 'برگشت به گنجینه' : 'در دست مشتری/همکار',
            }
          : h
      )
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">انبارگردانی روزانه گنجینه و پایش ضدسرقت</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            تفکیک دقیق طلای موجود در گنجینه، ویترین، در دست مشتریان و کارگاه‌ها با هشدار خودکار مغایرت وزنی
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddCustody((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          ثبت تحویل امانی / خروج طلا
        </button>
      </div>

      {/* 4-Bucket Live Balance */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500">موجود در گنجینه</div>
          <div className="text-xl font-bold font-numeric mt-1">{buckets.vault} g</div>
          <div className="text-[11px] text-stone-500">
            <span className="font-numeric">{Math.round((buckets.vault * gram18Price) / 1_000_000).toLocaleString('fa-IR')}</span> م.ت
          </div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500">موجود در ویترین</div>
          <div className="text-xl font-bold font-numeric mt-1">{buckets.showcase} g</div>
          <div className="text-[11px] text-stone-500">
            <span className="font-numeric">{Math.round((buckets.showcase * gram18Price) / 1_000_000).toLocaleString('fa-IR')}</span> م.ت
          </div>
        </div>
        <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
          <div className="text-xs text-amber-900 dark:text-amber-300">در دست مشتریان</div>
          <div className="text-xl font-bold font-numeric mt-1 text-amber-800 dark:text-amber-400">
            {buckets.inCustomers} g
          </div>
          <div className="text-[11px] text-stone-500">
            <span className="font-numeric">{Math.round((buckets.inCustomers * gram18Price) / 1_000_000).toLocaleString('fa-IR')}</span> م.ت
          </div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500">نزد کارگاه و همکاران</div>
          <div className="text-xl font-bold font-numeric mt-1">{buckets.inWorkshops} g</div>
          <div className="text-[11px] text-stone-500">
            <span className="font-numeric">{Math.round((buckets.inWorkshops * gram18Price) / 1_000_000).toLocaleString('fa-IR')}</span> م.ت
          </div>
        </div>
        <div className="p-4 rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 col-span-2 lg:col-span-1">
          <div className="text-xs text-stone-600 dark:text-stone-400 flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" />
            کل دارایی طلایی
          </div>
          <div className="text-xl font-bold font-numeric mt-1">{buckets.total} g</div>
          <div className="text-[11px] text-stone-500">
            <span className="font-numeric">{Math.round((buckets.total * gram18Price) / 1_000_000).toLocaleString('fa-IR')}</span> م.ت
          </div>
        </div>
      </div>

      {/* Add Custody Handover Form */}
      {showAddCustody && (
        <form
          onSubmit={handleAddCustody}
          className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3 text-xs"
        >
          <div className="font-bold text-sm">ثبت رسید امانی / خروج طلا از گنجینه</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="نام مشتری، کارگاه یا همکار"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <select
              value={holderType}
              onChange={(e) => setHolderType(e.target.value as CustodyHolding['holderType'])}
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            >
              <option value="مشتری (امانی/اقساط)">مشتری (امانی/اقساط)</option>
              <option value="کارگاه سازنده">کارگاه سازنده</option>
              <option value="بنکدار/کیفی">بنکدار/کیفی</option>
            </select>
            <input
              required
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder="شرح قطعه یا شمش"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <select
              value={goldClass}
              onChange={(e) => setGoldClass(e.target.value as GoldCategoryClass)}
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            >
              <option value="طلای آبشده">طلای آبشده</option>
              <option value="سرویس و گردنبند">سرویس و گردنبند</option>
              <option value="النگو و دستبند">النگو و دستبند</option>
              <option value="طلای کم‌اجرت / دست‌دوم">طلای کم‌اجرت / دست‌دوم</option>
              <option value="سکه بانکی">سکه بانکی</option>
            </select>
            <input
              type="number"
              step="0.01"
              value={weightGrams18}
              onChange={(e) => setWeightGrams18(Number(e.target.value))}
              dir="ltr"
              placeholder="وزن ۱۸ عیار (گرم)"
              className="px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              value={dueReturnDate}
              onChange={(e) => setDueReturnDate(e.target.value)}
              placeholder="موعد بازگشت (مثلاً ۱۴۰۵/۱۰/۲۰)"
              className="px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold">
            صدور رسید خروج و کسر کنترلی
          </button>
        </form>
      )}

      {/* Daily Reconciliation Form */}
      <form
        onSubmit={handleSaveAudit}
        className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ClipboardCheck className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            فرم انبارگردانی فیزیکی پایان روز (آستانه هشدار سرقت: ۰.۱۰ گرم)
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setCountedVault(buckets.vault);
                setCountedShowcase(buckets.showcase);
              }}
              className="px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              تطبیق با موجودی دفتری
            </button>
          </div>
        </div>

        {auditBanner && (
          <div
            className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${
              auditBanner.alert
                ? 'bg-red-50 dark:bg-red-950/35 border-red-300 dark:border-red-900 text-red-800 dark:text-red-200'
                : 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-300 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {auditBanner.alert ? (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{auditBanner.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-stone-500">شمارش فیزیکی گنجینه (دفتری: {buckets.vault}g)</span>
            <input
              type="number"
              step="0.01"
              value={countedVault}
              onChange={(e) => setCountedVault(Number(e.target.value))}
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
          </label>
          <label className="space-y-1">
            <span className="text-stone-500">شمارش فیزیکی ویترین (دفتری: {buckets.showcase}g)</span>
            <input
              type="number"
              step="0.01"
              value={countedShowcase}
              onChange={(e) => setCountedShowcase(Number(e.target.value))}
              dir="ltr"
              className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
          </label>
          <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
            <div className="text-stone-500">اختلاف لحظه‌ای</div>
            <div
              className={`text-base font-bold font-numeric mt-0.5 ${
                previewVariance.alertTriggered
                  ? 'text-red-700 dark:text-red-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {previewVariance.totalVarianceGrams > 0 ? '+' : ''}
              {previewVariance.totalVarianceGrams} g
            </div>
          </div>
          <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
            <div className="text-stone-500">ارزش ریالی مغایرت</div>
            <div className="text-base font-bold mt-0.5">
              <span className="font-numeric">{previewVariance.varianceToman.toLocaleString('fa-IR')}</span> ت
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={auditNotes}
            onChange={(e) => setAuditNotes(e.target.value)}
            placeholder="توضیحات انبارگردان، شماره پلمپ یا علت مغایرت..."
            className="flex-1 min-w-[240px] px-3 py-2 rounded-lg text-xs bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
          />
          <button
            type="submit"
            className={`px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap ${
              previewVariance.alertTriggered
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {previewVariance.alertTriggered ? 'ثبت گزارش هشدار مغایرت' : 'تایید و ثبت انبارگردانی امروز'}
          </button>
        </div>
      </form>

      {/* Custody Holdings Table */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] overflow-x-auto">
        <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 font-bold text-sm">
          طلاهای خارج از گنجینه (نزد مشتریان و کارگاه‌ها)
        </div>
        <table className="w-full text-right text-xs min-w-[700px]">
          <thead className="bg-stone-50 dark:bg-stone-900 text-stone-600 dark:text-stone-400 border-b border-stone-200 dark:border-stone-800">
            <tr>
              <th className="py-2.5 px-4 font-semibold">کد رسید</th>
              <th className="py-2.5 px-4 font-semibold">تحویل‌گیرنده</th>
              <th className="py-2.5 px-4 font-semibold">نوع / رسته</th>
              <th className="py-2.5 px-4 font-semibold">وزن ۱۸ عیار</th>
              <th className="py-2.5 px-4 font-semibold">موعد برگشت</th>
              <th className="py-2.5 px-4 font-semibold">وضعیت</th>
              <th className="py-2.5 px-4 font-semibold">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            {custodyHoldings.map((h) => (
              <tr key={h.id}>
                <td className="py-2.5 px-4 font-numeric font-bold">{h.receiptCode}</td>
                <td className="py-2.5 px-4">
                  <div className="font-semibold">{h.holderName}</div>
                  <div className="text-[11px] text-stone-500">{h.itemTitle}</div>
                </td>
                <td className="py-2.5 px-4">
                  <div>{h.holderType}</div>
                  <div className="text-[11px] text-stone-500">{h.goldClass}</div>
                </td>
                <td className="py-2.5 px-4 font-numeric font-bold">{h.weightGrams18} g</td>
                <td className="py-2.5 px-4 font-numeric">{h.dueReturnDate}</td>
                <td className="py-2.5 px-4">
                  <span
                    className={
                      h.status === 'برگشت به گنجینه'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : 'text-amber-700 dark:text-amber-400 font-medium'
                    }
                  >
                    {h.status}
                  </span>
                </td>
                <td className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => handleToggleReturn(h.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {h.status === 'در دست مشتری/همکار' ? 'برگشت به گنجینه' : 'بازگردانی به امانی'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Immutable Audit History */}
      <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] overflow-x-auto">
        <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 font-bold text-sm">
          دفتر ثبت غیرقابل‌تغییر انبارگردانی‌های روزانه
        </div>
        <table className="w-full text-right text-xs min-w-[700px]">
          <thead className="bg-stone-50 dark:bg-stone-900 text-stone-600 dark:text-stone-400 border-b border-stone-200 dark:border-stone-800">
            <tr>
              <th className="py-2.5 px-4 font-semibold">تاریخ</th>
              <th className="py-2.5 px-4 font-semibold">انبارگردان</th>
              <th className="py-2.5 px-4 font-semibold">گنجینه (شمارش/دفتری)</th>
              <th className="py-2.5 px-4 font-semibold">مشتری / کارگاه</th>
              <th className="py-2.5 px-4 font-semibold">مغایرت</th>
              <th className="py-2.5 px-4 font-semibold">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
            {audits.map((a) => (
              <tr key={a.id}>
                <td className="py-2.5 px-4 font-numeric">{a.date}</td>
                <td className="py-2.5 px-4">{a.operatorName}</td>
                <td className="py-2.5 px-4 font-numeric">
                  {a.countedVaultGrams} / {a.bookVaultGrams} g
                </td>
                <td className="py-2.5 px-4 font-numeric">
                  {a.inCustomerHandsGrams} / {a.inWorkshopGrams} g
                </td>
                <td className="py-2.5 px-4 font-numeric font-bold">
                  {a.varianceGrams > 0 ? '+' : ''}
                  {a.varianceGrams} g
                </td>
                <td className="py-2.5 px-4">
                  <div
                    className={
                      a.status === 'هشدار مغایرت'
                        ? 'text-red-700 dark:text-red-400 font-semibold'
                        : 'text-emerald-700 dark:text-emerald-400 font-medium'
                    }
                  >
                    {a.status}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">{a.notes}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
