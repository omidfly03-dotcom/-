import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpLeft,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Download,
  Lock,
  MessageSquareText,
  RefreshCw,
  Search,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  ActiveSection,
  AuditModule,
  BugReportSeverity,
  BugReportStatus,
  PilotChecklistStatus,
  PilotFeedbackReport,
  StoreChecklistRecord,
} from '../types/gold';
import {
  BUG_CATEGORY_LABELS,
  BUG_SEVERITY_LABELS,
  BUG_STATUS_LABELS,
  buildBugExportCsv,
  computePilotChecklistStats,
  DAILY_STORE_CHECKLIST_ITEMS,
  PILOT_INTERVIEW_QUESTIONS,
  PILOT_TEST_CASES,
} from '../utils/pilotTesting';
import type { BugModalPrefill } from './BugReportModal';

type PilotTab = 'qa' | 'tickets' | 'store_ops' | 'interview';

interface PilotTestingViewProps {
  authToken: string;
  isCreator: boolean;
  operatorName: string;
  qaResults: Record<string, PilotChecklistStatus>;
  onUpdateQaResults: (next: Record<string, PilotChecklistStatus>) => void;
  storeChecklist: Record<string, StoreChecklistRecord>;
  onUpdateStoreChecklist: (next: Record<string, StoreChecklistRecord>) => void;
  reportsRefreshKey: number;
  onNavigate: (section: ActiveSection) => void;
  onOpenBugModal: (prefill?: BugModalPrefill) => void;
  onLogAudit: (module: AuditModule, summary: string) => void;
}

const SEVERITY_BADGE: Record<BugReportSeverity, string> = {
  critical: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900',
  high: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  medium: 'text-sky-800 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-900',
  low: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
};

const STATUS_BADGE: Record<BugReportStatus, string> = {
  new: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900',
  triaging: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
  fixed: 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
  wontfix: 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
  duplicate: 'text-purple-800 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-900',
};

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export const PilotTestingView: React.FC<PilotTestingViewProps> = ({
  authToken,
  isCreator,
  operatorName,
  qaResults,
  onUpdateQaResults,
  storeChecklist,
  onUpdateStoreChecklist,
  reportsRefreshKey,
  onNavigate,
  onOpenBugModal,
  onLogAudit,
}) => {
  const [activeTab, setActiveTab] = useState<PilotTab>('qa');
  const [reports, setReports] = useState<PilotFeedbackReport[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    openCount: 0,
    criticalCount: 0,
    fixedCount: 0,
    autoErrorCount: 0,
    interviewCount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BugReportStatus>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Store open/close checklist state
  const currentDay = todayKey();
  const [storePhase, setStorePhase] = useState<'open' | 'close'>('open');
  const [shiftNote, setShiftNote] = useState('');

  // 11-question pilot interview state
  const [interviewAnswers, setInterviewAnswers] = useState<Record<string, string>>({});
  const [interviewSubmitting, setInterviewSubmitting] = useState(false);
  const [interviewMessage, setInterviewMessage] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/pilot/reports', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'خطا در دریافت گزارش‌های تست و باگ.');
        return;
      }
      setReports(data.reports || []);
      if (data.summary) setSummary(data.summary);
    } catch {
      setErrorMsg('ارتباط با سرور برای دریافت گزارش‌ها برقرار نشد.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadReports();
  }, [loadReports, reportsRefreshKey]);

  const qaStats = useMemo(() => computePilotChecklistStats(qaResults), [qaResults]);

  const currentPhaseKey = `${currentDay}_${storePhase}`;
  const currentChecklistRec: StoreChecklistRecord = storeChecklist[currentPhaseKey] || {
    dateKey: currentDay,
    phase: storePhase,
    checkedIds: [],
    operatorName,
  };
  const phaseTasks = DAILY_STORE_CHECKLIST_ITEMS.filter((i) => i.phase === storePhase);
  const allTodayChecked =
    DAILY_STORE_CHECKLIST_ITEMS.filter((i) => i.phase === 'open').filter((i) =>
      (storeChecklist[`${currentDay}_open`]?.checkedIds || []).includes(i.id)
    ).length +
    DAILY_STORE_CHECKLIST_ITEMS.filter((i) => i.phase === 'close').filter((i) =>
      (storeChecklist[`${currentDay}_close`]?.checkedIds || []).includes(i.id)
    ).length;

  const filteredReports = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return reports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.ticketCode.toLowerCase().includes(q) ||
        r.shopName.toLowerCase().includes(q) ||
        r.reporterId.toLowerCase().includes(q)
      );
    });
  }, [reports, searchTerm, statusFilter]);

  const handleSetQaResult = (testId: string, status: PilotChecklistStatus) => {
    onUpdateQaResults({ ...qaResults, [testId]: status });
    if (status === 'fail') {
      const test = PILOT_TEST_CASES.find((t) => t.id === testId);
      if (test) {
        onOpenBugModal({
          type: 'bug',
          severity: test.priority === 'ضروری' ? 'high' : 'medium',
          category:
            test.section === 'pulse'
              ? 'live_rates'
              : test.section === 'accounting'
                ? 'accounting'
                : test.section === 'operations'
                  ? 'workshop'
                  : test.section === 'compliance'
                    ? 'compliance'
                    : test.section === 'stocktake'
                      ? 'inventory'
                      : test.section === 'showroom'
                        ? 'showroom'
                        : 'ui_mobile',
          title: `باگ در تست: ${test.title}`,
          description: `مرحله ناموفق در چک‌لیست تست میدانی: ${test.steps}`,
          expectedBehavior: test.expectedResult,
          qaTestId: test.id,
        });
      }
    }
  };

  const handleToggleStoreTask = (taskId: string) => {
    const exists = currentChecklistRec.checkedIds.includes(taskId);
    const nextIds = exists
      ? currentChecklistRec.checkedIds.filter((id) => id !== taskId)
      : [...currentChecklistRec.checkedIds, taskId];
    onUpdateStoreChecklist({
      ...storeChecklist,
      [currentPhaseKey]: {
        ...currentChecklistRec,
        checkedIds: nextIds,
        operatorName,
        note: shiftNote || currentChecklistRec.note,
      },
    });
  };

  const handleSignOffStorePhase = () => {
    onUpdateStoreChecklist({
      ...storeChecklist,
      [currentPhaseKey]: {
        ...currentChecklistRec,
        completedAt: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        operatorName,
        note: shiftNote.trim() || undefined,
      },
    });
    onLogAudit(
      'انبارگردانی',
      `تایید و امضای چک‌لیست ${storePhase === 'open' ? 'بازگشایی صبح' : 'بستن عصر'} فروشگاه (${currentChecklistRec.checkedIds.length} از ${phaseTasks.length} مورد)`
    );
  };

  const handleUpdateTicket = async (id: string, patch: { status?: BugReportStatus; devNote?: string }) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/pilot/reports/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        await loadReports();
        onLogAudit('امنیت و دسترسی', `به‌روزرسانی وضعیت گزارش تست شناسه ${id}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTicket = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/pilot/reports/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        await loadReports();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const csv = buildBugExportCsv(
      filteredReports.map((r) => ({
        ticketCode: r.ticketCode,
        createdAt: r.createdAt,
        type: r.type,
        severity: BUG_SEVERITY_LABELS[r.severity],
        status: BUG_STATUS_LABELS[r.status],
        category: BUG_CATEGORY_LABELS[r.category],
        reporterId: r.reporterId,
        shopName: r.shopName,
        activeSection: r.activeSection,
        title: r.title,
        description: r.description,
        devNote: r.devNote,
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zarban-pilot-bugs-${todayKey()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(filteredReports, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zarban-pilot-bugs-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    setInterviewMessage(null);
    const filled = Object.entries(interviewAnswers).filter(([, v]) => v.trim().length > 0);
    if (filled.length < 2) {
      setInterviewMessage('لطفاً حداقل به ۲ سؤال از پرسشنامه میدانی پاسخ دهید تا ثبت شود.');
      return;
    }

    setInterviewSubmitting(true);
    try {
      const summaryLines = filled
        .slice(0, 3)
        .map(([k, v]) => {
          const q = PILOT_INTERVIEW_QUESTIONS.find((item) => item.id === k);
          return `${q?.topic || k}: ${v.trim().slice(0, 90)}`;
        })
        .join(' | ');

      const res = await fetch('/api/pilot/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type: 'interview',
          severity: 'low',
          category: 'other',
          title: `مصاحبه میدانی طلافروش (${filled.length} پاسخ از ۱۱ سؤال)`,
          description: summaryLines,
          activeSection: 'pilot',
          viewport: `${window.innerWidth}×${window.innerHeight}`,
          streamStatus: 'connected',
          interviewAnswers: Object.fromEntries(filled),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setInterviewMessage(data?.error || 'ثبت پرسشنامه ناموفق بود.');
        return;
      }
      setInterviewMessage(`بازخورد ارزشمند شما با کد ${data.report.ticketCode} در سرور ثبت شد. سپاس از همراهی شما!`);
      setInterviewAnswers({});
      await loadReports();
    } catch {
      setInterviewMessage('ارتباط با سرور برای ارسال پرسشنامه برقرار نشد.');
    } finally {
      setInterviewSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isCreator ? 'مرکز مدیریت تست پایلوت و تریاژ باگ‌ها' : 'مرکز تست آزمایشی و گزارش باگ طلافروشان'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isCreator
              ? 'مشاهده متمرکز تمام باگ‌ها، پیشنهادها و پاسخ مصاحبه‌های ارسال‌شده توسط طلافروشان تست‌کننده'
              : 'گام‌به‌گام بخش‌های سامانه را آزمایش کنید، باگ‌ها را با یک کلیک ثبت کنید و چک‌لیست روزانه فروشگاه را تکمیل نمایید.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadReports()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            بروزرسانی
          </button>
          <button
            type="button"
            onClick={() => onOpenBugModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold zarban-btn-primary whitespace-nowrap"
          >
            <Bug className="w-4 h-4" />
            ثبت سریع باگ / پیشنهاد
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-slate-500 dark:text-slate-400">پیشرفت تست هدایت‌شده</div>
          <div className="text-2xl font-bold font-numeric mt-1.5 text-emerald-700 dark:text-emerald-400">
            {qaStats.progressPct}٪
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {qaStats.completed} از {qaStats.totalTests} سناریو ({qaStats.passed} سالم · {qaStats.failed} باگ)
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-slate-500 dark:text-slate-400">باگ‌ها و گزارش‌های باز</div>
          <div className="text-2xl font-bold font-numeric mt-1.5 text-rose-700 dark:text-rose-400">
            {summary.openCount.toLocaleString('fa-IR')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            بحرانی فعال: {summary.criticalCount.toLocaleString('fa-IR')} مورد
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-slate-500 dark:text-slate-400">گزارش‌های رفع‌شده</div>
          <div className="text-2xl font-bold font-numeric mt-1.5 text-amber-700 dark:text-amber-400">
            {summary.fixedCount.toLocaleString('fa-IR')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            از کل {summary.total.toLocaleString('fa-IR')} گزارش ثبت‌شده
          </div>
        </div>
        <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-slate-500 dark:text-slate-400">چک‌لیست روزانه فروشگاه</div>
          <div className="text-2xl font-bold font-numeric mt-1.5 text-slate-900 dark:text-white">
            {allTodayChecked} / {DAILY_STORE_CHECKLIST_ITEMS.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">بازگشایی صبح و بستن عصر امروز</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'qa' as const, label: 'چک‌لیست تست و کشف باگ', icon: ClipboardCheck },
          {
            id: 'tickets' as const,
            label: isCreator ? `مدیریت باگ‌ها (${summary.total})` : `گزارش‌های من (${summary.total})`,
            icon: Bug,
          },
          { id: 'store_ops' as const, label: 'چک‌لیست باز و بستن فروشگاه', icon: Lock },
          { id: 'interview' as const, label: 'پرسشنامه میدانی (۱۱ سؤال)', icon: MessageSquareText },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'zarban-btn-primary'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141210] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/35 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Tab 1: Guided QA Test Checklist */}
      {activeTab === 'qa' && (
        <div className="space-y-3">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              روی دکمه «رفتن به بخش» بزنید، سناریو را در فروشگاه امتحان کنید و سپس نتیجه را مشخص نمایید. با زدن «دارای باگ»، فرم گزارش به‌صورت خودکار پر می‌شود.
            </div>
            <div className="w-44 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${qaStats.progressPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PILOT_TEST_CASES.map((test, idx) => {
              const status = qaResults[test.id];
              return (
                <div
                  key={test.id}
                  className={`p-4 rounded-2xl border bg-white dark:bg-[#141210] space-y-3 transition-colors ${
                    status === 'pass'
                      ? 'border-emerald-300 dark:border-emerald-800'
                      : status === 'fail'
                        ? 'border-rose-300 dark:border-rose-800'
                        : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-numeric font-bold text-slate-700 dark:text-slate-200">
                          {idx + 1}.
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white text-sm">
                          {test.title}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {test.steps}
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
                        انتظار: {test.expectedResult}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(test.section)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 whitespace-nowrap"
                    >
                      رفتن به بخش
                      <ArrowUpLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleSetQaResult(test.id, 'pass')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        status === 'pass'
                          ? 'bg-emerald-700 border-emerald-700 text-white'
                          : 'border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      سالم / بدون باگ
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetQaResult(test.id, 'fail')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        status === 'fail'
                          ? 'bg-rose-700 border-rose-700 text-white'
                          : 'border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      دارای باگ (گزارش)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetQaResult(test.id, 'skip')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        status === 'skip'
                          ? 'bg-slate-600 border-slate-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      رد شدن
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Submitted Tickets / Creator Triage Panel */}
      {activeTab === 'tickets' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="جستجوی کد تیکت، عنوان، فروشگاه..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141210]"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | BugReportStatus)}
                className="px-3 py-2 rounded-xl text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141210]"
              >
                <option value="all">همه وضعیت‌ها</option>
                {(Object.keys(BUG_STATUS_LABELS) as BugReportStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {BUG_STATUS_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            {isCreator && filteredReports.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  خروجی اکسل (CSV)
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  JSON
                </button>
              </div>
            )}
          </div>

          {filteredReports.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <ClipboardList className="w-8 h-8 mx-auto text-slate-400" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                هنوز گزارشی ثبت نشده است
              </div>
              <p className="text-xs text-slate-500">
                با دکمه «ثبت سریع باگ / پیشنهاد» می‌توانید اولین بازخورد خود را ارسال کنید.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210] space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-numeric font-bold text-slate-900 dark:text-white">
                          {r.ticketCode}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${SEVERITY_BADGE[r.severity]}`}>
                          {BUG_SEVERITY_LABELS[r.severity]}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${STATUS_BADGE[r.status]}`}>
                          {BUG_STATUS_LABELS[r.status]}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {BUG_CATEGORY_LABELS[r.category]}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{r.title}</h4>
                    </div>
                    <div className="text-left text-[11px] text-slate-500 space-y-0.5">
                      <div>
                        {r.shopName} (<span className="font-numeric">{r.reporterId}</span>)
                      </div>
                      <div className="font-numeric">{r.createdAt} · {r.viewport}</div>
                    </div>
                  </div>

                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {r.description}
                  </p>

                  {(r.expectedBehavior || r.actualBehavior) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 text-[11px]">
                      {r.expectedBehavior && (
                        <div>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">انتظار: </span>
                          {r.expectedBehavior}
                        </div>
                      )}
                      {r.actualBehavior && (
                        <div>
                          <span className="font-semibold text-rose-700 dark:text-rose-400">نتیجه واقعی: </span>
                          {r.actualBehavior}
                        </div>
                      )}
                    </div>
                  )}

                  {r.interviewAnswers && Object.keys(r.interviewAnswers).length > 0 && (
                    <details className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                      <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                        مشاهده پاسخ‌های کامل مصاحبه ({Object.keys(r.interviewAnswers).length} سؤال)
                      </summary>
                      <div className="mt-2 space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                        {Object.entries(r.interviewAnswers).map(([k, val]) => {
                          const q = PILOT_INTERVIEW_QUESTIONS.find((item) => item.id === k);
                          return (
                            <div key={k}>
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {q?.topic || k}: <span className="font-normal text-slate-500">{q?.question}</span>
                              </div>
                              <div className="text-slate-700 dark:text-slate-300 mt-0.5">{val}</div>
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  )}

                  {r.capturedErrors && r.capturedErrors.length > 0 && (
                    <div
                      dir="ltr"
                      className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/60 text-[11px] font-mono text-rose-800 dark:text-rose-300 space-y-1"
                    >
                      <div className="font-sans font-semibold flex items-center gap-1" dir="rtl">
                        <AlertCircle className="w-3.5 h-3.5" />
                        خطای فنی ضمیمه‌شده مرورگر ({r.capturedErrors.length})
                      </div>
                      {r.capturedErrors.slice(0, 3).map((err) => (
                        <div key={err.id} className="break-words">
                          [{err.timestamp}] {err.message}
                        </div>
                      ))}
                    </div>
                  )}

                  {r.devNote && !isCreator && (
                    <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200">
                      <span className="font-semibold">پاسخ تیم فنی: </span>
                      {r.devNote}
                    </div>
                  )}

                  {isCreator && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <select
                        disabled={busyId === r.id}
                        value={r.status}
                        onChange={(e) =>
                          void handleUpdateTicket(r.id, { status: e.target.value as BugReportStatus })
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      >
                        {(Object.keys(BUG_STATUS_LABELS) as BugReportStatus[]).map((k) => (
                          <option key={k} value={k}>
                            {BUG_STATUS_LABELS[k]}
                          </option>
                        ))}
                      </select>
                      <input
                        value={noteDrafts[r.id] ?? r.devNote ?? ''}
                        onChange={(e) => setNoteDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
                        placeholder="یادداشت فنی یا پاسخ به طلافروش..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() =>
                          void handleUpdateTicket(r.id, { devNote: noteDrafts[r.id] ?? r.devNote ?? '' })
                        }
                        className="px-3 py-1.5 rounded-lg font-semibold bg-emerald-700 hover:bg-emerald-800 text-white"
                      >
                        ذخیره یادداشت
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => void handleDeleteTicket(r.id)}
                        aria-label="حذف گزارش"
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Daily Store Open / Close Security Checklist */}
      {activeTab === 'store_ops' && (
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                چک‌لیست عملیاتی بازگشایی و بستن فروشگاه
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                تاریخ: <span className="font-numeric">{new Date().toLocaleDateString('fa-IR')}</span> · مسئول شیفت: {operatorName}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStorePhase('open')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
                  storePhase === 'open'
                    ? 'zarban-btn-primary border-transparent'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                بازگشایی صبح
              </button>
              <button
                type="button"
                onClick={() => setStorePhase('close')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border ${
                  storePhase === 'close'
                    ? 'zarban-btn-primary border-transparent'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                بستن عصر / شب
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {phaseTasks.map((task) => {
              const checked = currentChecklistRec.checkedIds.includes(task.id);
              return (
                <label
                  key={task.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    checked
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/25'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleStoreTask(task.id)}
                    className="mt-1 rounded"
                  />
                  <div>
                    <div className={`text-sm font-semibold ${checked ? 'text-emerald-900 dark:text-emerald-200' : 'text-slate-900 dark:text-white'}`}>
                      {task.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{task.hint}</div>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <input
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              placeholder="یادداشت تحویل شیفت (اختیاری)..."
              className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl text-xs border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
            <button
              type="button"
              onClick={handleSignOffStorePhase}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold zarban-btn-primary"
            >
              <CheckCircle2 className="w-4 h-4" />
              تایید و ثبت در دفتر حسابرسی
            </button>
            {currentChecklistRec.completedAt && (
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                آخرین تایید: ساعت <span className="font-numeric">{currentChecklistRec.completedAt}</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: 11-Question Pilot Field Interview */}
      {activeTab === 'interview' && (
        <form
          onSubmit={handleSubmitInterview}
          className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141210] space-y-4"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              پرسشنامه تخصصی نیازسنجی طلافروشان و بنکداران (۱۱ سؤال)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              پاسخ‌های شما مستقیماً در سرور مرکزی زربان ذخیره می‌شود تا نسخه بعدی دقیقاً بر اساس نیاز واقعی صنف طلا تکمیل گردد.
            </p>
          </div>

          {interviewMessage && (
            <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/35 text-xs text-emerald-800 dark:text-emerald-200">
              {interviewMessage}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {PILOT_INTERVIEW_QUESTIONS.map((item, idx) => (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-2"
              >
                <div className="font-bold text-slate-900 dark:text-white">
                  <span className="font-numeric text-emerald-700 dark:text-emerald-400 ml-1">{idx + 1}.</span>
                  {item.topic}
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.question}</p>
                <textarea
                  rows={2}
                  value={interviewAnswers[item.id] ?? ''}
                  onChange={(e) =>
                    setInterviewAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder={item.placeholder}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141210]"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="submit"
              disabled={interviewSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold zarban-btn-primary disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {interviewSubmitting ? 'در حال ارسال...' : 'ارسال پاسخ‌های مصاحبه به سازنده'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
