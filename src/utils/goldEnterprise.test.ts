import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildBarcodeBars,
  buildQrMatrix,
  computeOrderEconomics,
  createAuditEntry,
  deriveCoherentRatesFromAnchor,
  evaluateInvoiceCompliance,
  generatePieceSerial,
  isValidIranNationalId,
  parseInventoryCsv,
  verifyAuditChain,
} from './goldEnterprise.ts';
import type { SavedInvoice } from '../types/gold.ts';

test('deriveCoherentRatesFromAnchor keeps Iran gold premium coherent on live XAU/USDT ticks', () => {
  const anchor = {
    mazanehToman: 100_000_000,
    usdToman: 200_000,
    usdtToman: 200_000,
    ounceUsd: 3_000,
    silverGramToman: 300_000,
    emami: 250_000_000,
    bahar: 245_000_000,
    nim: 130_000_000,
    rob: 70_000_000,
    gerami: 35_000_000,
  };
  // +2% gold ounce and +1% USDT => combined ~1.0302
  const next = deriveCoherentRatesFromAnchor(anchor, 3_060, 202_000);
  assert.equal(next.ounceUsd, 3_060);
  assert.equal(next.usdtToman, 202_000);
  assert.equal(next.usdToman, 202_000);
  assert.ok(next.mazanehToman > 103_000_000 && next.mazanehToman < 103_100_000);
  assert.ok(next.emami > 257_000_000);
});

test('computeOrderEconomics computes burn loss, wastage tolerance, and margin accurately', () => {
  const econ = computeOrderEconomics(
    {
      purity: 750,
      inputWeightGrams: 10,
      outputWeightGrams: 9.75,
      allowedWastagePct: 3,
      laborWageToman: 5_000_000,
      stoneAndPartsToman: 2_000_000,
      quotedPriceToman: 270_000_000,
    },
    25_000_000
  );
  assert.equal(econ.burnLossGrams, 0.25);
  assert.equal(econ.actualWastagePct, 2.5);
  assert.equal(econ.withinAllowance, true);
  assert.equal(econ.goldInputCostToman, 250_000_000);
  assert.equal(econ.totalCostToman, 257_000_000);
  assert.equal(econ.netMarginToman, 13_000_000);
});

test('serial generator, barcode bars, and QR matrix are deterministic', () => {
  const serial = generatePieceSerial(750, 41, 1405);
  assert.equal(serial, 'ZRB-750-1405-0041');
  const barsA = buildBarcodeBars(serial);
  const barsB = buildBarcodeBars(serial);
  assert.deepEqual(barsA, barsB);
  const qr = buildQrMatrix(serial, 11);
  assert.equal(qr.length, 11);
  assert.equal(qr[0][0], true);
  assert.equal(qr[1][1], false);
});

test('audit hash chain detects intact history and flags tampering', () => {
  const e1 = createAuditEntry({
    prevHash: 'GENESIS-1405',
    actorName: 'حسین رضایی',
    actorRole: 'seller',
    module: 'فاکتور و حسابداری',
    actionSummary: 'ثبت فاکتور اول',
    timestamp: '۱۴۰۵/۱۰/۰۷ - ۱۰:۰۰',
  });
  const e2 = createAuditEntry({
    prevHash: e1.entryHash,
    actorName: 'حسین رضایی',
    actorRole: 'seller',
    module: 'انبارگردانی',
    actionSummary: 'ثبت شمارش روزانه',
    timestamp: '۱۴۰۵/۱۰/۰۷ - ۱۰:۰۵',
  });
  // Stored newest-first
  assert.equal(verifyAuditChain([e2, e1]).isValid, true);

  const tampered = { ...e1, actionSummary: 'تغییر غیرمجاز مبلغ' };
  assert.equal(verifyAuditChain([e2, tampered]).isValid, false);
});

test('evaluateInvoiceCompliance enforces 10M Toman AML/KYC rule and Moadian readiness', () => {
  const inv: SavedInvoice = {
    id: 'i1',
    invoiceNumber: 'ZR-1405-9001',
    date: '۱۴۰۵/۱۰/۰۷',
    customerName: 'تست',
    customerPhone: '09121234567',
    customerNationalId: '0012345678',
    itemTitle: 'دستبند',
    input: {
      kind: 'new_jewelry',
      weightGrams: 5,
      purity: 750,
      gram18Price: 24_000_000,
      feeMode: 'percent',
      makingFeeValue: 10,
      profitPct: 7,
      vatPct: 10,
    },
    result: {
      rawGoldToman: 120_000_000,
      makingFeeToman: 12_000_000,
      profitToman: 9_240_000,
      vatToman: 2_124_000,
      miscToman: 0,
      totalToman: 143_364_000,
      gram18Equivalent: 5,
      effectivePerGramToman: 28_672_800,
    },
    moadianReady: true,
  };
  const ok = evaluateInvoiceCompliance(inv);
  assert.equal(ok.requiresAmlKyc, true);
  assert.equal(ok.moadianStatus, 'آماده ارسال');
  assert.equal(ok.expectedVatToman, 2_124_000);

  const missingId = evaluateInvoiceCompliance({ ...inv, customerNationalId: '123' });
  assert.equal(missingId.moadianStatus, 'نیاز به کد ملی معتبر');
});

test('isValidIranNationalId validates known checksum and rejects repeated digits', () => {
  assert.equal(isValidIranNationalId('0012345678'), false);
  assert.equal(isValidIranNationalId('1111111111'), false);
  assert.equal(isValidIranNationalId('0499370899'), true);
});

test('parseInventoryCsv handles headers, Persian digits, and malformed rows', () => {
  const csv = `عنوان,دسته,وزن,عیار,تعداد,محل\nالنگو تراش,طلای نو,۱۲.۵,۷۵۰,۲,ویترین الف\nردیف خراب,طلای نو,۰,۷۵۰,۱,گنجینه\nسکه امامی,سکه,8.133,900,3,گاوصندوق`;
  const result = parseInventoryCsv(csv);
  assert.equal(result.items.length, 2);
  assert.equal(result.skippedRows, 1);
  assert.equal(result.items[0].weightGrams, 12.5);
  assert.equal(result.items[1].category, 'سکه');
});
