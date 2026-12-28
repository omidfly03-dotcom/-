import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { AssayRecord, MarketRates, WeightUnit } from '../types/gold';
import {
  calculateAlloying,
  calculateTradeIn,
  convertPurityWeight,
  convertWeight,
  formatNumericLtr,
  formatToman,
  mazanehToGram18,
  UNIT_LABELS,
} from '../utils/goldMath';

interface AssayLabViewProps {
  rates: MarketRates;
  records: AssayRecord[];
  onAddRecord: (rec: AssayRecord) => void;
  onDeleteRecord: (id: string) => void;
  converterWeight: number;
  converterFromPurity: number;
  converterToPurity: number;
  onUpdateConverter: (patch: { weight?: number; fromPurity?: number; toPurity?: number }) => void;
}

const PRESET_PURITIES = [705, 740, 750, 875, 900, 916, 995, 999.9];

export function AssayLabView({
  rates,
  records,
  onAddRecord,
  onDeleteRecord,
  converterWeight,
  converterFromPurity,
  converterToPurity,
  onUpdateConverter,
}: AssayLabViewProps) {
  const [unitValue, setUnitValue] = useState(1);
  const [fromUnit, setFromUnit] = useState<WeightUnit>('mithqal_seirafi');
  const [angSearch, setAngSearch] = useState('');

  // Trade-in calculator
  const [oldWeight, setOldWeight] = useState(8);
  const [oldPurity, setOldPurity] = useState(750);
  const [oldDiscountPct, setOldDiscountPct] = useState(1);
  const [newWeight, setNewWeight] = useState(10);
  const [newMakingFeePct, setNewMakingFeePct] = useState(14);

  // Add Assay record form
  const [angCode, setAngCode] = useState('');
  const [labName, setLabName] = useState('آزمایشگاه ری‌گیری نمونه تهران');
  const [grossWeight, setGrossWeight] = useState('');
  const [statedPurity, setStatedPurity] = useState('750');
  const [testedPurity, setTestedPurity] = useState('750');
  const [sellerName, setSellerName] = useState('');

  const gram18 = Math.round(mazanehToGram18(rates.mazanehToman));

  const convertedPurityGrams = useMemo(
    () => convertPurityWeight(converterWeight, converterFromPurity, converterToPurity),
    [converterWeight, converterFromPurity, converterToPurity]
  );

  const alloyResult = useMemo(
    () => calculateAlloying(converterWeight, converterFromPurity, converterToPurity),
    [converterWeight, converterFromPurity, converterToPurity]
  );

  const tradeIn = useMemo(
    () =>
      calculateTradeIn({
        oldWeightGrams: oldWeight,
        oldPurity,
        oldBuyDiscountPct: oldDiscountPct,
        newInput: {
          kind: 'new_jewelry',
          weightGrams: newWeight,
          purity: 750,
          gram18Price: gram18,
          feeMode: 'percent',
          makingFeeValue: newMakingFeePct,
          profitPct: 7,
          vatPct: 10,
        },
      }),
    [oldWeight, oldPurity, oldDiscountPct, newWeight, newMakingFeePct, gram18]
  );

  const filteredRecords = useMemo(() => {
    const q = angSearch.trim();
    if (!q) return records;
    return records.filter(
      (r) => r.angCode.includes(q) || r.labName.includes(q) || r.sellerName.includes(q)
    );
  }, [records, angSearch]);

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const g = Number(grossWeight);
    const sp = Number(statedPurity);
    const tp = Number(testedPurity);
    if (!angCode.trim() || g <= 0 || sp <= 0 || tp <= 0) return;
    const diff = Math.abs(tp - sp);
    const status: AssayRecord['status'] =
      diff <= 1.5 ? 'تایید‌شده' : diff <= 6 ? 'اختلاف جزئی' : 'نیاز به بازآزمایی';
    onAddRecord({
      id: `as_${Date.now()}`,
      date: new Date().toLocaleDateString('fa-IR'),
      angCode: angCode.trim(),
      labName: labName.trim() || 'آزمایشگاه ری‌گیری',
      grossWeightGrams: g,
      statedPurity: sp,
      testedPurity: tp,
      sellerName: sellerName.trim() || 'ثبت مستقیم',
      status,
    });
    setAngCode('');
    setGrossWeight('');
    setSellerName('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          آزمایشگاه ری‌گیری، انگ و مبدل عیار
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          تبدیل دقیق واحدهای سنتی و جهانی، محاسبه ذوب و شمش‌ریزی (تغییر عیار)، تعویض طلای دست‌دوم و بایگانی کد انگ.
        </p>
      </div>

      {/* Carat & Alloying Matrix */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            مبدل عیار و محاسبه‌گر ذوب (افزودن شمش یا آلیاژ)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">وزن فعلی (گرم)</span>
              <input
                type="number"
                step="0.01"
                value={converterWeight}
                onChange={(e) => onUpdateConverter({ weight: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">عیار مبدا</span>
              <select
                value={converterFromPurity}
                onChange={(e) => onUpdateConverter({ fromPurity: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              >
                {PRESET_PURITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">عیار مقصد</span>
              <select
                value={converterToPurity}
                onChange={(e) => onUpdateConverter({ toPurity: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              >
                {PRESET_PURITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">وزن معادل در عیار مقصد:</span>
              <span className="font-numeric text-xl font-bold text-amber-700 dark:text-amber-400">
                {formatNumericLtr(convertedPurityGrams, 3)} g
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-4 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-100">
                فرمول ذوب برای رسیدن از عیار {converterFromPurity} به {converterToPurity}:
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                افزودنی لازم: {alloyResult.additiveLabel} — مقدار:{' '}
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {formatNumericLtr(alloyResult.addGrams, 3)} g
                </span>
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                وزن نهایی پس از ذوب:{' '}
                <span className="font-numeric">{formatNumericLtr(alloyResult.finalWeightGrams, 3)} g</span>
              </div>
            </div>
          </div>
        </div>

        {/* Weight Units Converter */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            تبدیل واحدهای سنتی و بین‌المللی وزن
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">مقدار</span>
              <input
                type="number"
                step="0.01"
                value={unitValue}
                onChange={(e) => setUnitValue(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">واحد مبدا</span>
              <select
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value as WeightUnit)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {(Object.keys(UNIT_LABELS) as WeightUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {(Object.keys(UNIT_LABELS) as WeightUnit[]).map((u) => (
              <div key={u} className="py-2.5 flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">{UNIT_LABELS[u]}</span>
                <span className="font-numeric font-medium text-slate-900 dark:text-white">
                  {formatNumericLtr(convertWeight(unitValue, fromUnit, u), u === 'sout' ? 0 : 4)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trade-In / Scrap Calculator */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          محاسبه‌گر تعویض طلای کهنه / دست‌دوم با طلای نو
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">وزن طلای کهنه (گرم)</span>
            <input
              type="number"
              step="0.01"
              value={oldWeight}
              onChange={(e) => setOldWeight(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">عیار کهنه</span>
            <input
              type="number"
              value={oldPurity}
              onChange={(e) => setOldPurity(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">کسر عرفی خرید کهنه (٪)</span>
            <input
              type="number"
              step="0.2"
              value={oldDiscountPct}
              onChange={(e) => setOldDiscountPct(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">وزن طلای نو (گرم)</span>
            <input
              type="number"
              step="0.01"
              value={newWeight}
              onChange={(e) => setNewWeight(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">اجرت نو (٪)</span>
            <input
              type="number"
              step="0.5"
              value={newMakingFeePct}
              onChange={(e) => setNewMakingFeePct(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">ارزش خرید طلای کهنه</div>
            <div className="font-numeric text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatToman(tradeIn.oldValueToman)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">ارزش فاکتور طلای نو (با سود ۷٪ و مالیات ۱۰٪)</div>
            <div className="font-numeric text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
              {formatToman(tradeIn.newValueToman)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">
              {tradeIn.payableByCustomerToman >= 0 ? 'مبلغ پرداختی مشتری' : 'مبلغ پرداختی به مشتری'}
            </div>
            <div className="font-numeric text-lg font-bold text-amber-700 dark:text-amber-400 mt-0.5">
              {formatToman(Math.abs(tradeIn.payableByCustomerToman))} تومان
            </div>
          </div>
        </div>
      </section>

      {/* Ang / Assay Registry */}
      <section className="space-y-4">
        <form
          onSubmit={handleAddRecord}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              ثبت برگه ری‌گیری و استعلام کد انگ
            </h2>
            <input
              type="search"
              value={angSearch}
              onChange={(e) => setAngSearch(e.target.value)}
              placeholder="جستجوی کد انگ یا نام آزمایشگاه..."
              aria-label="جستجوی کد انگ"
              className="w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">کد انگ</span>
              <input
                required
                value={angCode}
                onChange={(e) => setAngCode(e.target.value)}
                placeholder="893412"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">آزمایشگاه</span>
              <input
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">وزن ناخالص (گرم)</span>
              <input
                required
                type="number"
                step="0.01"
                value={grossWeight}
                onChange={(e) => setGrossWeight(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">عیار ادعایی / آزمایش</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={statedPurity}
                  onChange={(e) => setStatedPurity(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-sm font-numeric"
                />
                <input
                  type="number"
                  step="0.1"
                  value={testedPurity}
                  onChange={(e) => setTestedPurity(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-sm font-numeric"
                />
              </div>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">فروشنده</span>
              <input
                value={sellerName}
                onChange={(e) => setSellerName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white"
            >
              ثبت انگ
            </button>
          </div>
        </form>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="text-right font-medium px-5 py-3">کد انگ و تاریخ</th>
                  <th className="text-right font-medium px-4 py-3">آزمایشگاه / فروشنده</th>
                  <th className="text-left font-medium px-4 py-3">وزن (گرم)</th>
                  <th className="text-left font-medium px-4 py-3">عیار ادعایی / واقعی</th>
                  <th className="text-right font-medium px-4 py-3">وضعیت</th>
                  <th className="text-left font-medium px-5 py-3">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3">
                      <div className="font-numeric font-semibold text-slate-900 dark:text-white">{r.angCode}</div>
                      <div className="text-xs text-slate-500">{r.date}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800 dark:text-slate-200">{r.labName}</div>
                      <div className="text-xs text-slate-500">{r.sellerName}</div>
                    </td>
                    <td className="px-4 py-3 text-left font-numeric text-slate-800 dark:text-slate-200">
                      {formatNumericLtr(r.grossWeightGrams, 2)}
                    </td>
                    <td className="px-4 py-3 text-left font-numeric text-slate-700 dark:text-slate-300">
                      {r.statedPurity} / <strong className="text-slate-900 dark:text-white">{r.testedPurity}</strong>
                    </td>
                    <td
                      className={`px-4 py-3 text-xs font-medium ${
                        r.status === 'تایید‌شده'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : r.status === 'اختلاف جزئی'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {r.status}
                    </td>
                    <td className="px-5 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(r.id)}
                        aria-label={`حذف انگ ${r.angCode}`}
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
