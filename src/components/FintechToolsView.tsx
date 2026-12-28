import React, { useState } from 'react';
import {
  Gift,
  Plus,
  Repeat,
  ShieldCheck,
  TrendingUp,
  Printer,
  Trash2,
  Coins,
} from 'lucide-react';
import type { AutoSaveRule, MarketRates } from '../types/gold';
import { mazanehToGram18 } from '../utils/goldMath';

interface FintechToolsViewProps {
  rates: MarketRates;
  autoSaveRules: AutoSaveRule[];
  onUpdateAutoSaveRules: (next: AutoSaveRule[]) => void;
}

const KNOWN_SEALS = [
  { code: 'CH-99420', brand: 'پمپ سوئیس (PAMP)', weight: '۵۰ گرم', purity: '999.9', status: 'اصالت تایید‌شده' },
  { code: 'ZB-44108', brand: 'شمش زربد (بانک کارگشایی)', weight: '۱۰ گرم', purity: '995', status: 'اصالت تایید‌شده' },
  { code: 'ML-893412', brand: 'قطعه آبشده ری‌گیری تهران', weight: '۱۸۵.۴ گرم', purity: '749', status: 'ثبت‌شده در زربان' },
];

export const FintechToolsView: React.FC<FintechToolsViewProps> = ({
  rates,
  autoSaveRules,
  onUpdateAutoSaveRules,
}) => {
  const gram18 = mazanehToGram18(rates.mazanehToman);

  // Auto-save form
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleAmount, setRuleAmount] = useState(5_000_000);
  const [ruleFreq, setRuleFreq] = useState<AutoSaveRule['frequency']>('هفتگی');
  const [rulePlatform, setRulePlatform] = useState('طلاسی / صندوق عیار');

  // Limit order calc
  const [limitAmountToman, setLimitAmountToman] = useState(100_000_000);
  const [limitTargetPrice, setLimitTargetPrice] = useState(Math.round(gram18 * 0.985));

  // Gift card generator
  const [giftRecipient, setGiftRecipient] = useState('سرکار خانم احمدی');
  const [giftSender, setGiftSender] = useState('گالری طلای زرین');
  const [giftGrams, setGiftGrams] = useState(1.5);
  const [giftNote, setGiftNote] = useState('مبارک باد — قابل تبدیل به طلای فیزیکی ۱۸ عیار');

  // Staking calculator
  const [stakeGrams, setStakeGrams] = useState(50);
  const [stakeMonths, setStakeMonths] = useState(12);
  const [stakeAnnualYieldPct, setStakeAnnualYieldPct] = useState(3.2);

  // Authenticity lookup
  const [sealInput, setSealInput] = useState('');
  const [sealResult, setSealResult] = useState<string | null>(null);

  // Silver converter
  const [silverBudget, setSilverBudget] = useState(20_000_000);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleTitle.trim()) return;
    onUpdateAutoSaveRules([
      {
        id: `asv_${Date.now()}`,
        title: ruleTitle.trim(),
        amountToman: Math.max(100_000, ruleAmount),
        frequency: ruleFreq,
        targetPlatform: rulePlatform,
        active: true,
      },
      ...autoSaveRules,
    ]);
    setRuleTitle('');
  };

  const handleCheckSeal = (e: React.FormEvent) => {
    e.preventDefault();
    const q = sealInput.trim().toUpperCase();
    if (!q) return;
    const hit = KNOWN_SEALS.find((s) => s.code.toUpperCase() === q);
    if (hit) {
      setSealResult(`${hit.status} — ${hit.brand} · وزن ${hit.weight} · عیار ${hit.purity}`);
    } else {
      setSealResult('این کد در فهرست مرجع داخلی یافت نشد؛ پیش از تسویه از آزمایشگاه ری‌گیری رسمی استعلام شود.');
    }
  };

  const stakeYieldGrams = Number(
    (stakeGrams * (stakeAnnualYieldPct / 100) * (stakeMonths / 12)).toFixed(3)
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">ابزارهای جامع پلتفرم‌های طلا (معادل میلی، طلاسی، تکنوگلد، ملی‌گلد و طلاین)</h2>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
          پس‌انداز خودکار، سفارش قیمت دلخواه، کارت هدیه طلا، استیکینگ طلا، استعلام هوشمند پلمپ و مبدل نقره
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Auto-Save Rules */}
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Repeat className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            قوانین پس‌انداز خودکار طلا (الگوی طلاسی / داریک)
          </div>
          <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              required
              value={ruleTitle}
              onChange={(e) => setRuleTitle(e.target.value)}
              placeholder="عنوان قانون پس‌انداز"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              type="number"
              value={ruleAmount}
              onChange={(e) => setRuleAmount(Number(e.target.value))}
              dir="ltr"
              className="px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <select
              value={ruleFreq}
              onChange={(e) => setRuleFreq(e.target.value as AutoSaveRule['frequency'])}
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            >
              <option value="روزانه">روزانه</option>
              <option value="هفتگی">هفتگی</option>
              <option value="ماهانه">ماهانه</option>
            </select>
            <input
              value={rulePlatform}
              onChange={(e) => setRulePlatform(e.target.value)}
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              افزودن قانون پس‌انداز خودکار
            </button>
          </form>
          <div className="divide-y divide-stone-100 dark:divide-stone-800 text-xs">
            {autoSaveRules.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">{r.title}</div>
                  <div className="text-[11px] text-stone-500">
                    {r.frequency} · <span className="font-numeric">{r.amountToman.toLocaleString('fa-IR')} ت</span> · {r.targetPlatform}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateAutoSaveRules(autoSaveRules.filter((x) => x.id !== r.id))}
                  className="p-1.5 rounded text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Gold Gift Card Generator */}
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Gift className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              صدور کارت هدیه طلای دیجیتال (الگوی میلی)
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <Printer className="w-3.5 h-3.5" />
              چاپ
            </button>
          </div>

          <div className="p-5 rounded-xl border border-amber-400/70 bg-gradient-to-br from-[#2B2012] via-[#4A3516] to-[#1D160D] text-amber-50 space-y-3">
            <div className="flex items-center justify-between text-xs text-amber-200/90">
              <span>کارت هدیه زربان</span>
              <span className="font-numeric">{giftGrams} g · 18K</span>
            </div>
            <div className="text-xl font-bold">
              <span className="font-numeric">{Math.round(giftGrams * gram18).toLocaleString('fa-IR')}</span> تومان
            </div>
            <div className="text-xs space-y-0.5 text-amber-100/90">
              <div>به نام: <strong>{giftRecipient}</strong></div>
              <div>از طرف: {giftSender}</div>
              <div className="text-[11px] text-amber-200/75 pt-1">{giftNote}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <input
              value={giftRecipient}
              onChange={(e) => setGiftRecipient(e.target.value)}
              placeholder="نام هدیه‌گیرنده"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              value={giftSender}
              onChange={(e) => setGiftSender(e.target.value)}
              placeholder="نام فرستنده"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={giftGrams}
              onChange={(e) => setGiftGrams(Number(e.target.value))}
              dir="ltr"
              className="px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              value={giftNote}
              onChange={(e) => setGiftNote(e.target.value)}
              placeholder="پیام روی کارت"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
          </div>
        </div>

        {/* Limit Order Calculator */}
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Coins className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            ماشین‌حساب سفارش در قیمت دلخواه (Limit Order)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-stone-500">مبلغ سفارش (تومان)</span>
              <input
                type="number"
                value={limitAmountToman}
                onChange={(e) => setLimitAmountToman(Number(e.target.value))}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </label>
            <label className="space-y-1">
              <span className="text-stone-500">قیمت هدف هر گرم ۱۸ عیار</span>
              <input
                type="number"
                value={limitTargetPrice}
                onChange={(e) => setLimitTargetPrice(Number(e.target.value))}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </label>
          </div>
          <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center justify-between">
            <span>حجم خرید در قیمت هدف:</span>
            <span className="font-bold font-numeric text-base text-amber-800 dark:text-amber-400">
              {limitTargetPrice > 0 ? (limitAmountToman / limitTargetPrice).toFixed(3) : '0'} گرم
            </span>
          </div>
          <div className="text-[11px] text-stone-500">
            اختلاف با نرخ فعلی (<span className="font-numeric">{Math.round(gram18).toLocaleString('fa-IR')}</span> ت):{' '}
            <span className="font-numeric font-semibold">
              {gram18 > 0 ? (((limitTargetPrice - gram18) / gram18) * 100).toFixed(2) : '0'}%
            </span>
          </div>
        </div>

        {/* Gold Staking / Yield Calculator */}
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <TrendingUp className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            ماشین‌حساب استیکینگ / سود وزنی طلا (الگوی طلاسی)
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-stone-500">وزن سپرده (g)</span>
              <input
                type="number"
                value={stakeGrams}
                onChange={(e) => setStakeGrams(Number(e.target.value))}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </label>
            <label className="space-y-1">
              <span className="text-stone-500">مدت (ماه)</span>
              <input
                type="number"
                value={stakeMonths}
                onChange={(e) => setStakeMonths(Number(e.target.value))}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </label>
            <label className="space-y-1">
              <span className="text-stone-500">نرخ سالانه (%)</span>
              <input
                type="number"
                step="0.1"
                value={stakeAnnualYieldPct}
                onChange={(e) => setStakeAnnualYieldPct(Number(e.target.value))}
                dir="ltr"
                className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
              />
            </label>
          </div>
          <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center justify-between">
            <span>سود وزنی برآوردی:</span>
            <div className="text-left">
              <div className="font-bold font-numeric text-emerald-700 dark:text-emerald-400">+{stakeYieldGrams} g</div>
              <div className="text-[11px] text-stone-500">
                <span className="font-numeric">{Math.round(stakeYieldGrams * gram18).toLocaleString('fa-IR')}</span> تومان
              </div>
            </div>
          </div>
        </div>

        {/* Bar Seal Authenticity Lookup */}
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            استعلام هوشمند اصالت شمش و انگ (الگوی تکنوگلد)
          </div>
          <form onSubmit={handleCheckSeal} className="flex items-center gap-2">
            <input
              value={sealInput}
              onChange={(e) => setSealInput(e.target.value)}
              placeholder="CH-99420 / ZB-44108"
              dir="ltr"
              className="flex-1 px-3 py-2 rounded-lg font-numeric text-right bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold">
              استعلام
            </button>
          </form>
          {sealResult && (
            <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800">
              {sealResult}
            </div>
          )}
          <div className="text-[11px] text-stone-500">
            نمونه‌های قابل تست: <span className="font-numeric">CH-99420 · ZB-44108 · ML-893412</span>
          </div>
        </div>

        {/* Silver Quick Converter (MelliGold / Darik parity) */}
        <div className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Coins className="w-4 h-4 text-stone-600 dark:text-stone-400" />
            مبدل سریع نقره ۹۹۹ (الگوی ملی‌گلد / داریک)
          </div>
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-400">
            <span>نرخ هر گرم نقره عیار ۹۹۹:</span>
            <span className="font-bold font-numeric text-stone-900 dark:text-stone-100">
              {rates.silverGramToman.toLocaleString('fa-IR')} تومان
            </span>
          </div>
          <input
            type="number"
            value={silverBudget}
            onChange={(e) => setSilverBudget(Number(e.target.value))}
            dir="ltr"
            className="w-full px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
          />
          <div className="p-3 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-200 dark:border-stone-800 flex items-center justify-between">
            <span>معادل وزنی نقره:</span>
            <span className="font-bold font-numeric text-base">
              {rates.silverGramToman > 0 ? (silverBudget / rates.silverGramToman).toFixed(2) : '0'} گرم
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
