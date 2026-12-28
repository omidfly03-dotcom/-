import { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, Pause, Play, Radio, RefreshCw } from 'lucide-react';
import type { MarketRates } from '../types/gold';
import { formatNumericLtr, formatToman, gram18ToGram24, mazanehToGram18 } from '../utils/goldMath';

export interface LiveTickDeltas {
  mazaneh?: number;
  gram18?: number;
  gram24?: number;
  ounceUsd?: number;
  usd?: number;
  usdt?: number;
  emami?: number;
  silver?: number;
}

interface LivePriceTickerProps {
  rates: MarketRates;
  deltas: LiveTickDeltas;
  streamStatus: 'connected' | 'reconnecting' | 'paused';
  lastTickTimeLabel: string;
  isRefreshing: boolean;
  onToggleStream: () => void;
  onForceRefresh: () => void;
}

export function LivePriceTicker({
  rates,
  deltas,
  streamStatus,
  lastTickTimeLabel,
  isRefreshing,
  onToggleStream,
  onForceRefresh,
}: LivePriceTickerProps) {
  const gram18 = Math.round(mazanehToGram18(rates.mazanehToman));
  const gram24 = Math.round(gram18ToGram24(gram18));

  const items = useMemo(
    () => [
      { key: 'mazaneh', label: 'مظنه', value: formatToman(rates.mazanehToman), delta: deltas.mazaneh ?? 0 },
      { key: 'gram18', label: '۱۸ عیار', value: formatToman(gram18), delta: deltas.gram18 ?? 0 },
      { key: 'gram24', label: '۲۴ عیار', value: formatToman(gram24), delta: deltas.gram24 ?? 0 },
      { key: 'emami', label: 'امامی', value: formatToman(rates.coins.emami), delta: deltas.emami ?? 0 },
      { key: 'ounceUsd', label: 'انس', value: `$${formatNumericLtr(rates.ounceUsd, 2)}`, delta: deltas.ounceUsd ?? 0 },
      { key: 'usd', label: 'دلار', value: formatToman(rates.usdToman), delta: deltas.usd ?? 0 },
      { key: 'usdt', label: 'تتر', value: formatToman(rates.usdtToman), delta: deltas.usdt ?? 0 },
      { key: 'silver', label: 'نقره', value: formatToman(rates.silverGramToman), delta: deltas.silver ?? 0 },
    ],
    [rates, deltas, gram18, gram24]
  );

  return (
    <div
      className="border-b border-slate-200/80 dark:border-slate-800/80 zarban-header backdrop-blur-md no-print"
      aria-label="نوار قیمت لحظه‌ای طلا و ارز"
    >
      <div className="max-w-[1440px] mx-auto px-3 md:px-5 h-10 flex items-center gap-2.5">
        {/* Live stream indicator & controls */}
        <div className="flex items-center gap-1.5 shrink-0 border-l border-slate-200/80 dark:border-slate-700/80 pl-2.5">
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap ${
              streamStatus === 'connected'
                ? 'text-emerald-700 dark:text-emerald-400'
                : streamStatus === 'paused'
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            <Radio
              className={`w-3.5 h-3.5 ${streamStatus === 'connected' ? 'animate-pulse' : ''}`}
            />
            <span className="hidden sm:inline">
              {streamStatus === 'connected'
                ? 'پخش لحظه‌ای'
                : streamStatus === 'paused'
                  ? 'متوقف'
                  : 'اتصال...'}
            </span>
          </span>
          <span className="hidden xl:inline font-numeric text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
            {lastTickTimeLabel}
          </span>
          <button
            type="button"
            onClick={onToggleStream}
            aria-label={streamStatus === 'paused' ? 'ادامه به‌روزرسانی لحظه‌ای' : 'توقف موقت پخش لحظه‌ای'}
            title={streamStatus === 'paused' ? 'ادامه پخش لحظه‌ای' : 'توقف موقت'}
            className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            {streamStatus === 'paused' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={onForceRefresh}
            disabled={isRefreshing}
            aria-label="استعلام فوری نرخ طلا"
            title="استعلام فوری نرخ‌های بازار ایران"
            className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Horizontally scrollable live ticker tape */}
        <div className="flex-1 min-w-0 overflow-x-auto scrollbar-thin flex items-center justify-between gap-2.5 py-0.5">
          {items.map((item) => {
            const up = item.delta > 0;
            const down = item.delta < 0;
            return (
              <div
                key={item.key}
                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-[11px]"
              >
                <span className="text-slate-500 dark:text-slate-400">{item.label}:</span>
                <span
                  className={`font-numeric font-semibold transition-colors duration-300 ${
                    up
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : down
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {item.value}
                </span>
                {up && <ArrowUpRight className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                {down && <ArrowDownRight className="w-3 h-3 text-rose-600 dark:text-rose-400 shrink-0" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
