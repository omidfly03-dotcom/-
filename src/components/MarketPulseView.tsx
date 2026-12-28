import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, BarChart3, ExternalLink, Gem, Monitor, Pause, Play, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { ActiveSection, ArbitrageOpportunity, CoinKind, EtfQuote, MarketRates, VenueQuote } from '../types/gold';
import { GoldVault3D } from './GoldVault3D';
import {
  calculateCoinBubble,
  COIN_SPECS,
  formatNumericLtr,
  formatPercentFa,
  formatToman,
  gram18ToGram24,
  mazanehToGram18,
  theoreticalGram18,
} from '../utils/goldMath';

interface MarketPulseViewProps {
  rates: MarketRates;
  onUpdateRates: (next: Partial<MarketRates>) => void;
  venues: VenueQuote[];
  etfs: EtfQuote[];
  history: Array<{ label: string; gram18: number; intrinsic18: number; bubblePct: number }>;
  liveSimEnabled: boolean;
  onToggleLiveSim: () => void;
  bestArb: ArbitrageOpportunity | null;
  canViewArbitrage: boolean;
  isRefreshingLive?: boolean;
  onRefreshLive?: () => void;
  onNavigate: (section: ActiveSection) => void;
  onOpenBoard: () => void;
}

const COIN_LIST: CoinKind[] = ['emami', 'bahar', 'nim', 'rob', 'gerami'];

export function MarketPulseView({
  rates,
  onUpdateRates,
  venues,
  etfs,
  history,
  liveSimEnabled,
  onToggleLiveSim,
  bestArb,
  canViewArbitrage,
  isRefreshingLive = false,
  onRefreshLive,
  onNavigate,
  onOpenBoard,
}: MarketPulseViewProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [fxSource, setFxSource] = useState<'usd' | 'usdt'>('usd');
  const [chartMode, setChartMode] = useState<'price' | 'bubble'>('price');
  const [draftMazaneh, setDraftMazaneh] = useState(String(rates.mazanehToman));
  const [draftUsd, setDraftUsd] = useState(String(rates.usdToman));
  const [draftUsdt, setDraftUsdt] = useState(String(rates.usdtToman));
  const [draftOunce, setDraftOunce] = useState(String(rates.ounceUsd));

  const gram18 = mazanehToGram18(rates.mazanehToman);
  const gram24 = gram18ToGram24(gram18);
  const activeFx = fxSource === 'usdt' ? rates.usdtToman : rates.usdToman;
  const theo18 = theoreticalGram18(rates.ounceUsd, activeFx);
  const theoDiffPct = theo18 > 0 ? ((gram18 - theo18) / theo18) * 100 : 0;
  const emamiBubble = calculateCoinBubble('emami', rates, fxSource);

  const openEditor = () => {
    setDraftMazaneh(String(Math.round(rates.mazanehToman)));
    setDraftUsd(String(Math.round(rates.usdToman)));
    setDraftUsdt(String(Math.round(rates.usdtToman)));
    setDraftOunce(String(rates.ounceUsd));
    setEditorOpen(true);
  };

  const applyRates = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Number(draftMazaneh.replace(/,/g, ''));
    const u = Number(draftUsd.replace(/,/g, ''));
    const t = Number(draftUsdt.replace(/,/g, ''));
    const o = Number(draftOunce.replace(/,/g, ''));
    if (m > 0 && u > 0 && t > 0 && o > 0) {
      onUpdateRates({
        mazanehToman: m,
        usdToman: u,
        usdtToman: t,
        ounceUsd: o,
        updatedAt: new Date().toISOString(),
      });
      setEditorOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 2026 Split Hero with Live Interactive 3D Bullion Centerpiece */}
      <section className="panel-enter zarban-hero relative overflow-hidden rounded-2xl border">
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-5 sm:p-6">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300/90">
              <span>{rates.sourceLabel || 'نرخ‌های مرجع تحلیلی'}</span>
              {rates.isLiveFetched && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300">همگام‌سازی برخط</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">نسخه سه‌بعدی ۱۴۰۵</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight [text-wrap:balance]">
              نبض یکپارچه بازار طلا، آبشده، سکه، نقره و ویترین دیجیتال
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/90 max-w-xl leading-relaxed">
              پایش لحظه‌ای نرخ‌ها، حسابداری دقیق بدون خطای اعشاری، استعلام صیادی، گزارش سود و زیان و ویترین تبلتی مشتری با پردازش تصویر هوشمند.
            </p>
            {rates.sourceUrls && rates.sourceUrls.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300/80">
                <span>منابع نرخ:</span>
                {rates.sourceUrls.slice(0, 4).map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 hover:text-amber-300 underline decoration-white/30"
                  >
                    {s.title}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {onRefreshLive && (
                <button
                  type="button"
                  disabled={isRefreshingLive}
                  onClick={onRefreshLive}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-4 h-4 ${isRefreshingLive ? 'animate-spin' : ''}`} />
                  {isRefreshingLive ? 'در حال دریافت...' : 'استعلام نرخ زنده'}
                </button>
              )}
              <button
                type="button"
                onClick={editorOpen ? () => setEditorOpen(false) : openEditor}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-4 h-4" />
                تنظیم نرخ‌ها
              </button>
              <button
                type="button"
                onClick={() => onNavigate('showroom')}
                className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/25 px-3.5 py-2 text-xs sm:text-sm font-medium text-amber-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Gem className="w-4 h-4" />
                ویترین تبلتی
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <BarChart3 className="w-4 h-4" />
                گزارش سود و زیان
              </button>
              <button
                type="button"
                onClick={onToggleLiveSim}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 hover:bg-white/15 px-3 py-2 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                {liveSimEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {liveSimEnabled ? 'توقف نوسان' : 'نوسان لحظه‌ای'}
              </button>
              <button
                type="button"
                onClick={onOpenBoard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 hover:bg-white/15 px-3 py-2 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Monitor className="w-3.5 h-3.5" />
                تابلوی مغازه
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-1.5">
            <div className="h-[210px] lg:h-[230px] w-full rounded-xl border border-white/15 bg-black/20 backdrop-blur-sm overflow-hidden">
              <GoldVault3D className="h-full w-full" />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
              <span>شمش و مدالیون تعاملی ۲۴ عیار</span>
              <span>برای چرخش با ماوس یا لمس بکشید</span>
            </div>
          </div>
        </div>
      </section>

      {/* Master Rate Quick Editor */}
      {editorOpen && (
        <form
          onSubmit={applyRates}
          className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-white dark:bg-[#111827] p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              ویرایش نرخ‌های مبنای سامانه
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              تمام محاسبات حباب، فاکتور و آربیتراژ بلافاصله به‌روز می‌شوند
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">مظنه تهران (تومان)</span>
              <input
                type="number"
                value={draftMazaneh}
                onChange={(e) => setDraftMazaneh(e.target.value)}
                required
                min={1}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">دلار آزاد (تومان)</span>
              <input
                type="number"
                value={draftUsd}
                onChange={(e) => setDraftUsd(e.target.value)}
                required
                min={1}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">تتر USDT (تومان)</span>
              <input
                type="number"
                value={draftUsdt}
                onChange={(e) => setDraftUsdt(e.target.value)}
                required
                min={1}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">انس جهانی (دلار)</span>
              <input
                type="number"
                step="0.1"
                value={draftOunce}
                onChange={(e) => setDraftOunce(e.target.value)}
                required
                min={1}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
              >
                اعمال نرخ‌ها
              </button>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                لغو
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Primary KPI Row — Distinct Jewel-Toned 2026 Accents */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card-3d zarban-kpi-emerald rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-5">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-400">مظنه تهران (مثقال ۱۷ عیار)</div>
          <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatToman(rates.mazanehToman)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            تومان · معادل هر گرم ۱۸ عیار: <span className="font-numeric">{formatToman(gram18)}</span>
          </div>
        </div>

        <div className="card-3d zarban-kpi-amber rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-5">
          <div className="text-xs font-medium text-amber-700 dark:text-amber-400">هر گرم طلای ۱۸ عیار (۷۵۰)</div>
          <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatToman(gram18)}
          </div>
          <div className="mt-1.5 text-xs flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400">اختلاف با ذاتی:</span>
            <span
              className={`font-numeric font-medium ${
                theoDiffPct > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {formatPercentFa(theoDiffPct, 2)}
            </span>
          </div>
        </div>

        <div className="card-3d zarban-kpi-indigo rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-5">
          <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400">سکه امامی و حباب ذاتی</div>
          <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatToman(emamiBubble.marketPrice)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            حباب:{' '}
            <span className="font-numeric font-medium text-amber-700 dark:text-amber-400">
              {formatPercentFa(emamiBubble.bubblePct, 1)}
            </span>
            {' · '}
            <span className="font-numeric">{formatToman(emamiBubble.bubbleToman)}</span> تومان
          </div>
        </div>

        {canViewArbitrage ? (
          <div className="card-3d zarban-kpi-rose rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-5">
            <div className="text-xs font-medium text-rose-700 dark:text-rose-400">بهترین فرصت آربیتراژ خالص (ویژه مدیر کل)</div>
            {bestArb ? (
              <>
                <div
                  className={`mt-2 font-numeric text-2xl font-semibold ${
                    bestArb.isProfitable
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {formatPercentFa(bestArb.netProfitPct, 2)}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('arbitrage')}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium zarban-text-brand hover:underline truncate max-w-full"
                >
                  <span className="truncate">{bestArb.buyVenueName} → {bestArb.sellVenueName}</span>
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                </button>
              </>
            ) : (
              <div className="mt-2 text-sm text-slate-500">فرصت فعالی ثبت نشده</div>
            )}
          </div>
        ) : (
          <div className="card-3d zarban-kpi-rose rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-5">
            <div className="text-xs font-medium text-rose-700 dark:text-rose-400">نقره ۹۹۹ / طلای ۲۴ عیار</div>
            <div className="mt-2 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
              {formatToman(rates.silverGramToman)}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stocktake')}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium zarban-text-brand hover:underline"
            >
              <span>ورود به انبارگردانی روزانه</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        )}
      </section>

      {/* Main Chart + Secondary Benchmarks */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {chartMode === 'price'
                  ? 'روند گرم ۱۸ عیار بازار در برابر ارزش ذاتی'
                  : 'روند درصد حباب سکه امامی'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {chartMode === 'price'
                  ? 'اعداد محور عمودی بر حسب هزار تومان'
                  : 'برآورد‌شده بر مبنای انس جهانی و نرخ ارز مرجع'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setChartMode('price')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartMode === 'price'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                بازار و ذاتی
              </button>
              <button
                type="button"
                onClick={() => setChartMode('bubble')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartMode === 'bubble'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                حباب سکه
              </button>
            </div>
          </div>

          <div className="h-[280px] w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history} margin={{ top: 10, right: 24, left: 6, bottom: 4 }}>
                <defs>
                  <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d97706" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#d97706" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="slateFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748b" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#64748b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                    direction: 'rtl',
                  }}
                />
                {chartMode === 'price' ? (
                  <>
                    <Area
                      type="monotone"
                      dataKey="gram18"
                      name="گرم ۱۸ عیار بازار"
                      stroke="#d97706"
                      strokeWidth={2.2}
                      fill="url(#goldFill)"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="intrinsic18"
                      name="ارزش ذاتی (انس×ارز)"
                      stroke="#64748b"
                      strokeWidth={1.8}
                      strokeDasharray="4 3"
                      fill="url(#slateFill)"
                      isAnimationActive={false}
                    />
                  </>
                ) : (
                  <Area
                    type="monotone"
                    dataKey="bubblePct"
                    name="درصد حباب سکه امامی"
                    stroke="#b45309"
                    strokeWidth={2.2}
                    fill="url(#goldFill)"
                    isAnimationActive={false}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Global FX & Pure Gold Reference */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                شاخص‌های هم‌ترازی ارز و انس
              </h2>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setFxSource('usd')}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    fxSource === 'usd'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  دلار
                </button>
                <button
                  type="button"
                  onClick={() => setFxSource('usdt')}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                    fxSource === 'usdt'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  تتر
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">انس جهانی طلا</span>
                <span className="font-numeric font-medium text-slate-900 dark:text-white">
                  ${formatNumericLtr(rates.ounceUsd, 2)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">دلار آزاد</span>
                <span className="font-numeric font-medium text-slate-900 dark:text-white">
                  {formatToman(rates.usdToman)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">تتر (USDT)</span>
                <span className="font-numeric font-medium text-slate-900 dark:text-white">
                  {formatToman(rates.usdtToman)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">طلای ۲۴ عیار (۹۹۹.۹)</span>
                <span className="font-numeric font-medium text-slate-900 dark:text-white">
                  {formatToman(gram24)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">هر گرم نقره (۹۹۹)</span>
                <span className="font-numeric font-medium text-slate-900 dark:text-white">
                  {formatToman(rates.silverGramToman)}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">
                  ذاتی ۱۸ عیار ({fxSource === 'usdt' ? 'تتر' : 'دلار'})
                </span>
                <span className="font-numeric font-medium text-amber-700 dark:text-amber-400">
                  {formatToman(theo18)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('assay')}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors"
          >
            ورود به مبدل عیار و ری‌گیری
          </button>
        </div>
      </section>

      {/* Coin Bubble Matrix */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            جدول سکه و محاسبه دقیق حباب
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            مبنای ارزش ذاتی: {fxSource === 'usdt' ? 'تتر' : 'دلار آزاد'} × انس جهانی
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="text-right font-medium px-5 py-3">نوع سکه</th>
                <th className="text-left font-medium px-4 py-3">وزن خالص (گرم)</th>
                <th className="text-left font-medium px-4 py-3">نرخ بازار (تومان)</th>
                <th className="text-left font-medium px-4 py-3">ارزش ذاتی</th>
                <th className="text-left font-medium px-4 py-3">حباب ریالی</th>
                <th className="text-left font-medium px-5 py-3">درصد حباب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {COIN_LIST.map((kind) => {
                const row = calculateCoinBubble(kind, rates, fxSource);
                return (
                  <tr key={kind} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {COIN_SPECS[kind].label}
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                      {formatNumericLtr(row.fineGoldGrams, 3)}
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric font-medium text-slate-900 dark:text-white">
                      {formatToman(row.marketPrice)}
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                      {formatToman(row.intrinsicValue)}
                    </td>
                    <td className="px-4 py-3.5 text-left font-numeric text-amber-700 dark:text-amber-400">
                      {formatToman(row.bubbleToman)}
                    </td>
                    <td className="px-5 py-3.5 text-left font-numeric font-semibold text-amber-700 dark:text-amber-400">
                      {formatPercentFa(row.bubblePct, 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Platforms & Gold ETFs Split */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              پلتفرم‌های آنلاین و بازارهای استانی
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">هر گرم ۱۸ عیار</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="text-right font-medium px-5 py-3">مرجع معامله</th>
                  <th className="text-left font-medium px-4 py-3">نرخ خرید ما</th>
                  <th className="text-left font-medium px-4 py-3">نرخ فروش ما</th>
                  <th className="text-left font-medium px-5 py-3">کارمزد</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {venues.map((v) => {
                  const buyP = gram18 * (1 + v.buyPremiumPct / 100);
                  const sellP = gram18 * (1 + v.sellDiscountPct / 100);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {v.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {v.minBuyLabel ? `حداقل ${v.minBuyLabel} · ` : ''}
                          عمق: {Math.round(v.availableDepthGrams).toLocaleString('fa-IR')}g · تسویه{' '}
                          {v.settlementHours.toLocaleString('fa-IR')} ساعت
                        </div>
                        {v.physicalDelivery && (
                          <div className="text-[11px] text-slate-400 mt-0.5">{v.physicalDelivery}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-left font-numeric text-slate-800 dark:text-slate-200">
                        {formatToman(buyP)}
                      </td>
                      <td className="px-4 py-3 text-left font-numeric text-slate-800 dark:text-slate-200">
                        {formatToman(sellP)}
                      </td>
                      <td className="px-5 py-3 text-left font-numeric text-xs text-slate-500 dark:text-slate-400">
                        {formatPercentFa(v.buyFeePct, 2, false)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              صندوق‌های طلای بورس کالا
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">مقایسه تابلو با NAV</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="text-right font-medium px-5 py-3">نماد و صندوق</th>
                  <th className="text-left font-medium px-4 py-3">قیمت تابلو</th>
                  <th className="text-left font-medium px-4 py-3">NAV ابطال</th>
                  <th className="text-left font-medium px-5 py-3">اختلاف NAV</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {etfs.map((e) => {
                  const diffPct = e.navToman > 0 ? ((e.marketPriceToman - e.navToman) / e.navToman) * 100 : 0;
                  const underNav = diffPct < 0;
                  return (
                    <tr key={e.ticker} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {e.ticker} — {e.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          حجم: {Math.round(e.volumeMillions).toLocaleString('fa-IR')} میلیارد ریال
                        </div>
                      </td>
                      <td className="px-4 py-3 text-left font-numeric text-slate-800 dark:text-slate-200">
                        {formatToman(e.marketPriceToman)}
                      </td>
                      <td className="px-4 py-3 text-left font-numeric text-slate-600 dark:text-slate-300">
                        {formatToman(e.navToman)}
                      </td>
                      <td
                        className={`px-5 py-3 text-left font-numeric font-medium ${
                          underNav
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {formatPercentFa(diffPct, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
