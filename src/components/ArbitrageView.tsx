import { useMemo, useState } from 'react';
import { CheckCircle2, ShieldCheck, Sliders, Trash2 } from 'lucide-react';
import type {
  ArbitrageExecutionRecord,
  ArbitrageFamily,
  ArbitrageOpportunity,
} from '../types/gold';
import { buildLowImpactPlan } from '../utils/arbitrageEngine';
import { formatNumericLtr, formatPercentFa, formatToman } from '../utils/goldMath';

interface ArbitrageViewProps {
  opportunities: ArbitrageOpportunity[];
  executionLog: ArbitrageExecutionRecord[];
  onRecordExecution: (record: ArbitrageExecutionRecord) => void;
  onUpdateExecutionStatus: (id: string, status: ArbitrageExecutionRecord['status']) => void;
  onDeleteExecution: (id: string) => void;
}

const FAMILY_FILTERS: Array<{ id: 'all' | ArbitrageFamily; label: string }> = [
  { id: 'all', label: 'همه مسیرها' },
  { id: 'platform_vs_mazaneh', label: 'پلتفرم و سنتی' },
  { id: 'etf_vs_spot', label: 'صندوق‌های طلا' },
  { id: 'fx_ounce_parity', label: 'انس و تتر' },
  { id: 'coin_bubble', label: 'حباب سکه' },
  { id: 'provincial', label: 'بین‌استانی' },
];

export function ArbitrageView({
  opportunities,
  executionLog,
  onRecordExecution,
  onUpdateExecutionStatus,
  onDeleteExecution,
}: ArbitrageViewProps) {
  const [familyFilter, setFamilyFilter] = useState<'all' | ArbitrageFamily>('all');
  const [onlyProfitable, setOnlyProfitable] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(opportunities[0]?.id ?? '');
  const [targetGrams, setTargetGrams] = useState(150);
  const [maxVenueImpactPct, setMaxVenueImpactPct] = useState(10);
  const [intervalMinutes, setIntervalMinutes] = useState(15);
  const [justRecordedMsg, setJustRecordedMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return opportunities.filter((o) => {
      if (familyFilter !== 'all' && o.family !== familyFilter) return false;
      if (onlyProfitable && !o.isProfitable) return false;
      return true;
    });
  }, [opportunities, familyFilter, onlyProfitable]);

  const activeOpp = useMemo(() => {
    return (
      filtered.find((o) => o.id === selectedId) ||
      opportunities.find((o) => o.id === selectedId) ||
      filtered[0] ||
      opportunities[0] ||
      null
    );
  }, [filtered, opportunities, selectedId]);

  const plan = useMemo(() => {
    if (!activeOpp) return null;
    return buildLowImpactPlan(activeOpp, targetGrams, maxVenueImpactPct, intervalMinutes);
  }, [activeOpp, targetGrams, maxVenueImpactPct, intervalMinutes]);

  const handleSavePlan = () => {
    if (!activeOpp || !plan) return;
    const now = new Date();
    const record: ArbitrageExecutionRecord = {
      id: `arb_${Date.now()}`,
      createdAt: `${now.toLocaleDateString('fa-IR')} - ${now.toLocaleTimeString('fa-IR', {
        hour: '2-digit',
        minute: '2-digit',
      })}`,
      title: activeOpp.title,
      buyVenueName: activeOpp.buyVenueName,
      sellVenueName: activeOpp.sellVenueName,
      targetGrams: plan.targetGrams,
      sliceCount: plan.slices.length,
      maxVenueImpactPct: plan.maxVenueImpactPct,
      estimatedNetProfitToman: Math.round(plan.estimatedNetProfitToman),
      estimatedNetPct: activeOpp.netProfitPct - plan.slicedSlippagePct,
      status: 'در حال اجرا',
    };
    onRecordExecution(record);
    setJustRecordedMsg(`برنامه تقسیم‌شده ${formatNumericLtr(plan.targetGrams, 0)} گرمی در دفتر اجرای آربیتراژ ثبت شد.`);
    setTimeout(() => setJustRecordedMsg(null), 4500);
  };

  const profitableCount = opportunities.filter((o) => o.isProfitable).length;

  return (
    <div className="space-y-6">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            موتور آربیتراژ آرام و کم‌اثر
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
            شناسایی شفاف اختلاف قیمت در کل بازار طلای ایران و تقسیم هوشمند سفارش‌ها (TWAP) برای
            جلوگیری از شوک قیمتی، افت نقدینگی و هرگونه آسیب به طلافروشان و همکاران.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {profitableCount.toLocaleString('fa-IR')} مسیر سودآور پس از کسر کارمزد
          <span className="mx-2" aria-hidden="true">·</span>
          حالت تحلیلی و ثبت شبیه‌سازی
        </div>
      </section>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
          {FAMILY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFamilyFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                familyFilter === f.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 select-none cursor-pointer">
          <input
            type="checkbox"
            checked={onlyProfitable}
            onChange={(e) => setOnlyProfitable(e.target.checked)}
            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
          />
          فقط مسیرهای با سود خالص مثبت
        </label>
      </div>

      {/* Spread Matrix Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            فرصت‌های اسکن‌شده بین بازارها
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            برای طراحی برنامه تقسیم کم‌اثر، روی یک ردیف کلیک کنید
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="text-right font-medium px-5 py-3">مسیر و دسته</th>
                <th className="text-left font-medium px-4 py-3">خرید (گرم ۱۸)</th>
                <th className="text-left font-medium px-4 py-3">فروش (گرم ۱۸)</th>
                <th className="text-left font-medium px-4 py-3">اسپرد ناخالص</th>
                <th className="text-left font-medium px-4 py-3">جمع کارمزد</th>
                <th className="text-left font-medium px-4 py-3">سود خالص</th>
                <th className="text-right font-medium px-5 py-3">وضعیت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    در این فیلتر فرصت منطبقی یافت نشد. فیلتر «فقط مسیرهای سودآور» را خاموش کنید تا همه اسپردها نمایش داده شوند.
                  </td>
                </tr>
              ) : (
                filtered.slice(0, 14).map((opp) => {
                  const isSelected = activeOpp?.id === opp.id;
                  return (
                    <tr
                      key={opp.id}
                      onClick={() => setSelectedId(opp.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-amber-50/70 dark:bg-amber-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {opp.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {opp.familyLabel} · عمق امن {opp.maxSafeDepthGrams} گرم · تسویه {opp.settlementHours} ساعت
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric text-slate-700 dark:text-slate-300">
                        {formatToman(opp.buyPricePerGram18)}
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric text-slate-700 dark:text-slate-300">
                        {formatToman(opp.sellPricePerGram18)}
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric text-slate-700 dark:text-slate-300">
                        {formatPercentFa(opp.grossSpreadPct, 2)}
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric text-slate-500 dark:text-slate-400">
                        {formatPercentFa(opp.totalCostPct, 2, false)}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-left font-numeric font-semibold ${
                          opp.isProfitable
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatPercentFa(opp.netProfitPct, 2)}
                      </td>
                      <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                        {opp.isProfitable ? (
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            سودآور · ریسک {opp.riskLevel}
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">زیر سربه‌سر</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Low-Impact TWAP Order Slicer */}
      {activeOpp && plan && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-amber-700 dark:text-amber-400 text-sm font-medium">
                <ShieldCheck className="w-4 h-4" />
                پروتکل اجرای آرام و ضد‌تنش (Low-Impact Slicing)
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeOpp.title}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{activeOpp.rationale}</p>
            </div>
            <button
              type="button"
              onClick={handleSavePlan}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-500 px-5 py-2.5 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
            >
              ثبت برنامه تقسیم‌شده در دفتر اجرا
            </button>
          </div>

          {justRecordedMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {justRecordedMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <label className="space-y-2 block">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  حجم هدف معامله (گرم ۱۸ عیار)
                </span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {targetGrams} g
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={800}
                step={10}
                value={targetGrams}
                onChange={(e) => setTargetGrams(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </label>

            <label className="space-y-2 block">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  سقف سهم هر پله از عمق همکار
                </span>
                <span className="font-numeric font-semibold text-amber-700 dark:text-amber-400">
                  {maxVenueImpactPct}%
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={25}
                step={1}
                value={maxVenueImpactPct}
                onChange={(e) => setMaxVenueImpactPct(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </label>

            <label className="space-y-2 block">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  فاصله زمانی بین پله‌ها (دقیقه)
                </span>
                <span className="font-numeric font-semibold text-slate-900 dark:text-white">
                  {intervalMinutes} min
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                step={5}
                value={intervalMinutes}
                onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                className="w-full accent-amber-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-slate-100 dark:border-slate-800 py-5">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">تعداد پله‌های متعادل</div>
              <div className="mt-1 font-numeric text-xl font-semibold text-slate-900 dark:text-white">
                {plan.slices.length} پله
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                مدت کل: {plan.totalDurationMinutes.toLocaleString('fa-IR')} دقیقه
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">کاهش اسلیپیج با تقسیم سفارش</div>
              <div className="mt-1 font-numeric text-xl font-semibold text-emerald-700 dark:text-emerald-400">
                {formatPercentFa(plan.slippageSavedPct, 3, false)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                یک‌باره {plan.lumpSumSlippagePct.toFixed(2)}٪ در برابر آرام {plan.slicedSlippagePct.toFixed(2)}٪
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">کل کارمزد و هزینه تسویه</div>
              <div className="mt-1 font-numeric text-xl font-semibold text-slate-900 dark:text-white">
                {formatToman(plan.estimatedFeesToman)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">تومان</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">برآورد سود خالص کل</div>
              <div
                className={`mt-1 font-numeric text-xl font-semibold ${
                  plan.estimatedNetProfitToman >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {formatToman(plan.estimatedNetProfitToman)}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">تومان پس از اسلیپیج</div>
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {plan.safetyNote}
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="text-right font-medium px-4 py-2.5">پله</th>
                  <th className="text-right font-medium px-4 py-2.5">زمان اجرا</th>
                  <th className="text-left font-medium px-4 py-2.5">حجم (گرم)</th>
                  <th className="text-left font-medium px-4 py-2.5">سهم از عمق همکار</th>
                  <th className="text-left font-medium px-4 py-2.5">خرید برآوردی</th>
                  <th className="text-left font-medium px-4 py-2.5">فروش برآوردی</th>
                  <th className="text-left font-medium px-4 py-2.5">سود خالص پله</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {plan.slices.map((s) => (
                  <tr key={s.sliceIndex} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      #{s.sliceIndex}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {s.scheduledMinuteOffset === 0
                        ? 'فوری (دقیقه ۰)'
                        : `+${s.scheduledMinuteOffset.toLocaleString('fa-IR')} دقیقه`}
                    </td>
                    <td className="px-4 py-2.5 text-left font-numeric text-slate-900 dark:text-white">
                      {formatNumericLtr(s.grams, 2)}
                    </td>
                    <td className="px-4 py-2.5 text-left font-numeric text-amber-700 dark:text-amber-400">
                      {formatNumericLtr(s.venueImpactPct, 1)}%
                    </td>
                    <td className="px-4 py-2.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                      {formatToman(s.expectedBuyPrice)}
                    </td>
                    <td className="px-4 py-2.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                      {formatToman(s.expectedSellPrice)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-left font-numeric font-medium ${
                        s.expectedNetToman >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formatToman(s.expectedNetToman)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Paper Execution Log */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            دفتر ثبت و رصد چرخه‌های آربیتراژ
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {executionLog.length.toLocaleString('fa-IR')} مورد ثبت‌شده
          </span>
        </div>
        <div className="overflow-x-auto">
          {executionLog.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              هنوز هیچ برنامه آربیتراژی ثبت نشده است. از بخش بالا یک مسیر انتخاب کنید و دکمه «ثبت برنامه تقسیم‌شده» را بزنید.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="text-right font-medium px-5 py-3">مسیر و زمان</th>
                  <th className="text-left font-medium px-4 py-3">حجم کل</th>
                  <th className="text-left font-medium px-4 py-3">پله / سقف اثر</th>
                  <th className="text-left font-medium px-4 py-3">سود برآوردی</th>
                  <th className="text-right font-medium px-4 py-3">وضعیت</th>
                  <th className="text-left font-medium px-5 py-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {executionLog.map((rec) => (
                  <tr key={rec.id}>
                    <td className="px-5 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{rec.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{rec.createdAt}</div>
                    </td>
                    <td className="px-4 py-3 text-left font-numeric text-slate-800 dark:text-slate-200">
                      {formatNumericLtr(rec.targetGrams, 0)} g
                    </td>
                    <td className="px-4 py-3 text-left font-numeric text-xs text-slate-600 dark:text-slate-400">
                      {rec.sliceCount} / {rec.maxVenueImpactPct}%
                    </td>
                    <td
                      className={`px-4 py-3 text-left font-numeric font-medium ${
                        rec.estimatedNetProfitToman >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formatToman(rec.estimatedNetProfitToman)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`وضعیت ${rec.title}`}
                        value={rec.status}
                        onChange={(e) =>
                          onUpdateExecutionStatus(
                            rec.id,
                            e.target.value as ArbitrageExecutionRecord['status']
                          )
                        }
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="در حال اجرا">در حال اجرا</option>
                        <option value="تکمیل‌شده">تکمیل‌شده</option>
                        <option value="لغو‌شده">لغو‌شده</option>
                      </select>
                    </td>
                    <td className="px-5 py-3 text-left">
                      <button
                        type="button"
                        onClick={() => onDeleteExecution(rec.id)}
                        aria-label={`حذف ${rec.title}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
