import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Maximize2,
  Minimize2,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { GoldCategoryClass, InvoiceInput, MarketRates, ShowroomItem } from '../types/gold';
import { calculateExactInvoice } from '../utils/accountingPrecision';
import { formatNumericLtr, formatToman, mazanehToGram18 } from '../utils/goldMath';

interface ShowroomCatalogViewProps {
  items: ShowroomItem[];
  rates: MarketRates;
  initialBudgetMin?: number | null;
  initialBudgetMax?: number | null;
  initialGoldClass?: GoldCategoryClass | 'all';
  onUpdateItems: (items: ShowroomItem[]) => void;
  onSendToInvoice: (draft: Partial<InvoiceInput>, itemTitle: string) => void;
}

const GOLD_CLASSES: Array<GoldCategoryClass | 'all'> = [
  'all',
  'النگو و دستبند',
  'سرویس و گردنبند',
  'طلای کم‌اجرت / دست‌دوم',
  'سکه بانکی',
  'شمش و پلمپ',
  'طلای آبشده',
];

const BUDGET_PRESETS: Array<{ label: string; min: number; max: number }> = [
  { label: 'همه قیمت‌ها', min: 0, max: 5_000_000_000 },
  { label: 'زیر ۱۰۰ میلیون', min: 0, max: 100_000_000 },
  { label: '۱۰۰ تا ۳۵۰ میلیون', min: 100_000_000, max: 350_000_000 },
  { label: '۳۵۰ تا ۹۰۰ میلیون', min: 350_000_000, max: 900_000_000 },
  { label: 'بالای ۹۰۰ میلیون', min: 900_000_000, max: 5_000_000_000 },
];

export function ShowroomCatalogView({
  items,
  rates,
  initialBudgetMin,
  initialBudgetMax,
  initialGoldClass = 'all',
  onUpdateItems,
  onSendToInvoice,
}: ShowroomCatalogViewProps) {
  const gram18Price = Math.round(mazanehToGram18(rates.mazanehToman));

  const [tabletMode, setTabletMode] = useState(false);
  const [minBudget, setMinBudget] = useState<number>(initialBudgetMin ?? 0);
  const [maxBudget, setMaxBudget] = useState<number>(initialBudgetMax ?? 5_000_000_000);
  const [selectedClass, setSelectedClass] = useState<GoldCategoryClass | 'all'>(initialGoldClass);
  const [trayIds, setTrayIds] = useState<string[]>([]);
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    if (initialBudgetMin !== undefined) {
      setMinBudget(initialBudgetMin ?? 0);
    }
  }, [initialBudgetMin]);

  useEffect(() => {
    if (initialBudgetMax !== undefined) {
      setMaxBudget(initialBudgetMax ?? 5_000_000_000);
    }
  }, [initialBudgetMax]);

  useEffect(() => {
    if (initialGoldClass !== undefined) {
      setSelectedClass(initialGoldClass);
    }
  }, [initialGoldClass]);

  // Upload & AI Image Processing form state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiFeatures, setAiFeatures] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [goldClass, setGoldClass] = useState<GoldCategoryClass>('سرویس و گردنبند');
  const [weight, setWeight] = useState('10');
  const [purity, setPurity] = useState('750');
  const [makingFee, setMakingFee] = useState('14');
  const [profitPct, setProfitPct] = useState('7');
  const [vatPct, setVatPct] = useState('10');
  const [showcaseBay, setShowcaseBay] = useState('ویترین ۱ — ردیف جلو');
  const [aiDesc, setAiDesc] = useState('');

  const pricedItems = useMemo(
    () =>
      items.map((item) => {
        const calc = calculateExactInvoice({
          kind: item.vatPct === 0 && item.purity >= 999 ? 'abshodeh' : 'new_jewelry',
          weightGrams: item.weightGrams,
          purity: item.purity,
          gram18Price,
          feeMode: item.feeMode,
          makingFeeValue: item.makingFeeValue,
          profitPct: item.profitPct,
          vatPct: item.vatPct,
          stoneOrMiscToman: item.stoneOrMiscToman,
        });
        return {
          ...item,
          livePriceToman: Number(calc.totalToman),
          liveRawToman: Number(calc.rawGoldToman),
          liveFeeToman: Number(calc.makingFeeToman),
        };
      }),
    [items, gram18Price]
  );

  const filteredItems = useMemo(
    () =>
      pricedItems.filter((it) => {
        const inRange = it.livePriceToman >= minBudget && it.livePriceToman <= maxBudget;
        const inCat = selectedClass === 'all' || it.goldClass === selectedClass;
        return inRange && inCat;
      }),
    [pricedItems, minBudget, maxBudget, selectedClass]
  );

  const trayItems = useMemo(
    () => pricedItems.filter((it) => trayIds.includes(it.id)),
    [pricedItems, trayIds]
  );

  const toggleTray = (id: string) => {
    setTrayIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleFileSelected = async (file: File) => {
    setAiError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setPreviewDataUrl(dataUrl);
      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return;
      const [, mimeType, base64] = match;

      setAiLoading(true);
      try {
        const resp = await fetch('/api/analyze-gold-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setAiError(data?.error || 'تحلیل خودکار تصویر در دسترس نیست؛ می‌توانید مشخصات را دستی وارد کنید.');
          return;
        }
        const a = data.analysis;
        if (a) {
          setTitle(a.title || '');
          setGoldClass((a.goldClass as GoldCategoryClass) || 'سرویس و گردنبند');
          setPurity(String(a.estimatedPurity || 750));
          setWeight(String(a.estimatedWeightGrams || 10));
          setMakingFee(String(a.suggestedMakingFeePct ?? 12));
          setAiDesc(a.visualDescription || '');
          setAiFeatures(Array.isArray(a.detectedFeatures) ? a.detectedFeatures : []);
        }
      } catch {
        setAiError('خطا در اتصال به سرویس پردازش تصویر؛ لطفاً مشخصات قطعه را دستی تکمیل کنید.');
      } finally {
        setAiLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || Number(weight) <= 0) return;
    const sku = `SHW-${Math.floor(200 + Math.random() * 799)}`;
    const newItem: ShowroomItem = {
      id: `shw_${Date.now()}`,
      sku,
      title: title.trim(),
      goldClass,
      weightGrams: Number(weight),
      purity: Number(purity) || 750,
      feeMode: 'percent',
      makingFeeValue: Number(makingFee) || 0,
      profitPct: Number(profitPct) || 7,
      vatPct: Number(vatPct) || 0,
      showcaseBay: showcaseBay.trim() || 'ویترین اصلی',
      imageUrl: previewDataUrl || '/src/assets/images/jewelry_solitaire_ring_1798394211006.jpg',
      inStock: true,
      aiDescription: aiDesc.trim() || undefined,
      detectedFeatures: aiFeatures.length > 0 ? aiFeatures : undefined,
      createdAt: new Date().toLocaleDateString('fa-IR'),
    };
    onUpdateItems([newItem, ...items]);
    setTitle('');
    setPreviewDataUrl('');
    setAiFeatures([]);
    setAiDesc('');
    setShowUpload(false);
  };

  const handleSellPiece = (item: (typeof pricedItems)[number]) => {
    onSendToInvoice(
      {
        kind: item.vatPct === 0 && item.purity >= 999 ? 'abshodeh' : 'new_jewelry',
        weightGrams: item.weightGrams,
        purity: item.purity,
        gram18Price,
        feeMode: item.feeMode,
        makingFeeValue: item.makingFeeValue,
        profitPct: item.profitPct,
        vatPct: item.vatPct,
      },
      item.title
    );
  };

  const catalogGrid = (
    <div className="space-y-5">
      {/* Budget & Category Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              فیلتر الکترونیک بر اساس بازه قیمتی مشتری
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              قیمت تمامی قطعات به‌صورت زنده بر مبنای نرخ لحظه‌ای ۱۸ عیار (
              <span className="font-numeric font-medium">{formatToman(gram18Price)}</span> تومان) محاسبه می‌شود.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BUDGET_PRESETS.map((preset) => {
              const active = minBudget === preset.min && maxBudget === preset.max;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setMinBudget(preset.min);
                    setMaxBudget(preset.max);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">حداقل بودجه (میلیون تومان)</span>
            <input
              type="number"
              min={0}
              value={Math.round(minBudget / 1_000_000)}
              onChange={(e) => setMinBudget(Math.max(0, Number(e.target.value) || 0) * 1_000_000)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">حداکثر بودجه (میلیون تومان)</span>
            <input
              type="number"
              min={0}
              value={Math.round(maxBudget / 1_000_000)}
              onChange={(e) => setMaxBudget(Math.max(0, Number(e.target.value) || 0) * 1_000_000)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">رسته طلا</span>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value as GoldCategoryClass | 'all')}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              {GOLD_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'همه رسته‌ها' : c}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Product Showcase Grid */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-12 text-center space-y-3">
          <div className="text-base font-semibold text-slate-800 dark:text-slate-200">
            قطعه‌ای در این بازه قیمتی یافت نشد
          </div>
          <p className="text-xs text-slate-500">بازه قیمتی را تغییر دهید یا گزینه «همه قیمت‌ها» را انتخاب کنید.</p>
          <button
            type="button"
            onClick={() => {
              setMinBudget(0);
              setMaxBudget(5_000_000_000);
              setSelectedClass('all');
            }}
            className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-xs font-medium text-white"
          >
            نمایش همه طلاها
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const inTray = trayIds.includes(item.id);
            return (
              <article
                key={item.id}
                className={`card-3d rounded-2xl border bg-white dark:bg-[#111827] overflow-hidden flex flex-col ${
                  inTray
                    ? 'border-amber-500 ring-2 ring-amber-500/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="relative aspect-[4/3] bg-slate-900 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-2 text-white">
                    <span className="font-numeric text-xs font-medium opacity-90">{item.sku}</span>
                    <span className="text-xs opacity-90">{item.showcaseBay}</span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.goldClass} · عیار <span className="font-numeric">{item.purity}</span> · وزن{' '}
                      <span className="font-numeric">{formatNumericLtr(item.weightGrams, 2)}</span> گرم
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    {item.aiDescription && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {item.aiDescription}
                      </p>
                    )}
                    {item.detectedFeatures && item.detectedFeatures.length > 0 && (
                      <div className="text-[11px] text-amber-800 dark:text-amber-300/90">
                        {item.detectedFeatures.join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-slate-500">قیمت لحظه‌ای تمام‌شده</span>
                      <span className="text-lg font-bold text-amber-700 dark:text-amber-400">
                        <span className="font-numeric">{formatToman(item.livePriceToman)}</span>{' '}
                        <span className="text-xs font-normal text-slate-500">تومان</span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        اجرت: <span className="font-numeric">{item.makingFeeValue}%</span>
                      </span>
                      <span>
                        طلای خام: <span className="font-numeric">{formatToman(item.liveRawToman)}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => toggleTray(item.id)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                          inTray
                            ? 'bg-emerald-700 text-white hover:bg-emerald-600'
                            : 'bg-amber-600 text-white hover:bg-amber-500'
                        }`}
                      >
                        {inTray ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                        {inTray ? 'انتخاب شد (در سبد نمایش)' : 'انتخاب برای مشاهده حضوری'}
                      </button>
                      {!tabletMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSellPiece(item)}
                            title="صدور فاکتور رسمی"
                            aria-label="صدور فاکتور رسمی"
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-amber-500 text-slate-700 dark:text-slate-200"
                          >
                            <ReceiptText className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateItems(items.filter((x) => x.id !== item.id))}
                            aria-label="حذف قطعه"
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-rose-500 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Selected Viewing Tray Summary Bar */}
      {trayItems.length > 0 && (
        <div className="sticky bottom-16 lg:bottom-4 z-20 rounded-2xl border border-amber-500/40 bg-slate-950/95 text-white p-4 shadow-2xl flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-bold">
              سبد مشاهده حضوری مشتری ({trayItems.length.toLocaleString('fa-IR')} قطعه انتخاب‌شده)
            </div>
            <div className="text-xs text-slate-300">
              کدهای ویترین جهت آوردن برای مشتری:{' '}
              {trayItems.map((t) => `${t.sku} (${t.showcaseBay})`).join(' · ')}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {!tabletMode && (
              <button
                type="button"
                onClick={() => handleSellPiece(trayItems[0])}
                className="rounded-xl bg-amber-600 hover:bg-amber-500 px-4 py-2 text-xs font-semibold text-white"
              >
                انتقال اولین مورد به فاکتور
              </button>
            )}
            <button
              type="button"
              onClick={() => setTrayIds([])}
              className="rounded-xl border border-white/25 hover:bg-white/10 px-3 py-2 text-xs text-slate-200"
            >
              پاک‌سازی سبد
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Fullscreen Distraction-Free Customer Tablet Showroom Kiosk
  if (tabletMode) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[#F4F5F7] dark:bg-[#090D14] p-4 sm:p-8" dir="rtl">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                ویترین الکترونیک گالری زربان
              </h1>
              <p className="text-sm text-slate-500">
                بازه قیمتی دلخواه خود را انتخاب کنید و قطعات مورد نظر را برای مشاهده حضوری به سبد اضافه نمایید
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTabletMode(false)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              <Minimize2 className="w-4 h-4" />
              خروج از حالت تبلت
            </button>
          </div>
          {catalogGrid}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 panel-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            ویترین الکترونیک تبلتی و بارگذاری هوشمند طلا
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            عکس طلا را بارگذاری کنید تا مشخصات ظاهری با پردازش تصویر استخراج شود و قیمت لحظه‌ای هر قطعه روی تبلت یا لپ‌تاپ به مشتری نمایش داده شود.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowUpload((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-500 px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors"
          >
            <Camera className="w-4 h-4" />
            بارگذاری عکس و تحلیل هوشمند
          </button>
          <button
            type="button"
            onClick={() => setTabletMode(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
            حالت نمایش تبلت مشتری
          </button>
        </div>
      </div>

      {/* AI Image Processing Upload Form */}
      {showUpload && (
        <form
          onSubmit={handleAddItem}
          className="rounded-2xl border border-amber-400/50 dark:border-amber-700/60 bg-white dark:bg-[#111827] p-6 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              بارگذاری تصویر و استخراج مشخصات با هوش مصنوعی
            </h2>
            <button
              type="button"
              onClick={() => setShowUpload(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelected(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full aspect-[4/3] rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 hover:border-amber-500 overflow-hidden flex flex-col items-center justify-center gap-2 text-slate-500 transition-colors"
              >
                {previewDataUrl ? (
                  <img src={previewDataUrl} alt="پیش‌نمایش" className="w-full h-full object-cover" />
                ) : (
                  <>
                    <Upload className="w-7 h-7 text-amber-600" />
                    <span className="text-xs font-medium">برای انتخاب عکس یا عکاسی لمس کنید</span>
                    <span className="text-[11px] text-slate-400">JPG / PNG / WebP</span>
                  </>
                )}
              </button>
              {aiLoading && (
                <div className="text-xs text-amber-700 dark:text-amber-400">
                  در حال پردازش تصویر و تشخیص مشخصات قطعه...
                </div>
              )}
              {aiError && <div className="text-xs text-rose-600 dark:text-rose-400">{aiError}</div>}
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs text-slate-500">عنوان قطعه طلا</span>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: گردنبند کارتیه ۱۸ عیار"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">رسته طلا</span>
                <select
                  value={goldClass}
                  onChange={(e) => setGoldClass(e.target.value as GoldCategoryClass)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {GOLD_CLASSES.filter((c) => c !== 'all').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">وزن دقیق (گرم)</span>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">عیار</span>
                <input
                  required
                  type="number"
                  step="0.1"
                  value={purity}
                  onChange={(e) => setPurity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">اجرت ساخت (٪)</span>
                <input
                  type="number"
                  step="0.5"
                  value={makingFee}
                  onChange={(e) => setMakingFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">سود فروشنده (٪)</span>
                <input
                  type="number"
                  step="0.5"
                  value={profitPct}
                  onChange={(e) => setProfitPct(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">مالیات (٪)</span>
                <input
                  type="number"
                  step="0.5"
                  value={vatPct}
                  onChange={(e) => setVatPct(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">محل ویترین / سینی</span>
                <input
                  value={showcaseBay}
                  onChange={(e) => setShowcaseBay(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2 lg:col-span-3">
                <span className="text-xs text-slate-500">توضیحات نمایشی (استخراج‌شده توسط هوش مصنوعی یا دستی)</span>
                <input
                  value={aiDesc}
                  onChange={(e) => setAiDesc(e.target.value)}
                  placeholder="توضیح مختصر درباره ظاهر، تراش یا کاربری قطعه..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-1">
                <button
                  type="submit"
                  className="rounded-xl bg-amber-600 hover:bg-amber-500 px-6 py-2.5 text-sm font-semibold text-white"
                >
                  افزودن به ویترین الکترونیک
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {catalogGrid}
    </div>
  );
}
