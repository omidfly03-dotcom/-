import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAgingSummary,
  buildProfitLossReport,
  calculateExactInvoice,
  summarizeChequesAndDebts,
  validateSayadId,
  verifyDoubleEntryTrialBalance,
} from './accountingPrecision.ts';

test('calculateExactInvoice preserves zero checksum drift on new jewelry', () => {
  const res = calculateExactInvoice({
    kind: 'new_jewelry',
    weightGrams: 12.453,
    purity: 750,
    gram18Price: 24_546_400,
    feeMode: 'percent',
    makingFeeValue: 13.5,
    profitPct: 7,
    vatPct: 10,
    stoneOrMiscToman: 1_250_000,
  });

  assert.equal(res.checksumDiffToman, 0n);
  assert.equal(res.totalToman, res.rawGoldToman + res.makingFeeToman + res.profitToman + res.vatToman + res.miscToman);
  assert.ok(res.rawGoldToman > 300_000_000n);
});

test('calculateExactInvoice computes 705 purity equivalent accurately with zero drift', () => {
  const res = calculateExactInvoice({
    kind: 'abshodeh',
    weightGrams: 100,
    purity: 705,
    gram18Price: 20_000_000,
    feeMode: 'percent',
    makingFeeValue: 0,
    profitPct: 0.5,
    vatPct: 0,
  });

  assert.equal(res.gram18EqMg, 94_000n);
  assert.equal(res.rawGoldToman, 1_880_000_000n);
  assert.equal(res.profitToman, 9_400_000n);
  assert.equal(res.totalToman, 1_889_400_000n);
  assert.equal(res.checksumDiffToman, 0n);
});

test('verifyDoubleEntryTrialBalance confirms exact balance in Toman and milligrams', () => {
  const result = verifyDoubleEntryTrialBalance([
    { weightDeltaGram18: 86.64, cashDeltaToman: 0 },
    { weightDeltaGram18: -32.4, cashDeltaToman: -58_000_000 },
    { weightDeltaGram18: 12.125, cashDeltaToman: 297_000_000 },
  ]);

  assert.equal(result.isBalanced, true);
  assert.equal(result.driftToman, 0);
  assert.equal(result.driftMg, 0);
});

test('validateSayadId normalizes Persian digits and rejects invalid lengths or repeated digits', () => {
  const valid = validateSayadId('۱۲۳۴-۵۶۷۸-۹۰۱۲-۳۴۵۶');
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedId, '1234567890123456');

  const short = validateSayadId('12345678');
  assert.equal(short.valid, false);

  const repeated = validateSayadId('1111111111111111');
  assert.equal(repeated.valid, false);
});

test('buildAgingSummary classifies overdue buckets cleanly', () => {
  const now = new Date('2026-12-27T00:00:00Z').getTime();
  const aging = buildAgingSummary(
    [
      { dueDateIso: '2027-01-10T00:00:00Z', amountToman: 50_000_000, settled: false }, // current
      { dueDateIso: '2026-12-10T00:00:00Z', amountToman: 30_000_000, settled: false }, // 17 days
      { dueDateIso: '2026-11-10T00:00:00Z', amountToman: 20_000_000, settled: false }, // 47 days
      { dueDateIso: '2026-09-01T00:00:00Z', amountToman: 40_000_000, settled: false }, // 117 days
      { dueDateIso: '2026-09-01T00:00:00Z', amountToman: 99_000_000, settled: true }, // ignored
    ],
    now
  );

  assert.equal(aging.currentToman, 50_000_000);
  assert.equal(aging.bucket1to30Toman, 30_000_000);
  assert.equal(aging.bucket31to60Toman, 20_000_000);
  assert.equal(aging.bucket60PlusToman, 40_000_000);
  assert.equal(aging.totalToman, 140_000_000);
  assert.equal(aging.overdueCount, 3);
});

test('summarizeChequesAndDebts detects bounced and upcoming 7-day due cheques', () => {
  const now = new Date('2026-12-27T00:00:00Z').getTime();
  const s = summarizeChequesAndDebts(
    [
      {
        id: 'c1',
        sayadId: '1234567890123456',
        direction: 'receivable',
        partyName: 'مشتری الف',
        nationalId: '0012345678',
        bankName: 'ملت',
        amountToman: 120_000_000,
        issueDate: '۱۴۰۵/۰۹/۱۰',
        dueDate: '۱۴۰۵/۱۰/۰۸',
        dueDateIso: '2026-12-29T00:00:00Z',
        status: 'در جریان',
      },
      {
        id: 'c2',
        sayadId: '9876543210987654',
        direction: 'payable',
        partyName: 'بنکداری رضایی',
        nationalId: '0011223344',
        bankName: 'ملی',
        amountToman: 80_000_000,
        issueDate: '۱۴۰۵/۰۹/۰۱',
        dueDate: '۱۴۰۵/۱۰/۰۴',
        dueDateIso: '2026-12-25T00:00:00Z',
        status: 'برگشتی',
      },
    ],
    [],
    now
  );

  assert.equal(s.receivableChequesPending, 120_000_000);
  assert.equal(s.payableChequesPending, 80_000_000);
  assert.equal(s.dueWithin7DaysCount, 2);
  assert.equal(s.bouncedCount, 1);
});

test('buildProfitLossReport computes net profit after operating expenses accurately', () => {
  const report = buildProfitLossReport({
    period: 'daily',
    baseSeries: {
      daily: [{ label: 'امروز', revenueToman: 500_000_000, costToman: 440_000_000, netProfitToman: 60_000_000, goldGrams18: 20 }],
      weekly: [{ label: 'هفته', revenueToman: 2_000_000_000, costToman: 1_800_000_000, netProfitToman: 200_000_000, goldGrams18: 80 }],
      monthly: [{ label: 'ماه', revenueToman: 8_000_000_000, costToman: 7_200_000_000, netProfitToman: 800_000_000, goldGrams18: 320 }],
    },
    liveInvoices: [],
    expenses: [{ id: 'e1', date: '۱۴۰۵/۱۰/۰۵', category: 'اجاره', title: 'اجاره', amountToman: 30_000_000 }],
  });

  // 30,000,000 monthly / 30 = 1,000,000 daily expense
  assert.equal(report.operatingExpensesToman, 1_000_000);
  assert.equal(report.grossProfitToman, 60_000_000);
  assert.equal(report.netProfitToman, 59_000_000);
});
