import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Layers,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AuditLogEntry, CustomerProfile, InventoryItem, SavedInvoice } from '../types/gold';
import { formatNumericLtr, formatToman } from '../utils/goldMath';
import {
  COMPETITOR_MATRIX,
  evaluateInvoiceCompliance,
  parseInventoryCsv,
  verifyAuditChain,
} from '../utils/goldEnterprise';

type ComplianceTab = 'moadian' | 'audit' | 'migration' | 'competitors';

interface ComplianceAndAuditViewProps {
  invoices: SavedInvoice[];
  customers: CustomerProfile[];
  auditLog: AuditLogEntry[];
  onImportInventory: (items: InventoryItem[]) => void;
  onLogAudit: (module: 'مودیان و CSV', summary: string) => void;
}

const SAMPLE_CSV = `عنوان,دسته,وزن,عیار,تعداد,محل
النگو تراش آینه‌ای,طلای نو,۱۴.۲,۷۵۰,۴,ویترین الف
شمش پلمپ ۲۵ گرمی,شمش,25,999,2,گاوصندوق اصلی
سکه امامی بانکی,سکه,8.133,900,5,گاوصندوق سکه`;

export function ComplianceAndAuditView({
  invoices,
  customers,
  auditLog,
  onImportInventory,
  onLogAudit,
}: ComplianceAndAuditViewProps) {
  const [tab, setTab] = useState<ComplianceTab>('moadian');
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const invoiceEvaluations = useMemo(
    () => invoices.map((inv) => ({ invoice: inv, check: evaluateInvoiceCompliance(inv) })),
    [invoices]
  );

  const readyCount = invoiceEvaluations.filter((e) => e.check.moadianStatus === 'آماده ارسال').length;
  const flaggedCount = invoiceEvaluations.length - readyCount;
  const unverifiedCustomers = customers.filter((c) => !c.kycVerified).length;
  const chainStatus = useMemo(() => verifyAuditChain(auditLog), [auditLog]);
  const csvPreview = useMemo(() => parseInventoryCsv(csvText), [csvText]);

  const handleExportMoadianJson = () => {
    const payload = {
      schemaVersion: 'Moadian-Gold-Sandbox-1405',
      generatedAt: new Date().toISOString(),
      disclaimer: 'فایل شبیه‌ساز آماده تطبیق با درگاه رسمی سامانه مودیان سازمان امور مالیاتی',
      invoices: invoiceEvaluations.map(({ invoice, check }) => ({
        invoiceNumber: invoice.invoiceNumber,
        sandboxTaxId: check.sandboxTaxId,
        date: invoice.date,
        buyerName: invoice.customerName,
        buyerNationalId: invoice.customerNationalId,
        totalToman: invoice.result.totalToman,
        vatBaseToman: check.vatBaseToman,
        vatRatePct: check.vatRatePct,
        expectedVatToman: check.expectedVatToman,
        status: check.moadianStatus,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zarban-moadian-batch-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onLogAudit('مودیان و CSV', `خروجی بسته آزمایشی سامانه مودیان شامل ${invoiceEvaluations.length} فاکتور دریافت شد`);
    setExportNotice('فایل JSON آماده بررسی و ارسال به درگاه سامانه مودیان دانلود شد.');
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleCommitCsvImport = () => {
    if (csvPreview.items.length === 0) return;
    onImportInventory(csvPreview.items);
    onLogAudit('مودیان و CSV', `مهاجرت ${csvPreview.items.length} قلم موجودی از فایل CSV به انبار زربان`);
    setImportNotice(`${csvPreview.items.length.toLocaleString('fa-IR')} قلم کالا با موفقیت به انبار حسابداری اضافه شد.`);
    setTimeout(() => setImportNotice(null), 5000);
  };

  const renderMatrixCell = (val: boolean | string) => {
    if (val === true) {
      return <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold"><CheckCircle2 className="w-4 h-4" /> دارد</span>;
    }
    if (val === false) {
      return <span className="text-slate-400">—</span>;
    }
    return <span className="text-[11px] px-2 py-0.5 rounded bg-amber-100/80 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300">{val}</span>;
  };

  return (
    <div className="space-y-6 panel-enter">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card-3d zarban-kpi-emerald rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-400">فاکتورهای آماده مودیان</div>
          <div className="mt-1.5 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {readyCount} / {invoiceEvaluations.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">انطباق با مالیات ارزش‌افزوده اجرت و سود</div>
        </div>
        <div className="card-3d zarban-kpi-amber rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-amber-700 dark:text-amber-400">پرونده‌های نیازمند KYC/AML</div>
          <div className="mt-1.5 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {flaggedCount + unverifiedCustomers}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">سقف الزام کد ملی: ۱۰ میلیون تومان</div>
        </div>
        <div className="card-3d zarban-kpi-indigo rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400">سلامت زنجیره حسابرسی</div>
          <div className="mt-1.5 text-lg font-bold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
            {chainStatus.isValid ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5 text-rose-600" />}
            {chainStatus.isValid ? 'بدون دستکاری' : 'هشدار مغایرت'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">تعداد رویداد ثبت‌شده: <span className="font-numeric">{chainStatus.checkedCount}</span></div>
        </div>
        <div className="card-3d zarban-kpi-rose rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-rose-700 dark:text-rose-400">آمادگی مهاجرت از رقبا</div>
          <div className="mt-1.5 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {csvPreview.items.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">پشتیبانی از اکسل / CSV فارسی</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'moadian' as ComplianceTab, label: 'سامانه مودیان و پول‌شویی (KYC)', icon: ShieldCheck },
          { id: 'audit' as ComplianceTab, label: 'دفتر حسابرسی غیرقابل‌حذف', icon: History },
          { id: 'migration' as ComplianceTab, label: 'مهاجرت داده Excel / CSV', icon: FileSpreadsheet },
          { id: 'competitors' as ComplianceTab, label: 'ماتریس مقایسه رقبا', icon: Layers },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
                active
                  ? 'zarban-btn-primary'
                  : 'border border-slate-200 dark:border-slate-700 zarban-card text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Moadian & AML/KYC */}
      {tab === 'moadian' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-300/60 dark:border-amber-700/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-bold">انطباق با قانون مالیات بر ارزش‌افزوده و مبارزه با پول‌شویی ایران</div>
              <div className="text-xs opacity-90">
                اصل طلا معاف از مالیات است؛ نرخ ارزش‌افزوده فقط روی اجرت ساخت و سود فروشنده محاسبه می‌شود. خروجی این بخش در حالت آماده ارسال (Sandbox) تولید می‌شود.
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportMoadianJson}
              className="inline-flex items-center gap-2 zarban-btn-primary rounded-lg px-4 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              خروجی JSON سامانه مودیان
            </button>
          </div>

          {exportNotice && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 p-3 text-xs text-emerald-800 dark:text-emerald-200">
              {exportNotice}
            </div>
          )}

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-right">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3">شماره فاکتور / شناسه آزمایشی</th>
                  <th className="p-3">خریدار و کد ملی</th>
                  <th className="p-3">جمع کل (تومان)</th>
                  <th className="p-3">مبنای ارزش‌افزوده (اجرت+سود)</th>
                  <th className="p-3">مالیات مورد انتظار</th>
                  <th className="p-3">وضعیت KYC / مودیان</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {invoiceEvaluations.map(({ invoice, check }) => (
                  <tr key={invoice.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3">
                      <div className="font-numeric font-semibold text-slate-900 dark:text-white">{invoice.invoiceNumber}</div>
                      <div className="text-[11px] font-numeric text-slate-500">{check.sandboxTaxId}</div>
                    </td>
                    <td className="p-3">
                      <div>{invoice.customerName}</div>
                      <div className="text-[11px] font-numeric text-slate-500">{invoice.customerNationalId || 'ثبت نشده'}</div>
                    </td>
                    <td className="p-3 font-numeric whitespace-nowrap">{formatToman(invoice.result.totalToman)}</td>
                    <td className="p-3 font-numeric whitespace-nowrap">{formatToman(check.vatBaseToman)}</td>
                    <td className="p-3 font-numeric whitespace-nowrap">{formatToman(check.expectedVatToman)}</td>
                    <td className="p-3 whitespace-nowrap">
                      {check.moadianStatus === 'آماده ارسال' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                          <CheckCircle2 className="w-4 h-4" />
                          آماده ارسال
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-medium">
                          <AlertTriangle className="w-4 h-4" />
                          {check.moadianStatus}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Immutable Hash-Chained Audit Trail */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
              <Lock className="w-4 h-4 zarban-text-brand" />
              دفتر ثبت رویدادهای غیرقابل‌حذف با زنجیره هش (SHA-Style Integrity Check)
            </div>
            <span className={`text-xs font-bold px-3 py-1 rounded ${chainStatus.isValid ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300' : 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300'}`}>
              {chainStatus.isValid ? `زنجیره سالم (${chainStatus.checkedCount.toLocaleString('fa-IR')} رکورد)` : 'هشدار دستکاری رکورد'}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3">زمان</th>
                  <th className="p-3">کاربر / نقش</th>
                  <th className="p-3">بخش</th>
                  <th className="p-3">شرح عملیات</th>
                  <th className="p-3">امضای هش (Entry Hash)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {auditLog.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="p-3 whitespace-nowrap text-slate-500">{entry.timestamp}</td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">{entry.actorName}</div>
                      <div className="text-[10px] text-slate-500">{entry.actorRole === 'creator' ? 'مدیر کل' : 'فروشنده'}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">{entry.module}</td>
                    <td className="p-3 text-slate-800 dark:text-slate-200">{entry.actionSummary}</td>
                    <td className="p-3 font-numeric text-[11px] text-slate-500 whitespace-nowrap">
                      {entry.entryHash}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Excel / CSV Migration Tool */}
      {tab === 'migration' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">مهاجرت داده از نرم‌افزارهای قدیمی (چرتکه، کیان‌پرداز، اونس، زرنگار)</h2>
                <p className="text-xs text-slate-500 mt-0.5">فرمت ستون‌ها: عنوان، دسته، وزن (گرم)، عیار، تعداد، محل نگهداری</p>
              </div>
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="w-4 h-4" />
                بارگذاری فایل CSV
                <input type="file" accept=".csv,.txt" onChange={handleCsvFileUpload} className="hidden" />
              </label>
            </div>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs font-numeric text-right"
              dir="rtl"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                قابل ورود: <span className="font-numeric font-bold text-emerald-700 dark:text-emerald-400">{csvPreview.items.length}</span> قلم · رد شده:{' '}
                <span className="font-numeric">{csvPreview.skippedRows}</span>
              </div>
              <button
                type="button"
                disabled={csvPreview.items.length === 0}
                onClick={handleCommitCsvImport}
                className="zarban-btn-primary disabled:opacity-50 rounded-lg px-4 py-2 text-xs sm:text-sm font-medium"
              >
                ورود مستقیم به انبار زربان
              </button>
            </div>
            {importNotice && (
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 p-3 text-xs text-emerald-800 dark:text-emerald-200">
                {importNotice}
              </div>
            )}
          </div>

          {csvPreview.items.length > 0 && (
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3">عنوان</th>
                    <th className="p-3">دسته</th>
                    <th className="p-3">وزن (گرم)</th>
                    <th className="p-3">عیار</th>
                    <th className="p-3">تعداد</th>
                    <th className="p-3">محل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {csvPreview.items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-3 font-medium">{item.title}</td>
                      <td className="p-3">{item.category}</td>
                      <td className="p-3 font-numeric">{formatNumericLtr(item.weightGrams, 3)}</td>
                      <td className="p-3 font-numeric">{item.purity}</td>
                      <td className="p-3 font-numeric">{item.quantity}</td>
                      <td className="p-3">{item.location}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Competitor Feature Matrix from Spec */}
      {tab === 'competitors' && (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card overflow-x-auto">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">ماتریس مقایسه قابلیت‌های زربان با رقبای داخلی و بین‌المللی</h2>
            <p className="text-xs text-slate-500 mt-1">بر مبنای سند تحلیل بازار و مستندات رسمی رقبای ایرانی و جهانی (دی ۱۴۰۵)</p>
          </div>
          <table className="w-full text-xs sm:text-sm text-right">
            <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="p-3">قابلیت کلیدی</th>
                <th className="p-3 zarban-text-brand font-bold">زربان</th>
                <th className="p-3">چرتکه</th>
                <th className="p-3">کیان‌پرداز</th>
                <th className="p-3">اونس (پژواک)</th>
                <th className="p-3">زرنگار</th>
                <th className="p-3">رقبای جهانی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {COMPETITOR_MATRIX.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="p-3 font-medium text-slate-900 dark:text-white">{row.feature}</td>
                  <td className="p-3">{renderMatrixCell(row.zarban)}</td>
                  <td className="p-3">{renderMatrixCell(row.chortkeh)}</td>
                  <td className="p-3">{renderMatrixCell(row.kian)}</td>
                  <td className="p-3">{renderMatrixCell(row.ounce)}</td>
                  <td className="p-3">{renderMatrixCell(row.zarnegar)}</td>
                  <td className="p-3">{renderMatrixCell(row.global)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
