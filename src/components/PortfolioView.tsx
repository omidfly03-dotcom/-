import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Trash2 } from 'lucide-react';
import type { MarketRates, PortfolioPosition } from '../types/gold';
import {
  formatNumericLtr,
  formatPercentFa,
  formatToman,
  formatTomanCompact,
  MAZANEH_TO_GRAM18_FACTOR,
  mazanehToGram18,
} from '../utils/goldMath';

interface PortfolioViewProps {
  rates: MarketRates;
  positions: PortfolioPosition[];
  onAddPosition: (pos: PortfolioPosition) => void;
  onDeletePosition: (id: string) => void;
}

const ASSET_LABELS: Record<PortfolioPosition['assetType'], string> = {
  physical: 'شمش و طلای فیزیکی',
  abshodeh: 'طلای آبشده',
  platform: 'پلتفرم‌های آنلاین',
  etf: 'صندوق طلای بورسی',
  coin: 'سکه طلا',
};

const SLICE_COLORS = ['#d97706', '#0f766e', '#334155', '#b45309', '#64748b'];

export function PortfolioView({
  rates,
  positions,
  onAddPosition,
  onDeletePosition,
}: PortfolioViewProps) {
  const currentGram18 = mazanehToGram18(rates.mazanehToman);
  const [title, setTitle] = useState('');
  const [assetType, setAssetType] = useState<PortfolioPosition['assetType']>('platform');
  const [venueLabel, setVenueLabel] = useState('میلی');
  const [weightGrams18, setWeightGrams18] = useState('');
  const [avgBuyPrice, setAvgBuyPrice] = useState(String(Math.round(currentGram18)));

  const stats = useMemo(() => {
    let totalWeight = 0;
    let totalCost = 0;
    let currentValue = 0;
    const byType: Record<string, number> = {};

    for (const p of positions) {
      totalWeight += p.weightGrams18;
      const cost = p.weightGrams18 * p.avgBuyPricePerGram18;
      const val = p.weightGrams18 * currentGram18;
      totalCost += cost;
      currentValue += val;
      byType[p.assetType] = (byType[p.assetType] || 0) + val;
    }

    const pnl = currentValue - totalCost;
    const pnlPct = totalCost > 0 ? (pnl / totalCost) * 100 : 0;
    const chartData = Object.entries(byType).map(([type, val]) => ({
      name: ASSET_LABELS[type as PortfolioPosition['assetType']] || type,
      value: Math.round(val),
    }));

    return { totalWeight, totalCost, currentValue, pnl, pnlPct, chartData };
  }, [positions, currentGram18]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(weightGrams18);
    const price = Number(avgBuyPrice);
    if (!title.trim() || w <= 0 || price <= 0) return;

    onAddPosition({
      id: `pf_${Date.now()}`,
      title: title.trim(),
      assetType,
      venueLabel: venueLabel.trim() || 'ثبت مستقیم',
      weightGrams18: w,
      avgBuyPricePerGram18: price,
      addedAt: new Date().toLocaleDateString('fa-IR'),
    });
    setTitle('');
    setWeightGrams18('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          سبد دارایی یکپارچه طلا و صندوق‌ها
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          تجمیع دارایی‌های فیزیکی، آبشده، پلتفرم‌های آنلاین (میلی، طلاسی، تکنوگلد)، سکه و صندوق‌های بورسی (عیار، لوتوس، کهربا).
        </p>
      </div>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">ارزش روز کل سبد</div>
          <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatTomanCompact(stats.currentValue)}
          </div>
          <div className="mt-1 text-xs text-slate-500">تومان</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">مجموع وزن معادل ۱۸ عیار</div>
          <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatNumericLtr(stats.totalWeight, 2)} g
          </div>
          <div className="mt-1 text-xs text-slate-500">
            معادل {formatNumericLtr(stats.totalWeight / MAZANEH_TO_GRAM18_FACTOR, 2)} مثقال ۱۷ عیار
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">بهای تمام‌شده کل</div>
          <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatTomanCompact(stats.totalCost)}
          </div>
          <div className="mt-1 text-xs text-slate-500">تومان</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">سود و زیان تحقق‌نیافته</div>
          <div
            className={`mt-2 font-numeric text-2xl font-semibold ${
              stats.pnl >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {formatPercentFa(stats.pnlPct, 2)}
          </div>
          <div className="mt-1 text-xs font-numeric text-slate-500">
            {formatToman(stats.pnl)} تومان
          </div>
        </div>
      </section>

      {/* Allocation Donut + Add Position */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            ترکیب وزنی سبد بر حسب نوع دارایی
          </h2>
          <div className="h-[240px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={2}
                  isAnimationActive={false}
                >
                  {stats.chartData.map((entry, idx) => (
                    <Cell key={entry.name} fill={SLICE_COLORS[idx % SLICE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => [`${formatToman(Number(v ?? 0))} تومان`, 'ارزش روز']}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                    direction: 'rtl',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 space-y-1.5 text-xs">
            {stats.chartData.map((entry, idx) => {
              const share = stats.currentValue > 0 ? (entry.value / stats.currentValue) * 100 : 0;
              return (
                <div key={entry.name} className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: SLICE_COLORS[idx % SLICE_COLORS.length] }}
                    />
                    {entry.name}
                  </span>
                  <span className="font-numeric text-slate-500 dark:text-slate-400">
                    {formatPercentFa(share, 1, false)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            افزودن دارایی جدید به سبد
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">عنوان دارایی</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: خرید صندوق کهربا یا طلای طلاسی"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">نوع دارایی</span>
              <select
                value={assetType}
                onChange={(e) => setAssetType(e.target.value as PortfolioPosition['assetType'])}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {(Object.keys(ASSET_LABELS) as PortfolioPosition['assetType'][]).map((k) => (
                  <option key={k} value={k}>
                    {ASSET_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">بستر / محل نگهداری</span>
              <input
                value={venueLabel}
                onChange={(e) => setVenueLabel(e.target.value)}
                placeholder="میلی / طلاسی / گاوصندوق / بورس"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">وزن معادل ۱۸ عیار (گرم)</span>
              <input
                required
                type="number"
                step="0.01"
                min={0.01}
                value={weightGrams18}
                onChange={(e) => setWeightGrams18(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                میانگین قیمت خرید هر گرم ۱۸ (تومان)
              </span>
              <input
                required
                type="number"
                min={1}
                value={avgBuyPrice}
                onChange={(e) => setAvgBuyPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-amber-600 hover:bg-amber-500 px-5 py-2.5 text-sm font-medium text-white transition-colors"
          >
            ثبت در سبد دارایی
          </button>
        </form>
      </section>

      {/* Holdings Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="text-right font-medium px-5 py-3">دارایی / بستر</th>
                <th className="text-left font-medium px-4 py-3">وزن (گرم ۱۸)</th>
                <th className="text-left font-medium px-4 py-3">میانگین خرید</th>
                <th className="text-left font-medium px-4 py-3">ارزش روز (تومان)</th>
                <th className="text-left font-medium px-4 py-3">بازدهی</th>
                <th className="text-left font-medium px-5 py-3">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {positions.map((p) => {
                const val = p.weightGrams18 * currentGram18;
                const cost = p.weightGrams18 * p.avgBuyPricePerGram18;
                const pnlPct = cost > 0 ? ((val - cost) / cost) * 100 : 0;
                return (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{p.title}</div>
                      <div className="text-xs text-slate-500">
                        {ASSET_LABELS[p.assetType]} · {p.venueLabel} · {p.addedAt}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric text-slate-800 dark:text-slate-200">
                      {formatNumericLtr(p.weightGrams18, 2)} g
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                      {formatToman(p.avgBuyPricePerGram18)}
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric font-medium text-slate-900 dark:text-white">
                      {formatToman(val)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-left font-numeric font-semibold ${
                        pnlPct >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {formatPercentFa(pnlPct, 2)}
                    </td>
                    <td className="px-5 py-3.5 text-left">
                      <button
                        type="button"
                        onClick={() => onDeletePosition(p.id)}
                        aria-label={`حذف ${p.title}`}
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
      </section>
    </div>
  );
}
