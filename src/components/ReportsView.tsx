import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import type {
  ExpenseRecord,
  PeriodReportPoint,
  ReportPeriod,
  SavedInvoice,
} from '../types/gold';
import { buildProfitLossReport } from '../utils/accountingPrecision';
import { formatNumericLtr, formatPercentFa, formatToman } from '../utils/goldMath';
import { exportCsvFile } from '../utils/storage';

interface ReportsViewProps {
  period: ReportPeriod;
  onChangePeriod: (p: ReportPeriod) => void;
  baseSeries: Record<ReportPeriod, PeriodReportPoint[]>;
  invoices: SavedInvoice[];
  expenses: ExpenseRecord[];
  onUpdateExpenses: (items: ExpenseRecord[]) => void;
}

const PIE_COLORS = ['#d97706', '#0f766e', '#6366f1', '#64748b'];

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  daily: 'روزانه',
  weekly: 'هفتگی',
  monthly: 'ماهانه',
};

export function ReportsView({
  period,
  onChangePeriod,
  baseSeries,
  invoices,
  expenses,
  onUpdateExpenses,
}: ReportsViewProps) {
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseRecord['category']>('اجاره');
  const [expAmount, setExpAmount] = useState('');

  const report = useMemo(
    () =>
      buildProfitLossReport({
        period,
        baseSeries,
        liveInvoices: invoices,
        expenses,
      }),
    [period, baseSeries, invoices, expenses]
  );

  const waterfallData = useMemo(
    () => [
      { label: 'فروش کل', value: Math.round(report.revenueToman / 1_000_000), color: '#0f172a' },
      { label: 'بهای طلای خام', value: Math.round(report.rawGoldCostToman / 1_000_000), color: '#64748b' },
      { label: 'سود ناخالص', value: Math.round(report.grossProfitToman / 1_000_000), color: '#d97706' },
      { label: 'هزینه‌های جاری', value: Math.round(report.operatingExpensesToman / 1_000_000), color: '#e11d48' },
      { label: 'سود خالص', value: Math.max(0, Math.round(report.netProfitToman / 1_000_000)), color: '#059669' },
    ],
    [report]
  );

  const trendData = useMemo(
    () =>
      report.series.map((p) => ({
        label: p.label,
        revenueM: Math.round(p.revenueToman / 1_000_000),
        costM: Math.round(p.costToman / 1_000_000),
        profitM: Math.round(p.netProfitToman / 1_000_000),
      })),
    [report.series]
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(expAmount) || 0);
    if (!expTitle.trim() || amt <= 0) return;
    onUpdateExpenses([
      {
        id: `exp_${Date.now()}`,
        date: new Date().toLocaleDateString('fa-IR'),
        category: expCategory,
        title: expTitle.trim(),
        amountToman: amt,
      },
      ...expenses,
    ]);
    setExpTitle('');
    setExpAmount('');
  };

  const handleExportCsv = () => {
    exportCsvFile(
      `zarban-pnl-${period}.csv`,
      ['بازه', 'فروش کل (تومان)', 'بهای طلای خام (تومان)', 'سود خالص دوره (تومان)', 'وزن ۱۸ عیار (گرم)'],
      report.series.map((s) => [s.label, s.revenueToman, s.costToman, s.netProfitToman, s.goldGrams18])
    );
  };

  return (
    <div className="space-y-6 panel-enter">
      {/* Header & Period Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            گزارش جامع {PERIOD_LABELS[period]} و اینفوگرافیک سود و زیان
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            تحلیل دقیق درآمد، بهای تمام‌شده طلای خام، اجرت، هزینه‌های عملیاتی و سود خالص با محاسبات صحیح بدون خطای گرد کردن
          </p>
        </div>

        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-800/80 shrink-0">
            {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChangePeriod(p)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  period === p
                    ? 'bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            خروجی اکسل
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 px-3 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            چاپ گزارش
          </button>
        </div>
      </div>

      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="card-3d rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">درآمد کل فروش</div>
          <div className="mt-2 font-numeric text-xl font-bold text-slate-900 dark:text-white">
            {formatToman(report.revenueToman / 1_000_000)}
          </div>
          <div className="mt-1 text-xs text-slate-500">میلیون تومان</div>
        </div>

        <div className="card-3d rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">بهای طلای خام (COGS)</div>
          <div className="mt-2 font-numeric text-xl font-bold text-slate-700 dark:text-slate-300">
            {formatToman(report.rawGoldCostToman / 1_000_000)}
          </div>
          <div className="mt-1 text-xs text-slate-500">میلیون تومان</div>
        </div>

        <div className="card-3d rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">سود ناخالص (اجرت + سود)</div>
          <div className="mt-2 font-numeric text-xl font-bold text-amber-700 dark:text-amber-400">
            {formatToman(report.grossProfitToman / 1_000_000)}
          </div>
          <div className="mt-1 text-xs text-slate-500">میلیون تومان</div>
        </div>

        <div className="card-3d rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-5">
          <div className="text-xs text-emerald-800 dark:text-emerald-300">سود خالص پس از هزینه</div>
          <div className="mt-2 font-numeric text-xl font-bold text-emerald-700 dark:text-emerald-400">
            {formatToman(report.netProfitToman / 1_000_000)}
          </div>
          <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
            حاشیه سود: <span className="font-numeric">{formatPercentFa(report.netMarginPct, 2, false)}</span>
          </div>
        </div>

        <div className="card-3d rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">حجم طلای فروخته‌شده</div>
          <div className="mt-2 font-numeric text-xl font-bold text-slate-900 dark:text-white">
            {formatNumericLtr(report.goldSoldGrams18, 2)} g
          </div>
          <div className="mt-1 text-xs text-slate-500">معادل ۱۸ عیار (۷۵۰)</div>
        </div>
      </div>

      {/* Infographic Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Trend Area Chart */}
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              نمودار روند فروش و سود خالص ({PERIOD_LABELS[period]})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">واحد محور عمودی: میلیون تومان</p>
          </div>
          <div className="h-[280px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 20, left: 6, bottom: 4 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d97706" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={56} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                    direction: 'rtl',
                  }}
                />
                <Area type="monotone" dataKey="revenueM" name="فروش کل (م.ت)" stroke="#d97706" strokeWidth={2.4} fill="url(#revGrad)" isAnimationActive={false} />
                <Area type="monotone" dataKey="profitM" name="سود ناخالص (م.ت)" stroke="#059669" strokeWidth={2.2} fill="url(#profGrad)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Donut Chart */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 flex flex-col justify-between">
          <div className="mb-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              سهم فروش بر اساس رسته محصول
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">تلفیق آمار دوره با فاکتورهای جدید ثبت‌شده</p>
          </div>
          <div className="h-[210px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={report.categoryBreakdown}
                  dataKey="revenueToman"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={84}
                  paddingAngle={3}
                  isAnimationActive={false}
                >
                  {report.categoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: unknown) => `${formatToman(Number(v) / 1_000_000)} م.ت`}
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#f8fafc',
                    direction: 'rtl',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
            {report.categoryBreakdown.map((cat, idx) => (
              <div key={cat.name} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {cat.name}
                </span>
                <span className="text-[11px] text-slate-500 shrink-0">
                  سود:{' '}
                  <span className="font-numeric font-medium text-slate-900 dark:text-white">
                    {formatToman(cat.profitToman / 1_000_000)}
                  </span>{' '}
                  م.ت
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Profit & Loss Bridge Infographic Bar Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            اینفوگرافیک ساختار سود و زیان (از فروش کل تا سود خالص)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            مالیات ارزش افزوده وصول‌شده (تکلیفی دولت، خارج از سود):{' '}
            <span className="font-numeric font-semibold text-slate-800 dark:text-slate-200">
              {formatToman(report.vatCollectedToman)}
            </span>{' '}
            تومان
          </p>
        </div>
        <div className="h-[240px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={waterfallData} margin={{ top: 10, right: 20, left: 6, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} width={56} />
              <Tooltip
                formatter={(v: unknown) => `${formatToman(Number(v))} میلیون تومان`}
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#f8fafc',
                  direction: 'rtl',
                }}
              />
              <Bar dataKey="value" name="مبلغ (میلیون تومان)" radius={[8, 8, 0, 0]} isAnimationActive={false}>
                {waterfallData.map((d) => (
                  <Cell key={d.label} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Operating Expenses Register */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden no-print">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            مدیریت هزینه‌های جاری ماهانه (مؤثر در سود خالص)
          </h3>
          <form onSubmit={handleAddExpense} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="شرح هزینه (مثلاً: تبلیغات یا قبض برق)"
              className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseRecord['category'])}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="اجاره">اجاره</option>
              <option value="حقوق و دستمزد">حقوق و دستمزد</option>
              <option value="امنیت و بیمه">امنیت و بیمه</option>
              <option value="مالیات و اتحادیه">مالیات و اتحادیه</option>
              <option value="بازاریابی">بازاریابی</option>
              <option value="سایر">سایر</option>
            </select>
            <div className="flex gap-2">
              <input
                required
                type="number"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="مبلغ (تومان)"
                className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
              <button
                type="submit"
                aria-label="ثبت هزینه"
                className="inline-flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 text-white shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {expenses.map((ex) => (
            <div key={ex.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">{ex.title}</div>
                <div className="text-xs text-slate-500">
                  {ex.category} · {ex.date}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-medium text-rose-700 dark:text-rose-400">
                  <span className="font-numeric">{formatToman(ex.amountToman)}</span> تومان
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateExpenses(expenses.filter((x) => x.id !== ex.id))}
                  aria-label="حذف هزینه"
                  className="p-1 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
