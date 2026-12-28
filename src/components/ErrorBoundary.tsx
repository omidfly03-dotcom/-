import React from 'react';
import { AlertTriangle, Bug, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  sectionLabel?: string;
  onReportCrash?: (message: string) => void;
  onGoHome?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'خطای پیش‌بینی‌نشده در نمایش صفحه',
    };
  }

  componentDidCatch(error: Error) {
    // Error details remain available to the user via the explicit crash report button
    if (error?.message) {
      this.setState({ errorMessage: error.message });
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onGoHome?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="p-6 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-slate-900 dark:text-slate-100 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold">
              در نمایش بخش «{this.props.sectionLabel || 'فعلی'}» خطایی رخ داد
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              اطلاعات حساب و فاکتورهای شما محفوظ است. می‌توانید این خطا را با یک کلیک برای بررسی سریع تیم سازنده ارسال کنید یا به پیشخوان بازگردید.
            </p>
            {this.state.errorMessage && (
              <div
                dir="ltr"
                className="mt-2 p-2.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-900/70 text-[11px] font-mono text-rose-800 dark:text-rose-300 break-words"
              >
                {this.state.errorMessage}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => this.props.onReportCrash?.(this.state.errorMessage)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-700 hover:bg-rose-800 text-white"
          >
            <Bug className="w-4 h-4" />
            ارسال گزارش این خطا
          </button>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-4 h-4" />
            بازگشت به پیشخوان
          </button>
        </div>
      </div>
    );
  }
}
