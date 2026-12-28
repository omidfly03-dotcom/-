import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type {
  ArbitrageExecutionRecord,
  CustomerProfile,
  InventoryItem,
  LedgerEntry,
  MarketAlert,
  SavedInvoice,
  StocktakeAudit,
} from '../types/gold';
import { exportCsvFile, exportJsonBackup } from '../utils/storage';
import { formatNumericLtr } from '../utils/goldMath';

interface AlertsExportViewProps {
  alerts: MarketAlert[];
  onAddAlert: (alert: MarketAlert) => void;
  onToggleAlert: (id: string) => void;
  onDeleteAlert: (id: string) => void;
  currentMetrics: {
    mazaneh: number;
    gram18: number;
    emami_bubble_pct: number;
    best_arb_pct: number;
  };
  inventory: InventoryItem[];
  ledgerEntries: LedgerEntry[];
  invoices: SavedInvoice[];
  customers: CustomerProfile[];
  stocktakeAudits: StocktakeAudit[];
  executionLog: ArbitrageExecutionRecord[];
  canViewArbitrage: boolean;
  fullBackupPayload: unknown;
}

const METRIC_LABELS: Record<MarketAlert['metric'], string> = {
  mazaneh: 'مظنه تهران (تومان)',
  gram18: 'گرم ۱۸ عیار (تومان)',
  emami_bubble_pct: 'حباب سکه امامی (٪)',
  best_arb_pct: 'بهترین سود آربیتراژ خالص (٪)',
};

export function AlertsExportView({
  alerts,
  onAddAlert,
  onToggleAlert,
  onDeleteAlert,
  currentMetrics,
  inventory,
  ledgerEntries,
  invoices,
  customers,
  stocktakeAudits,
  executionLog,
  canViewArbitrage,
  fullBackupPayload,
}: AlertsExportViewProps) {
  const [metric, setMetric] = useState<MarketAlert['metric']>('mazaneh');
  const [operator, setOperator] = useState<MarketAlert['operator']>('gte');
  const [threshold, setThreshold] = useState('108000000');
  const [label, setLabel] = useState('');

  const availableMetrics = (Object.keys(METRIC_LABELS) as MarketAlert['metric'][]).filter(
    (m) => canViewArbitrage || m !== 'best_arb_pct'
  );
  const visibleAlerts = alerts.filter((a) => canViewArbitrage || a.metric !== 'best_arb_pct');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(threshold);
    if (!Number.isFinite(t)) return;
    onAddAlert({
      id: `al_${Date.now()}`,
      metric,
      operator,
      threshold: t,
      label: label.trim() || `${METRIC_LABELS[metric]} ${operator === 'gte' ? 'بالاتر از' : 'پایین‌تر از'} ${t}`,
      active: true,
    });
    setLabel('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          هشدارهای هوشمند و مرکز خروجی اکسل / مودیان
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          تعریف آستانه قیمت، حباب سکه و فرصت آربیتراژ همراه با خروجی CSV سازگار با اکسل فارسی و پشتیبان کامل JSON.
        </p>
      </div>

      {/* Add Alert */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">تعریف هشدار جدید</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">شاخص هدف</span>
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as MarketAlert['metric'])}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              {availableMetrics.map((m) => (
                <option key={m} value={m}>
                  {METRIC_LABELS[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">شرط</span>
            <select
              value={operator}
              onChange={(e) => setOperator(e.target.value as MarketAlert['operator'])}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            >
              <option value="gte">بیشتر یا مساوی</option>
              <option value="lte">کمتر یا مساوی</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">آستانه عددی</span>
            <input
              required
              type="number"
              step="any"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-slate-500">عنوان هشدار</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="اختیاری"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white"
          >
            ثبت هشدار
          </button>
        </div>
      </form>

      {/* Alerts List */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {visibleAlerts.map((al) => {
            const liveVal = currentMetrics[al.metric];
            const triggered =
              al.active && (al.operator === 'gte' ? liveVal >= al.threshold : liveVal <= al.threshold);
            return (
              <div key={al.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{al.label}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {METRIC_LABELS[al.metric]} · مقدار فعلی:{' '}
                    <span className="font-numeric">{formatNumericLtr(liveVal, liveVal < 100 ? 2 : 0)}</span>
                    {' · '}آستانه:{' '}
                    <span className="font-numeric">{formatNumericLtr(al.threshold, al.threshold < 100 ? 2 : 0)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs font-medium ${
                      !al.active
                        ? 'text-slate-400'
                        : triggered
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {!al.active ? 'غیرفعال' : triggered ? 'فعال‌شده (به آستانه رسید)' : 'در حال پایش'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleAlert(al.id)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {al.active ? 'توقف' : 'فعال‌سازی'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAlert(al.id)}
                    aria-label={`حذف هشدار ${al.label}`}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Export Center */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          دانلود گزارش‌های اکسل (CSV فارسی) و پشتیبان کامل
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() =>
              exportCsvFile(
                'zarban-inventory.csv',
                ['کد', 'عنوان', 'دسته', 'وزن گرم', 'عیار', 'تعداد', 'کد انگ', 'محل'],
                inventory.map((i) => [
                  i.code,
                  i.title,
                  i.category,
                  i.weightGrams,
                  i.purity,
                  i.quantity,
                  i.angCode || '',
                  i.location,
                ])
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            <Download className="w-4 h-4 text-amber-600" />
            خروجی انبار طلا
          </button>

          <button
            type="button"
            onClick={() =>
              exportCsvFile(
                'zarban-ledger.csv',
                ['تاریخ', 'نوع سند', 'تغییر وزن ۱۸ عیار', 'تغییر تومان', 'کد انگ', 'توضیحات'],
                ledgerEntries.map((e) => [
                  e.date,
                  e.entryType,
                  e.weightDeltaGram18,
                  e.cashDeltaToman,
                  e.angCode || '',
                  e.description,
                ])
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            <Download className="w-4 h-4 text-amber-600" />
            خروجی دفتر ته‌حساب
          </button>

          <button
            type="button"
            onClick={() =>
              exportCsvFile(
                'zarban-invoices-moadian.csv',
                ['شماره فاکتور', 'تاریخ', 'خریدار', 'کد ملی', 'کالا', 'مبلغ کل تومان', 'آماده مودیان'],
                invoices.map((inv) => [
                  inv.invoiceNumber,
                  inv.date,
                  inv.customerName,
                  inv.customerNationalId,
                  inv.itemTitle,
                  Math.round(inv.result.totalToman),
                  inv.moadianReady ? 'بله' : 'خیر',
                ])
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            <Download className="w-4 h-4 text-amber-600" />
            فاکتورها (مودیان)
          </button>

          <button
            type="button"
            onClick={() =>
              exportCsvFile(
                'zarban-customers-crm.csv',
                ['کد کارتابل', 'نام مشتری', 'رده', 'رسته طلا', 'شهر', 'موبایل', 'تعداد قرارداد اقساطی'],
                customers.map((c) => [
                  c.portalCode,
                  c.fullName,
                  c.tier,
                  c.preferredGoldClass,
                  c.city,
                  c.phone,
                  c.contracts.length,
                ])
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            <Download className="w-4 h-4 text-amber-600" />
            خروجی مشتریان (CRM)
          </button>

          <button
            type="button"
            onClick={() =>
              exportCsvFile(
                'zarban-daily-stocktakes.csv',
                ['تاریخ', 'انبارگردان', 'گنجینه دفتری', 'گنجینه شمارش', 'دست مشتری', 'مغایرت گرم', 'وضعیت'],
                stocktakeAudits.map((a) => [
                  a.date,
                  a.operatorName,
                  a.bookVaultGrams,
                  a.countedVaultGrams,
                  a.inCustomerHandsGrams,
                  a.varianceGrams,
                  a.status,
                ])
              )
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-200"
          >
            <Download className="w-4 h-4 text-amber-600" />
            گزارش انبارگردانی
          </button>

          <button
            type="button"
            onClick={() =>
              exportJsonBackup('zarban-full-backup.json', {
                exportedAt: new Date().toISOString(),
                executionLogCount: canViewArbitrage ? executionLog.length : 0,
                ...(fullBackupPayload as object),
              })
            }
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-amber-600 hover:bg-slate-800 dark:hover:bg-amber-500 px-4 py-3 text-sm font-medium text-white"
          >
            <Download className="w-4 h-4" />
            پشتیبان کامل JSON
          </button>
        </div>
      </section>
    </div>
  );
}
