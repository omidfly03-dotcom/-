import React, { useEffect, useState } from 'react';
import { Bug, CheckCircle2, Send, Sparkles, X } from 'lucide-react';
import type {
  ActiveSection,
  BugReportCategory,
  BugReportSeverity,
  BugReportType,
  CapturedRuntimeError,
  PilotFeedbackReport,
} from '../types/gold';
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  validateBugDraft,
} from '../utils/pilotTesting';

export interface BugModalPrefill {
  type?: BugReportType;
  severity?: BugReportSeverity;
  category?: BugReportCategory;
  title?: string;
  description?: string;
  expectedBehavior?: string;
  qaTestId?: string;
}

interface BugReportModalProps {
  open: boolean;
  onClose: () => void;
  authToken: string;
  activeSection: ActiveSection;
  activeSectionLabel: string;
  streamStatus: string;
  capturedErrors: CapturedRuntimeError[];
  prefill?: BugModalPrefill | null;
  onSubmitted: (report: PilotFeedbackReport) => void;
}

const SECTION_TO_CATEGORY: Partial<Record<ActiveSection, BugReportCategory>> = {
  pulse: 'live_rates',
  showroom: 'showroom',
  accounting: 'accounting',
  operations: 'workshop',
  compliance: 'compliance',
  stocktake: 'inventory',
  reports: 'accounting',
  crm: 'other',
  assay: 'inventory',
  portfolio: 'other',
};

export const BugReportModal: React.FC<BugReportModalProps> = ({
  open,
  onClose,
  authToken,
  activeSection,
  activeSectionLabel,
  streamStatus,
  capturedErrors,
  prefill,
  onSubmitted,
}) => {
  const [type, setType] = useState<BugReportType>('bug');
  const [severity, setSeverity] = useState<BugReportSeverity>('medium');
  const [category, setCategory] = useState<BugReportCategory>('other');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expectedBehavior, setExpectedBehavior] = useState('');
  const [actualBehavior, setActualBehavior] = useState('');
  const [includeErrors, setIncludeErrors] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setCreatedTicket(null);
    setType(prefill?.type ?? 'bug');
    setSeverity(prefill?.severity ?? 'medium');
    setCategory(prefill?.category ?? SECTION_TO_CATEGORY[activeSection] ?? 'other');
    setTitle(prefill?.title ?? '');
    setDescription(prefill?.description ?? '');
    setExpectedBehavior(prefill?.expectedBehavior ?? '');
    setActualBehavior('');
    setIncludeErrors(capturedErrors.length > 0);
  }, [open, prefill, activeSection, capturedErrors.length]);

  if (!open) return null;

  const viewportLabel =
    typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : 'نامشخص';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const validationError = validateBugDraft({
      type,
      severity,
      category,
      title,
      description,
      expectedBehavior,
      actualBehavior,
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/pilot/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type,
          severity,
          category,
          title: title.trim(),
          description: description.trim(),
          expectedBehavior: expectedBehavior.trim() || undefined,
          actualBehavior: actualBehavior.trim() || undefined,
          activeSection,
          viewport: viewportLabel,
          streamStatus,
          qaTestId: prefill?.qaTestId,
          capturedErrors: includeErrors ? capturedErrors.slice(0, 8) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'ثبت گزارش ناموفق بود. لطفاً دوباره تلاش کنید.');
        return;
      }
      setCreatedTicket(data.report.ticketCode);
      onSubmitted(data.report);
    } catch {
      setErrorMsg('ارتباط با سرور برای ثبت گزارش برقرار نشد.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141210] shadow-2xl"
      >
        <div className="sticky top-0 z-10 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#141210]/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400">
              <Bug className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                گزارش سریع باگ و بازخورد طلافروشان
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                صفحه فعلی: {activeSectionLabel} · نمایشگر: <span className="font-numeric">{viewportLabel}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {createdTicket ? (
          <div className="p-6 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                گزارش شما با موفقیت ثبت شد
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                کد پیگیری: <span className="font-numeric font-bold text-emerald-700 dark:text-emerald-400">{createdTicket}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                این گزارش مستقیماً در پنل سازنده ثبت شد. وضعیت آن را در بخش «تست میدانی و گزارش باگ» می‌توانید پیگیری کنید.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold zarban-btn-primary"
            >
              بستن و ادامه تست
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('bug')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border font-semibold transition-colors ${
                  type === 'bug'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Bug className="w-4 h-4" />
                گزارش باگ / خطا
              </button>
              <button
                type="button"
                onClick={() => setType('suggestion')}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border font-semibold transition-colors ${
                  type === 'suggestion'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                پیشنهاد قابلیت جدید
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium text-slate-700 dark:text-slate-300">شدت / اولویت</label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as BugReportSeverity)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  {(Object.keys(BUG_SEVERITY_LABELS) as BugReportSeverity[]).map((k) => (
                    <option key={k} value={k}>
                      {BUG_SEVERITY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-1 font-medium text-slate-700 dark:text-slate-300">بخش مرتبط</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BugReportCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  {(Object.keys(BUG_CATEGORY_LABELS) as BugReportCategory[]).map((k) => (
                    <option key={k} value={k}>
                      {BUG_CATEGORY_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block mb-1 font-medium text-slate-700 dark:text-slate-300">عنوان کوتاه گزارش</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: عدد مالیات در فاکتور طلای کهنه اشتباه گرد می‌شود"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block mb-1 font-medium text-slate-700 dark:text-slate-300">
                چه اتفاقی افتاد؟ (مراحل تکرار مشکل)
              </label>
              <textarea
                required
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="بنویسید چه دکمه‌ای را زدید، چه عددی وارد کردید و چه اتفاقی افتاد..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block mb-1 font-medium text-slate-700 dark:text-slate-300">
                  انتظار داشتید چه شود؟ (اختیاری)
                </label>
                <input
                  value={expectedBehavior}
                  onChange={(e) => setExpectedBehavior(e.target.value)}
                  placeholder="مثلاً: کسر دقیق وزن طلای کهنه"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
              <div>
                <label className="block mb-1 font-medium text-slate-700 dark:text-slate-300">
                  نتیجه واقعی چه بود؟ (اختیاری)
                </label>
                <input
                  value={actualBehavior}
                  onChange={(e) => setActualBehavior(e.target.value)}
                  placeholder="مثلاً: دکمه چاپ باز نشد"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </div>
            </div>

            {capturedErrors.length > 0 && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/25 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeErrors}
                  onChange={(e) => setIncludeErrors(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-900 dark:text-amber-200">
                    ضمیمه‌کردن <span className="font-numeric">{capturedErrors.length}</span> خطای فنی ثبت‌شده مرورگر
                  </div>
                  <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80 line-clamp-2" dir="ltr">
                    {capturedErrors[0].message}
                  </div>
                </div>
              </label>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl font-semibold zarban-btn-primary disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'در حال ارسال...' : 'ثبت و ارسال به سازنده'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
