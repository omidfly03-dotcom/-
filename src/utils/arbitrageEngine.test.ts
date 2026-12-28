import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLowImpactPlan, scanArbitrageOpportunities } from './arbitrageEngine';
import type { EtfQuote, MarketRates, VenueQuote } from '../types/gold';

const sampleRates: MarketRates = {
  mazanehToman: 26_000_000,
  ounceUsd: 2650,
  usdToman: 82_000,
  usdtToman: 82_800,
  silverGramToman: 98_000,
  coins: {
    emami: 61_500_000,
    bahar: 57_800_000,
    nim: 33_500_000,
    rob: 18_700_000,
    gerami: 9_600_000,
  },
  updatedAt: '2026-01-01',
};

const sampleVenues: VenueQuote[] = [
  {
    id: 'cheap_platform',
    name: 'پلتفرم نمونه ارزان',
    category: 'platform',
    buyPremiumPct: -0.45,
    sellDiscountPct: -0.8,
    buyFeePct: 0.15,
    sellFeePct: 0.15,
    transferFeeToman: 100_000,
    availableDepthGrams: 150,
    settlementHours: 2,
    note: '',
  },
  {
    id: 'tehran_spot',
    name: 'مظنه تهران',
    category: 'traditional',
    buyPremiumPct: 0.1,
    sellDiscountPct: 0.35,
    buyFeePct: 0.05,
    sellFeePct: 0.05,
    transferFeeToman: 0,
    availableDepthGrams: 500,
    settlementHours: 1,
    note: '',
  },
];

const sampleEtfs: EtfQuote[] = [
  {
    ticker: 'عیار',
    name: 'صندوق عیار',
    marketPriceToman: 16_000,
    navToman: 16_250,
    goldEquivPerUnitMg: 2.65,
    volumeMillions: 850,
  },
];

test('scanner identifies profitable cross-venue arbitrage and sorts by net profit pct', () => {
  const opps = scanArbitrageOpportunities(sampleRates, sampleVenues, sampleEtfs, 100);
  assert.ok(opps.length >= 2);
  const cross = opps.find((o) => o.id === 'pair_cheap_platform_to_tehran_spot');
  assert.ok(cross);
  assert.equal(cross.isProfitable, true);
  assert.ok(cross.netProfitPct > 0);
  assert.ok(opps[0].netProfitPct >= opps[opps.length - 1].netProfitPct);
});

test('low-impact plan conserves total target grams and reduces slippage vs lump sum', () => {
  const opps = scanArbitrageOpportunities(sampleRates, sampleVenues, sampleEtfs, 100);
  const target = opps.find((o) => o.id === 'pair_cheap_platform_to_tehran_spot')!;
  const plan = buildLowImpactPlan(target, 200, 10, 15);

  assert.ok(plan.slices.length > 1);
  const sumGrams = plan.slices.reduce((sum, s) => sum + s.grams, 0);
  assert.ok(Math.abs(sumGrams - 200) < 0.05, `Expected sum 200, got ${sumGrams}`);
  assert.ok(plan.slippageSavedPct > 0);
  for (const slice of plan.slices) {
    assert.ok(slice.venueImpactPct <= 13); // allowing slight sinusoidal smoothing margin
  }
});
