import { X, Monitor } from 'lucide-react';
import type { CoinKind, MarketRates } from '../types/gold';
import {
  calculateCoinBubble,
  COIN_SPECS,
  formatNumericLtr,
  formatPercentFa,
  formatToman,
  gram18ToGram24,
  mazanehToGram18,
} from '../utils/goldMath';

interface ShopDisplayBoardProps {
  open: boolean;
  onClose: () => void;
  rates: MarketRates;
}

const COIN_ORDER: CoinKind[] = ['emami', 'bahar', 'nim', 'rob', 'gerami'];

export function ShopDisplayBoard({ open, onClose, rates }: ShopDisplayBoardProps) {
  if (!open) return null;

  const gram18 = mazanehToGram18(rates.mazanehToman);
  const gram24 = gram18ToGram24(gram18);
  const timeText = new Date(rates.updatedAt).toLocaleTimeString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0B1117] text-slate-100 overflow-auto"
      role="dialog"
      aria-modal="true"
      aria-label="تابلوی نمایشگر مغازه"
    >
      <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 md:px-10 py-5">
        <div className="flex items-center gap-3">
          <Monitor className="w-6 h-6 text-amber-400 shrink-0" />
          <h2 className="text-xl md:text-2xl font-bold tracking-tight whitespace-nowrap">
            تابلوی نرخ لحظه‌ای زربان
          </h2>
          <span className="text-sm text-slate-400 hidden sm:inline">
            به‌روزرسانی {timeText}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <X className="w-4 h-4" />
          خروج از تابلو
        </button>
      </div>

      <div className="flex-1 px-6 md:px-10 py-8 max-w-7xl w-full mx-auto flex flex-col gap-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-xl border border-amber-500/40 bg-slate-900/90 p-7 flex flex-col gap-2">
            <span className="text-sm text-amber-300/90">مظنه تهران (مثقال ۱۷ عیار)</span>
            <span className="font-numeric text-4xl lg:text-5xl font-semibold text-amber-400">
              {formatToman(rates.mazanehToman)}
            </span>
            <span className="text-xs text-slate-400">تومان</span>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-7 flex flex-col gap-2">
            <span className="text-sm text-slate-300">هر گرم طلای ۱۸ عیار (۷۵۰)</span>
            <span className="font-numeric text-4xl lg:text-5xl font-semibold text-white">
              {formatToman(gram18)}
            </span>
            <span className="text-xs text-slate-400">تومان</span>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-7 flex flex-col gap-2">
            <span className="text-sm text-slate-300">هر گرم طلای ۲۴ عیار (۹۹۹.۹)</span>
            <span className="font-numeric text-4xl lg:text-5xl font-semibold text-white">
              {formatToman(gram24)}
            </span>
            <span className="text-xs text-slate-400">تومان</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-100">نرخ انواع سکه</h3>
            <span className="text-xs text-slate-400">همه مبالغ به تومان</span>
          </div>
          <div className="divide-y divide-slate-800/80">
            {COIN_ORDER.map((kind) => {
              const bubble = calculateCoinBubble(kind, rates, 'usd');
              return (
                <div
                  key={kind}
                  className="grid grid-cols-2 sm:grid-cols-4 items-center gap-4 px-6 py-5"
                >
                  <div className="text-base md:text-lg font-medium text-slate-100">
                    {COIN_SPECS[kind].label}
                  </div>
                  <div className="font-numeric text-xl md:text-2xl font-semibold text-amber-400 text-left">
                    {formatToman(bubble.marketPrice)}
                  </div>
                  <div className="hidden sm:block text-sm text-slate-400 text-left font-numeric">
                    ارزش ذاتی: {formatToman(bubble.intrinsicValue)}
                  </div>
                  <div className="hidden sm:block text-sm text-amber-300/90 text-left font-numeric">
                    حباب: {formatPercentFa(bubble.bubblePct, 1)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="text-sm text-slate-400 mb-1">انس جهانی طلا</div>
            <div className="font-numeric text-2xl font-semibold text-white">
              ${formatNumericLtr(rates.ounceUsd, 2)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="text-sm text-slate-400 mb-1">دلار آزاد</div>
            <div className="font-numeric text-2xl font-semibold text-white">
              {formatToman(rates.usdToman)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="text-sm text-slate-400 mb-1">تتر (USDT)</div>
            <div className="font-numeric text-2xl font-semibold text-white">
              {formatToman(rates.usdtToman)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
