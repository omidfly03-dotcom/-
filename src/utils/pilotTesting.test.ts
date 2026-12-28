import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBugExportCsv,
  computePilotChecklistStats,
  DAILY_STORE_CHECKLIST_ITEMS,
  PILOT_INTERVIEW_QUESTIONS,
  PILOT_TEST_CASES,
  validateBugDraft,
} from './pilotTesting.ts';

describe('pilotTesting pure helpers', () => {
  it('validates bug report drafts cleanly', () => {
    assert.ok(
      validateBugDraft({
        type: 'bug',
        severity: 'high',
        category: 'accounting',
        title: 'بد',
        description: 'این یک توضیح کافی برای گزارش خطا است.',
      }) !== null
    );
    assert.ok(
      validateBugDraft({
        type: 'bug',
        severity: 'high',
        category: 'accounting',
        title: 'خطای محاسبه مالیات',
        description: 'کوتاه',
      }) !== null
    );
    assert.equal(
      validateBugDraft({
        type: 'bug',
        severity: 'critical',
        category: 'accounting',
        title: 'اختلاف در جمع نهایی فاکتور تعویضی',
        description: 'هنگام وارد کردن وزن طلای کهنه با سه رقم اعشار جمع نهایی اشتباه گرد می‌شود.',
      }),
      null
    );
  });

  it('computes guided QA checklist progress and pass rate accurately', () => {
    const stats = computePilotChecklistStats(
      {
        qa_live_ticker: 'pass',
        qa_invoice_tradein: 'pass',
        qa_cheque_sayad: 'fail',
        qa_stocktake: 'skip',
      },
      12
    );
    assert.equal(stats.completed, 4);
    assert.equal(stats.remaining, 8);
    assert.equal(stats.passed, 2);
    assert.equal(stats.failed, 1);
    assert.equal(stats.skipped, 1);
    assert.equal(stats.passRatePct, 67);
    assert.equal(stats.progressPct, 33);
  });

  it('neutralizes CSV formula injection and adds UTF-8 BOM for Persian Excel', () => {
    const csv = buildBugExportCsv([
      {
        ticketCode: 'BUG-1001',
        createdAt: '۱۴۰۵/۱۰/۰۷',
        type: 'bug',
        severity: 'high',
        status: 'new',
        category: 'accounting',
        reporterId: 'ZAR-1001',
        shopName: 'گالری زرین',
        activeSection: 'accounting',
        title: '=SUM(A1:A2)',
        description: 'توضیح, با "کاما"',
        devNote: '+cmd',
      },
    ]);
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes("'=SUM(A1:A2)"));
    assert.ok(csv.includes("'+cmd"));
    assert.ok(csv.includes('"توضیح, با ""کاما"""'));
  });

  it('includes complete pilot test cases, 11 interview questions, and open/close tasks', () => {
    assert.ok(PILOT_TEST_CASES.length >= 10);
    assert.equal(PILOT_INTERVIEW_QUESTIONS.length, 11);
    assert.ok(DAILY_STORE_CHECKLIST_ITEMS.some((i) => i.phase === 'open'));
    assert.ok(DAILY_STORE_CHECKLIST_ITEMS.some((i) => i.phase === 'close'));
  });
});
