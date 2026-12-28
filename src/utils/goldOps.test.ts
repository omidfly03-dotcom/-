import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateStocktakeVariance,
  canAccessArbitrage,
  evaluateSubscriptionStatus,
  generateInstallmentSchedule,
} from './goldOps';

test('installment schedule conserves total principal plus monthly fees exactly', () => {
  const res = generateInstallmentSchedule({
    totalPriceToman: 250_000_000,
    downPaymentToman: 50_000_000,
    months: 6,
    monthlyFeePct: 2,
    startDate: new Date('2026-12-01T00:00:00Z'),
  });

  assert.equal(res.principalRemaining, 200_000_000);
  const expectedTotal = 200_000_000 + 200_000_000 * 0.02 * 6;
  assert.equal(res.totalWithFee, expectedTotal);
  assert.equal(res.schedule.length, 6);
  const sum = res.schedule.reduce((acc, item) => acc + item.amountToman, 0);
  assert.equal(sum, expectedTotal);
});

test('stocktake variance triggers anti-theft alert when beyond tolerance', () => {
  const ok = calculateStocktakeVariance({
    bookVaultGrams: 500,
    countedVaultGrams: 499.95,
    bookShowcaseGrams: 80,
    countedShowcaseGrams: 80,
    gram18Price: 24_500_000,
    toleranceGrams: 0.1,
  });
  assert.equal(ok.alertTriggered, false);
  assert.equal(ok.status, 'تایید‌شده بدون مغایرت');

  const shortage = calculateStocktakeVariance({
    bookVaultGrams: 500,
    countedVaultGrams: 498.5,
    bookShowcaseGrams: 80,
    countedShowcaseGrams: 79.8,
    gram18Price: 24_500_000,
    toleranceGrams: 0.1,
  });
  assert.equal(shortage.alertTriggered, true);
  assert.equal(shortage.status, 'هشدار مغایرت');
  assert.equal(shortage.totalVarianceGrams, -1.7);
  assert.ok(shortage.varianceToman < 0);
});

test('subscription lockout blocks expired and suspended sellers while keeping creator unlocked', () => {
  const now = new Date('2026-12-27T00:00:00Z').getTime();

  const creator = evaluateSubscriptionStatus(
    { role: 'creator', status: 'active', expiresAt: '2020-01-01T00:00:00Z' },
    now
  );
  assert.equal(creator.isLocked, false);

  const expired = evaluateSubscriptionStatus(
    { role: 'seller', status: 'active', expiresAt: '2026-12-20T00:00:00Z' },
    now
  );
  assert.equal(expired.isLocked, true);
  assert.equal(expired.effectiveStatus, 'expired');

  const suspended = evaluateSubscriptionStatus(
    { role: 'seller', status: 'suspended', expiresAt: '2027-02-01T00:00:00Z' },
    now
  );
  assert.equal(suspended.isLocked, true);
  assert.equal(suspended.effectiveStatus, 'suspended');

  const active = evaluateSubscriptionStatus(
    { role: 'seller', status: 'active', expiresAt: '2027-01-20T00:00:00Z' },
    now
  );
  assert.equal(active.isLocked, false);
  assert.equal(active.effectiveStatus, 'active');
  assert.ok(active.daysRemaining > 20);
});

test('arbitrage visibility is strictly limited to creator role', () => {
  assert.equal(canAccessArbitrage('creator'), true);
  assert.equal(canAccessArbitrage('seller'), false);
  assert.equal(canAccessArbitrage(null), false);
});
