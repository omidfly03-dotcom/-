import type {
  CoinKind,
  Counterparty,
  InvoiceInput,
  InvoiceResult,
  LedgerEntry,
  MarketRates,
  WeightUnit,
} from '../types/gold';

export const OZ_TO_GRAM = 31.1034768;
export const MITHQAL_SEIRAFI_GRAM = 4.6083;
export const MITHQAL_SHARI_GRAM = 3.456;
export const SOUT_GRAM = 0.001;
export const NOKHOD_GRAM = 0.192;
export const MAZANEH_TO_GRAM18_FACTOR = 4.3318; // 4.6083 * 705 / 750

export const COIN_SPECS: Record<
  CoinKind,
  { label: string; grossWeightGrams: number; purity: number; fineGoldGrams: number }
> = {
  emami: { label: 'سکه امامی (طرح جدید)', grossWeightGrams: 8.133, purity: 900, fineGoldGrams: 7.3197 },
  bahar: { label: 'سکه بهار آزادی (قدیم)', grossWeightGrams: 8.133, purity: 900, fineGoldGrams: 7.3197 },
  nim: { label: 'نیم‌سکه', grossWeightGrams: 4.0665, purity: 900, fineGoldGrams: 3.65985 },
  rob: { label: 'ربع‌سکه', grossWeightGrams: 2.03325, purity: 900, fineGoldGrams: 1.829925 },
  gerami: { label: 'سکه گرمی', grossWeightGrams: 1.01, purity: 900, fineGoldGrams: 0.909 },
};

export const UNIT_TO_GRAM: Record<WeightUnit, number> = {
  gram: 1,
  mithqal_seirafi: MITHQAL_SEIRAFI_GRAM,
  mithqal_shari: MITHQAL_SHARI_GRAM,
  troy_oz: OZ_TO_GRAM,
  sout: SOUT_GRAM,
  nokhod: NOKHOD_GRAM,
};

export const UNIT_LABELS: Record<WeightUnit, string> = {
  gram: 'گرم',
  mithqal_seirafi: 'مثقال صیرفی',
  mithqal_shari: 'مثقال شرعی',
  troy_oz: 'اونس تروا',
  sout: 'سوت',
  nokhod: 'نخود',
};

export function mazanehToGram18(mazanehToman: number): number {
  if (!Number.isFinite(mazanehToman) || mazanehToman <= 0) return 0;
  return mazanehToman / MAZANEH_TO_GRAM18_FACTOR;
}

export function gram18ToMazaneh(gram18Toman: number): number {
  if (!Number.isFinite(gram18Toman) || gram18Toman <= 0) return 0;
  return gram18Toman * MAZANEH_TO_GRAM18_FACTOR;
}

export function gram18ToGram24(gram18Toman: number): number {
  if (!Number.isFinite(gram18Toman) || gram18Toman <= 0) return 0;
  return gram18Toman * (24 / 18);
}

export function theoreticalGram24(ounceUsd: number, fxToman: number): number {
  if (!Number.isFinite(ounceUsd) || !Number.isFinite(fxToman) || ounceUsd <= 0 || fxToman <= 0) {
    return 0;
  }
  return (ounceUsd * fxToman) / OZ_TO_GRAM;
}

export function theoreticalGram18(ounceUsd: number, fxToman: number): number {
  return theoreticalGram24(ounceUsd, fxToman) * (18 / 24);
}

export function theoreticalMazaneh(ounceUsd: number, fxToman: number): number {
  return gram18ToMazaneh(theoreticalGram18(ounceUsd, fxToman));
}

export function convertWeight(value: number, fromUnit: WeightUnit, toUnit: WeightUnit): number {
  if (!Number.isFinite(value)) return 0;
  const grams = value * UNIT_TO_GRAM[fromUnit];
  return grams / UNIT_TO_GRAM[toUnit];
}

export function convertPurityWeight(weightGrams: number, fromPurity: number, toPurity: number): number {
  if (!Number.isFinite(weightGrams) || !Number.isFinite(fromPurity) || !Number.isFinite(toPurity) || toPurity <= 0) {
    return 0;
  }
  return (weightGrams * fromPurity) / toPurity;
}

export function equivalent750(weightGrams: number, purity: number): number {
  return convertPurityWeight(weightGrams, purity, 750);
}

export function calculateAlloying(
  weightGrams: number,
  currentPurity: number,
  targetPurity: number,
  fineGoldPurity = 999.9
): {
  mode: 'add_fine_gold' | 'add_alloy' | 'exact';
  addGrams: number;
  finalWeightGrams: number;
  resultingPurity: number;
  additiveLabel: string;
} {
  if (weightGrams <= 0 || currentPurity <= 0 || targetPurity <= 0 || targetPurity >= fineGoldPurity) {
    return {
      mode: 'exact',
      addGrams: 0,
      finalWeightGrams: Math.max(0, weightGrams),
      resultingPurity: currentPurity,
      additiveLabel: 'مقادیر نامعتبر یا برابر',
    };
  }
  const diff = Math.abs(targetPurity - currentPurity);
  if (diff < 0.01) {
    return {
      mode: 'exact',
      addGrams: 0,
      finalWeightGrams: weightGrams,
      resultingPurity: targetPurity,
      additiveLabel: 'نیازی به افزودن بار نیست',
    };
  }
  if (targetPurity > currentPurity) {
    const addGrams = (weightGrams * (targetPurity - currentPurity)) / (fineGoldPurity - targetPurity);
    const finalWeight = weightGrams + addGrams;
    const checkPurity = (weightGrams * currentPurity + addGrams * fineGoldPurity) / finalWeight;
    return {
      mode: 'add_fine_gold',
      addGrams,
      finalWeightGrams: finalWeight,
      resultingPurity: checkPurity,
      additiveLabel: 'طلای شمش ۲۴ عیار (۹۹۹.۹)',
    };
  }
  const addGrams = (weightGrams * (currentPurity - targetPurity)) / targetPurity;
  const finalWeight = weightGrams + addGrams;
  const checkPurity = (weightGrams * currentPurity) / finalWeight;
  return {
    mode: 'add_alloy',
    addGrams,
    finalWeightGrams: finalWeight,
    resultingPurity: checkPurity,
    additiveLabel: 'بار / آلیاژ مس و نقره (عیار صفر)',
  };
}

export function calculateCoinIntrinsic(kind: CoinKind, ounceUsd: number, fxToman: number): number {
  const spec = COIN_SPECS[kind];
  return spec.fineGoldGrams * theoreticalGram24(ounceUsd, fxToman);
}

export function calculateCoinBubble(
  kind: CoinKind,
  rates: MarketRates,
  fxSource: 'usd' | 'usdt' = 'usd'
): {
  marketPrice: number;
  intrinsicValue: number;
  bubbleToman: number;
  bubblePct: number;
  fineGoldGrams: number;
} {
  const fx = fxSource === 'usdt' ? rates.usdtToman : rates.usdToman;
  const marketPrice = rates.coins[kind];
  const intrinsicValue = calculateCoinIntrinsic(kind, rates.ounceUsd, fx);
  const bubbleToman = marketPrice - intrinsicValue;
  const bubblePct = intrinsicValue > 0 ? (bubbleToman / intrinsicValue) * 100 : 0;
  return {
    marketPrice,
    intrinsicValue,
    bubbleToman,
    bubblePct,
    fineGoldGrams: COIN_SPECS[kind].fineGoldGrams,
  };
}

export function calculateInvoice(input: InvoiceInput): InvoiceResult {
  const weight = Math.max(0, Number(input.weightGrams) || 0);
  const purity = Math.max(1, Number(input.purity) || 750);
  const gram18Price = Math.max(0, Number(input.gram18Price) || 0);
  const misc = Math.max(0, Number(input.stoneOrMiscToman) || 0);

  if (input.kind === 'coin') {
    const qty = Math.max(0, Number(input.coinQuantity) || 0);
    const unitPrice = Math.max(0, Number(input.coinUnitPrice) || 0);
    const total = qty * unitPrice + misc;
    return {
      rawGoldToman: qty * unitPrice,
      makingFeeToman: 0,
      profitToman: 0,
      vatToman: 0,
      miscToman: misc,
      totalToman: total,
      gram18Equivalent: gram18Price > 0 ? (qty * unitPrice) / gram18Price : 0,
      effectivePerGramToman: qty > 0 ? total / qty : 0,
    };
  }

  const gram18Eq = equivalent750(weight, purity);
  const rawGoldToman = gram18Eq * gram18Price;

  if (input.kind === 'abshodeh') {
    const profitToman = rawGoldToman * (Math.max(0, input.profitPct) / 100);
    const totalToman = rawGoldToman + profitToman + misc;
    return {
      rawGoldToman,
      makingFeeToman: 0,
      profitToman,
      vatToman: 0,
      miscToman: misc,
      totalToman,
      gram18Equivalent: gram18Eq,
      effectivePerGramToman: gram18Eq > 0 ? totalToman / gram18Eq : 0,
    };
  }

  if (input.kind === 'used_gold') {
    const profitToman = rawGoldToman * (Math.max(0, input.profitPct) / 100);
    const vatToman = input.applyVatOnUsedProfit ? profitToman * (Math.max(0, input.vatPct) / 100) : 0;
    const totalToman = rawGoldToman + profitToman + vatToman + misc;
    return {
      rawGoldToman,
      makingFeeToman: 0,
      profitToman,
      vatToman,
      miscToman: misc,
      totalToman,
      gram18Equivalent: gram18Eq,
      effectivePerGramToman: gram18Eq > 0 ? totalToman / gram18Eq : 0,
    };
  }

  // new_jewelry — فرمول رسمی اتحادیه طلا و جواهر ایران
  const makingFeeToman =
    input.feeMode === 'percent'
      ? rawGoldToman * (Math.max(0, input.makingFeeValue) / 100)
      : weight * Math.max(0, input.makingFeeValue);
  const profitToman = (rawGoldToman + makingFeeToman) * (Math.max(0, input.profitPct) / 100);
  const vatToman = (makingFeeToman + profitToman) * (Math.max(0, input.vatPct) / 100);
  const totalToman = rawGoldToman + makingFeeToman + profitToman + vatToman + misc;

  return {
    rawGoldToman,
    makingFeeToman,
    profitToman,
    vatToman,
    miscToman: misc,
    totalToman,
    gram18Equivalent: gram18Eq,
    effectivePerGramToman: weight > 0 ? totalToman / weight : 0,
  };
}

export function calculateTradeIn(params: {
  oldWeightGrams: number;
  oldPurity: number;
  oldBuyDiscountPct: number;
  newInput: InvoiceInput;
}): {
  oldValueToman: number;
  newValueToman: number;
  payableByCustomerToman: number; // مثبت = مشتری پرداخت کند | منفی = طلافروش بپردازد
} {
  const oldEq = equivalent750(Math.max(0, params.oldWeightGrams), Math.max(1, params.oldPurity));
  const rawOld = oldEq * Math.max(0, params.newInput.gram18Price);
  const oldValueToman = rawOld * (1 - Math.max(0, params.oldBuyDiscountPct) / 100);
  const newRes = calculateInvoice(params.newInput);
  return {
    oldValueToman,
    newValueToman: newRes.totalToman,
    payableByCustomerToman: newRes.totalToman - oldValueToman,
  };
}

export function calculateDualBalances(
  counterparties: Counterparty[],
  entries: LedgerEntry[]
): Record<string, { weightGram18: number; weightMithqal17: number; cashToman: number; entryCount: number }> {
  const map: Record<string, { weightGram18: number; weightMithqal17: number; cashToman: number; entryCount: number }> =
    {};
  for (const cp of counterparties) {
    map[cp.id] = { weightGram18: 0, weightMithqal17: 0, cashToman: 0, entryCount: 0 };
  }
  for (const entry of entries) {
    if (!map[entry.counterpartyId]) {
      map[entry.counterpartyId] = { weightGram18: 0, weightMithqal17: 0, cashToman: 0, entryCount: 0 };
    }
    map[entry.counterpartyId].weightGram18 += entry.weightDeltaGram18;
    map[entry.counterpartyId].cashToman += entry.cashDeltaToman;
    map[entry.counterpartyId].entryCount += 1;
  }
  for (const id of Object.keys(map)) {
    map[id].weightMithqal17 = map[id].weightGram18 / MAZANEH_TO_GRAM18_FACTOR;
  }
  return map;
}

export function formatToman(value: number): string {
  if (!Number.isFinite(value)) return '۰';
  return Math.round(value).toLocaleString('fa-IR');
}

export function formatTomanCompact(value: number): string {
  if (!Number.isFinite(value)) return '۰';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toLocaleString('fa-IR', { maximumFractionDigits: 2 })} میلیارد`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toLocaleString('fa-IR', { maximumFractionDigits: 2 })} میلیون`;
  }
  return `${sign}${Math.round(abs).toLocaleString('fa-IR')}`;
}

export function formatNumberFa(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '۰';
  return value.toLocaleString('fa-IR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatPercentFa(value: number, decimals = 2, showSign = true): string {
  if (!Number.isFinite(value)) return '۰٪';
  const prefix = showSign && value > 0 ? '+' : '';
  return `${prefix}${value.toLocaleString('fa-IR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}٪`;
}

export function formatNumericLtr(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
