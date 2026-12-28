import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAlloying,
  calculateCoinBubble,
  calculateDualBalances,
  calculateInvoice,
  calculateTradeIn,
  convertPurityWeight,
  convertWeight,
  gram18ToMazaneh,
  MAZANEH_TO_GRAM18_FACTOR,
  mazanehToGram18,
  theoreticalGram18,
} from './goldMath';

test('mazaneh and gram18 conversion round-trips cleanly', () => {
  const mazaneh = 26_000_000;
  const g18 = mazanehToGram18(mazaneh);
  assert.ok(Math.abs(g18 - mazaneh / MAZANEH_TO_GRAM18_FACTOR) < 0.01);
  assert.ok(Math.abs(gram18ToMazaneh(g18) - mazaneh) < 1);
});

test('theoretical gram18 uses troy ounce and 18/24 ratio', () => {
  const t18 = theoreticalGram18(2650, 82_000);
  const expected = ((2650 * 82_000) / 31.1034768) * 0.75;
  assert.ok(Math.abs(t18 - expected) < 0.01);
});

test('weight and purity conversions preserve gold content', () => {
  const oneMithqalInGrams = convertWeight(1, 'mithqal_seirafi', 'gram');
  assert.ok(Math.abs(oneMithqalInGrams - 4.6083) < 0.0001);

  const eq750 = convertPurityWeight(4.6083, 705, 750);
  assert.ok(Math.abs(eq750 - 4.3318) < 0.001);
});

test('alloying raises 705 gold up to exact 750 target purity', () => {
  const res = calculateAlloying(150, 705, 750);
  assert.equal(res.mode, 'add_fine_gold');
  assert.ok(res.addGrams > 0);
  assert.ok(Math.abs(res.resultingPurity - 750) < 0.01);
  const pureGoldIn = 150 * 705 + res.addGrams * 999.9;
  assert.ok(Math.abs(pureGoldIn / res.finalWeightGrams - 750) < 0.01);
});

test('alloying lowers 916 gold down to exact 750 target purity', () => {
  const res = calculateAlloying(100, 916, 750);
  assert.equal(res.mode, 'add_alloy');
  assert.ok(Math.abs(res.resultingPurity - 750) < 0.01);
  assert.ok(Math.abs(res.finalWeightGrams - 122.133) < 0.05);
});

test('union-compliant invoice applies 10% VAT only on making fee plus profit', () => {
  const res = calculateInvoice({
    kind: 'new_jewelry',
    weightGrams: 10,
    purity: 750,
    gram18Price: 6_000_000,
    feeMode: 'percent',
    makingFeeValue: 15,
    profitPct: 7,
    vatPct: 10,
  });
  const expectedRaw = 60_000_000;
  const expectedFee = 9_000_000;
  const expectedProfit = (60_000_000 + 9_000_000) * 0.07; // 4,830,000
  const expectedVat = (expectedFee + expectedProfit) * 0.1; // 1,383,000
  assert.equal(res.rawGoldToman, expectedRaw);
  assert.equal(res.makingFeeToman, expectedFee);
  assert.equal(Math.round(res.profitToman), Math.round(expectedProfit));
  assert.equal(Math.round(res.vatToman), Math.round(expectedVat));
  assert.equal(
    Math.round(res.totalToman),
    Math.round(expectedRaw + expectedFee + expectedProfit + expectedVat)
  );
});

test('coin bubble calculates positive bubble accurately', () => {
  const bubble = calculateCoinBubble('emami', {
    mazanehToman: 26_000_000,
    ounceUsd: 2650,
    usdToman: 82_000,
    usdtToman: 82_500,
    silverGramToman: 98_000,
    coins: {
      emami: 62_000_000,
      bahar: 58_000_000,
      nim: 34_000_000,
      rob: 19_000_000,
      gerami: 9_800_000,
    },
    updatedAt: '2026-01-01',
  });
  assert.ok(bubble.intrinsicValue > 40_000_000);
  assert.ok(bubble.bubbleToman > 0);
  assert.ok(bubble.bubblePct > 10);
});

test('trade-in calculates customer payable difference', () => {
  const trade = calculateTradeIn({
    oldWeightGrams: 5,
    oldPurity: 750,
    oldBuyDiscountPct: 1,
    newInput: {
      kind: 'new_jewelry',
      weightGrams: 5,
      purity: 750,
      gram18Price: 6_000_000,
      feeMode: 'percent',
      makingFeeValue: 10,
      profitPct: 7,
      vatPct: 10,
    },
  });
  assert.equal(trade.oldValueToman, 29_700_000);
  assert.ok(trade.payableByCustomerToman > 0);
});

test('dual balances aggregate grams and cash per counterparty independently', () => {
  const balances = calculateDualBalances(
    [{ id: 'cp1', name: 'رضایی', role: 'بنکدار', phone: '', city: 'تهران' }],
    [
      {
        id: 'e1',
        date: '2026-01-01',
        counterpartyId: 'cp1',
        entryType: 'فروش آبشده',
        weightDeltaGram18: 43.318,
        cashDeltaToman: -50_000_000,
        description: '',
      },
      {
        id: 'e2',
        date: '2026-01-02',
        counterpartyId: 'cp1',
        entryType: 'دریافت طلا',
        weightDeltaGram18: -13.318,
        cashDeltaToman: 20_000_000,
        description: '',
      },
    ]
  );
  assert.ok(Math.abs(balances.cp1.weightGram18 - 30) < 0.001);
  assert.equal(balances.cp1.cashToman, -30_000_000);
  assert.equal(balances.cp1.entryCount, 2);
});
