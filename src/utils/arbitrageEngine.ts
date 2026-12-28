import type {
  ArbitrageOpportunity,
  ArbitrageSlice,
  EtfQuote,
  LowImpactPlan,
  MarketRates,
  VenueQuote,
} from '../types/gold';
import { calculateCoinBubble, COIN_SPECS, mazanehToGram18, theoreticalGram18 } from './goldMath';

const DEFAULT_REF_GRAMS = 50;

export function estimateSlippagePct(orderGrams: number, venueDepthGrams: number): number {
  if (orderGrams <= 0 || venueDepthGrams <= 0) return 0;
  const participation = orderGrams / venueDepthGrams;
  // Square-root market impact model scaled to Iranian gold bid-ask depth
  return Math.min(2.5, 0.18 * Math.sqrt(participation) + 0.08 * participation);
}

export function scanArbitrageOpportunities(
  rates: MarketRates,
  venues: VenueQuote[],
  etfs: EtfQuote[],
  referenceGrams = DEFAULT_REF_GRAMS
): ArbitrageOpportunity[] {
  const refGram18 = mazanehToGram18(rates.mazanehToman);
  const opportunities: ArbitrageOpportunity[] = [];
  const safeRefGrams = Math.max(1, referenceGrams);

  // 1) Cross-venue spot / platform / provincial arbitrage
  for (const buyV of venues) {
    for (const sellV of venues) {
      if (buyV.id === sellV.id) continue;

      // Focus on meaningful market pairings (avoid redundant provincial self-noise unless spread is real)
      const isProvincialPair = buyV.category === 'provincial' || sellV.category === 'provincial';
      const isPlatformPair = buyV.category === 'platform' || sellV.category === 'platform';
      const family = isProvincialPair
        ? 'provincial'
        : buyV.category === 'etf' || sellV.category === 'etf'
          ? 'etf_vs_spot'
          : 'platform_vs_mazaneh';

      const familyLabel =
        family === 'provincial'
          ? 'اختلاف مظنه بین‌استانی'
          : family === 'etf_vs_spot'
            ? 'صندوق طلا در برابر فیزیکی'
            : 'پلتفرم آنلاین در برابر بازار سنتی';

      const buyPrice = refGram18 * (1 + buyV.buyPremiumPct / 100);
      const sellPrice = refGram18 * (1 + sellV.sellDiscountPct / 100);

      if (buyPrice <= 0) continue;

      const grossSpreadTomanPerGram = sellPrice - buyPrice;
      const grossSpreadPct = (grossSpreadTomanPerGram / buyPrice) * 100;

      const fixedCostPerGram = (buyV.transferFeeToman + sellV.transferFeeToman) / safeRefGrams;
      const fixedCostPct = (fixedCostPerGram / buyPrice) * 100;
      const totalCostPct = buyV.buyFeePct + sellV.sellFeePct + fixedCostPct;
      const netProfitPct = grossSpreadPct - totalCostPct;
      const netProfitTomanPerGram = (netProfitPct / 100) * buyPrice;

      // Only include pairs that are either profitable or close enough to monitor (spread > -0.6%)
      if (grossSpreadPct < 0.05 && netProfitPct < -0.5) continue;
      if (!isPlatformPair && !isProvincialPair && buyV.category !== 'etf' && sellV.category !== 'etf') continue;

      const maxSafeDepthGrams = Math.min(buyV.availableDepthGrams, sellV.availableDepthGrams);
      const settlementHours = Math.max(buyV.settlementHours, sellV.settlementHours);
      const riskLevel: 'کم' | 'متوسط' | 'بالا' =
        settlementHours <= 4 ? 'کم' : settlementHours <= 24 ? 'متوسط' : 'بالا';

      opportunities.push({
        id: `pair_${buyV.id}_to_${sellV.id}`,
        family,
        familyLabel,
        title: `خرید از ${buyV.name} → فروش در ${sellV.name}`,
        buyVenueId: buyV.id,
        buyVenueName: buyV.name,
        sellVenueId: sellV.id,
        sellVenueName: sellV.name,
        buyPricePerGram18: buyPrice,
        sellPricePerGram18: sellPrice,
        grossSpreadPct,
        grossSpreadTomanPerGram,
        totalCostPct,
        netProfitPct,
        netProfitTomanPerGram,
        breakevenSpreadPct: totalCostPct,
        maxSafeDepthGrams,
        estimatedRefGrams: safeRefGrams,
        settlementHours,
        isProfitable: netProfitPct > 0.02,
        riskLevel,
        rationale:
          netProfitPct > 0.02
            ? 'اختلاف نرخ خرید و فروش پس از کسر کامل کارمزدها و هزینه تسویه مثبت است.'
            : 'اختلاف اسمی موجود است، اما پس از کسر کارمزد دو سر و هزینه تسویه به نقطه سربه‌سر نمی‌رسد.',
      });
    }
  }

  // 2) Direct ETF NAV discount/premium vs market price
  for (const etf of etfs) {
    if (etf.navToman <= 0 || etf.goldEquivPerUnitMg <= 0) continue;
    const pricePerGram18 = (etf.marketPriceToman / etf.goldEquivPerUnitMg) * 1000;
    const navPerGram18 = (etf.navToman / etf.goldEquivPerUnitMg) * 1000;
    const discountPct = ((navPerGram18 - pricePerGram18) / pricePerGram18) * 100;
    const brokerFeePct = 0.24; // رفت‌وبرگشت کارمزد بورس صندوق طلا
    const netPct = Math.abs(discountPct) - brokerFeePct - 0.12;
    const isBuyEtf = discountPct > 0;

    opportunities.push({
      id: `etf_nav_${etf.ticker}`,
      family: 'etf_vs_spot',
      familyLabel: 'صندوق طلا در برابر NAV',
      title: isBuyEtf
        ? `خرید صندوق ${etf.name} (${etf.ticker}) با تخفیف NAV`
        : `تبدیل صندوق ${etf.name} (${etf.ticker}) به آبشده (پریمیوم مثبت)`,
      buyVenueId: isBuyEtf ? etf.ticker : 'spot_tehran',
      buyVenueName: isBuyEtf ? `صندوق ${etf.name}` : 'مظنه تهران',
      sellVenueId: isBuyEtf ? 'spot_tehran' : etf.ticker,
      sellVenueName: isBuyEtf ? 'ارزش ذاتی NAV صندوق' : `صندوق ${etf.name}`,
      buyPricePerGram18: isBuyEtf ? pricePerGram18 : navPerGram18,
      sellPricePerGram18: isBuyEtf ? navPerGram18 : pricePerGram18,
      grossSpreadPct: Math.abs(discountPct),
      grossSpreadTomanPerGram: Math.abs(navPerGram18 - pricePerGram18),
      totalCostPct: brokerFeePct + 0.12,
      netProfitPct: netPct,
      netProfitTomanPerGram: (netPct / 100) * Math.min(pricePerGram18, navPerGram18),
      breakevenSpreadPct: brokerFeePct + 0.12,
      maxSafeDepthGrams: Math.max(150, Math.round(etf.volumeMillions * 0.8)),
      estimatedRefGrams: safeRefGrams,
      settlementHours: 24,
      isProfitable: netPct > 0.02,
      riskLevel: 'متوسط',
      rationale: isBuyEtf
        ? `قیمت تابلوی ${etf.ticker} زیر خالص ارزش دارایی‌ها (NAV) معامله می‌شود.`
        : `واحدهای ${etf.ticker} بالاتر از NAV معامله می‌شوند و امکان آربیتراژ تبدیلی فراهم است.`,
    });
  }

  // 3) FX / Ounce / Tether Parity Arbitrage
  const theoFromUsd = theoreticalGram18(rates.ounceUsd, rates.usdToman);
  const theoFromUsdt = theoreticalGram18(rates.ounceUsd, rates.usdtToman);
  if (refGram18 > 0 && theoFromUsdt > 0) {
    const gapPct = ((refGram18 - theoFromUsdt) / theoFromUsdt) * 100;
    const fxBuySpot = gapPct < 0;
    const totalCostPct = 0.55; // کارمزد تتر، انتقال و مظنه
    const netPct = Math.abs(gapPct) - totalCostPct;
    opportunities.push({
      id: 'fx_ounce_usdt_parity',
      family: 'fx_ounce_parity',
      familyLabel: 'هم‌ترازی انس و تتر',
      title: fxBuySpot
        ? 'خرید آبشده داخلی در برابر تتر×انس (تخفیف داخلی)'
        : 'فروش آبشده داخلی و پوشش ریسک با تتر×انس (حباب مثبت داخلی)',
      buyVenueId: fxBuySpot ? 'tehran_mazaneh' : 'usdt_ounce',
      buyVenueName: fxBuySpot ? 'آبشده مظنه تهران' : 'هم‌ترازی انس × تتر',
      sellVenueId: fxBuySpot ? 'usdt_ounce' : 'tehran_mazaneh',
      sellVenueName: fxBuySpot ? 'هم‌ترازی انس × تتر' : 'آبشده مظنه تهران',
      buyPricePerGram18: fxBuySpot ? refGram18 : theoFromUsdt,
      sellPricePerGram18: fxBuySpot ? theoFromUsdt : refGram18,
      grossSpreadPct: Math.abs(gapPct),
      grossSpreadTomanPerGram: Math.abs(refGram18 - theoFromUsdt),
      totalCostPct,
      netProfitPct: netPct,
      netProfitTomanPerGram: (netPct / 100) * Math.min(refGram18, theoFromUsdt),
      breakevenSpreadPct: totalCostPct,
      maxSafeDepthGrams: 1200,
      estimatedRefGrams: safeRefGrams,
      settlementHours: 12,
      isProfitable: netPct > 0.05,
      riskLevel: 'متوسط',
      rationale: `مبنای دلاری آزاد (${Math.round(theoFromUsd).toLocaleString('fa-IR')} تومان/گرم) و تتر (${Math.round(theoFromUsdt).toLocaleString('fa-IR')} تومان/گرم) با مظنه نقدی مقایسه شد.`,
    });
  }

  // 4) Coin Bubble Convergence (Emami vs Bahar & Emami vs Intrinsic)
  const emami = calculateCoinBubble('emami', rates, 'usd');
  const bahar = calculateCoinBubble('bahar', rates, 'usd');
  if (emami.marketPrice > 0 && bahar.marketPrice > 0) {
    const spreadToman = Math.abs(emami.marketPrice - bahar.marketPrice);
    const fine18Eq = (COIN_SPECS.emami.fineGoldGrams * 999.9) / 750;
    const grossPct = (spreadToman / Math.min(emami.marketPrice, bahar.marketPrice)) * 100;
    const costPct = 0.7; // کارمزد خرید و فروش صرافی/سکه‌فروش
    const netPct = grossPct - costPct;
    const buyBahar = emami.marketPrice > bahar.marketPrice;
    opportunities.push({
      id: 'coin_emami_bahar_switch',
      family: 'coin_bubble',
      familyLabel: 'آربیتراژ حبابی سکه',
      title: buyBahar
        ? 'تبدیل سکه امامی به بهار آزادی هم‌وزن (کاهش حباب)'
        : 'تبدیل بهار آزادی به سکه امامی هم‌وزن',
      buyVenueId: buyBahar ? 'coin_bahar' : 'coin_emami',
      buyVenueName: buyBahar ? 'سکه بهار آزادی' : 'سکه امامی',
      sellVenueId: buyBahar ? 'coin_emami' : 'coin_bahar',
      sellVenueName: buyBahar ? 'سکه امامی' : 'سکه بهار آزادی',
      buyPricePerGram18: (buyBahar ? bahar.marketPrice : emami.marketPrice) / fine18Eq,
      sellPricePerGram18: (buyBahar ? emami.marketPrice : bahar.marketPrice) / fine18Eq,
      grossSpreadPct: grossPct,
      grossSpreadTomanPerGram: spreadToman / fine18Eq,
      totalCostPct: costPct,
      netProfitPct: netPct,
      netProfitTomanPerGram: ((netPct / 100) * Math.min(emami.marketPrice, bahar.marketPrice)) / fine18Eq,
      breakevenSpreadPct: costPct,
      maxSafeDepthGrams: 350,
      estimatedRefGrams: safeRefGrams,
      settlementHours: 2,
      isProfitable: netPct > 0.05,
      riskLevel: 'کم',
      rationale: `حباب سکه امامی ${emami.bubblePct.toFixed(1)}٪ و حباب بهار آزادی ${bahar.bubblePct.toFixed(1)}٪ برآورد شده است (وزن طلای یکسان).`,
    });
  }

  return opportunities.sort((a, b) => b.netProfitPct - a.netProfitPct);
}

export function buildLowImpactPlan(
  opportunity: ArbitrageOpportunity,
  targetGrams: number,
  maxVenueImpactPct = 10,
  intervalMinutes = 15
): LowImpactPlan {
  const safeTarget = Math.max(1, targetGrams);
  const safeImpactPct = Math.min(35, Math.max(2, maxVenueImpactPct));
  const safeDepth = Math.max(20, opportunity.maxSafeDepthGrams);

  const maxSliceGrams = Math.max(5, (safeDepth * safeImpactPct) / 100);
  const sliceCount = Math.min(20, Math.max(1, Math.ceil(safeTarget / maxSliceGrams)));

  const baseSlice = safeTarget / sliceCount;
  const slices: ArbitrageSlice[] = [];
  let allocated = 0;

  const lumpSumSlippagePct = estimateSlippagePct(safeTarget, safeDepth);
  const slicedSlippagePct = estimateSlippagePct(baseSlice, safeDepth) * 0.72; // کاهش اثر با فاصله زمانی
  const slippageSavedPct = Math.max(0, lumpSumSlippagePct - slicedSlippagePct);

  for (let i = 0; i < sliceCount; i++) {
    const isLast = i === sliceCount - 1;
    // Slight natural sizing variance (deterministic sinusoidal wave) so orders stay balanced and never hit rigid spikes
    const wave = isLast ? 0 : Math.sin((i + 1) * 1.35) * 0.08 * baseSlice;
    const rawGrams = isLast ? safeTarget - allocated : Math.max(1, baseSlice + wave);
    const grams = Math.round(rawGrams * 100) / 100;
    allocated += grams;

    const grossPerG = opportunity.grossSpreadTomanPerGram;
    const feePerG = (opportunity.totalCostPct / 100) * opportunity.buyPricePerGram18;
    const slipPerG = (slicedSlippagePct / 100) * opportunity.buyPricePerGram18;

    slices.push({
      sliceIndex: i + 1,
      venueLabel: `${opportunity.buyVenueName} ← ${opportunity.sellVenueName}`,
      grams,
      scheduledMinuteOffset: i * Math.max(5, intervalMinutes),
      expectedBuyPrice: Math.round(opportunity.buyPricePerGram18 * (1 + slicedSlippagePct / 200)),
      expectedSellPrice: Math.round(opportunity.sellPricePerGram18 * (1 - slicedSlippagePct / 200)),
      expectedNetToman: Math.round((grossPerG - feePerG - slipPerG) * grams),
      venueImpactPct: Math.min(100, (grams / safeDepth) * 100),
      status: 'زمان‌بندی‌شده',
    });
  }

  // Exact rounding conservation check on last slice
  const sumGrams = slices.reduce((acc, s) => acc + s.grams, 0);
  const diff = Math.round((safeTarget - sumGrams) * 100) / 100;
  if (slices.length > 0 && Math.abs(diff) > 0) {
    slices[slices.length - 1].grams = Math.round((slices[slices.length - 1].grams + diff) * 100) / 100;
    slices[slices.length - 1].venueImpactPct = Math.min(
      100,
      (slices[slices.length - 1].grams / safeDepth) * 100
    );
  }

  const estimatedGrossProfitToman = opportunity.grossSpreadTomanPerGram * safeTarget;
  const estimatedFeesToman = (opportunity.totalCostPct / 100) * opportunity.buyPricePerGram18 * safeTarget;
  const estimatedSlippageCostToman = (slicedSlippagePct / 100) * opportunity.buyPricePerGram18 * safeTarget;
  const estimatedNetProfitToman =
    estimatedGrossProfitToman - estimatedFeesToman - estimatedSlippageCostToman;

  return {
    opportunityId: opportunity.id,
    opportunityTitle: opportunity.title,
    targetGrams: safeTarget,
    maxVenueImpactPct: safeImpactPct,
    slices,
    lumpSumSlippagePct,
    slicedSlippagePct,
    slippageSavedPct,
    estimatedGrossProfitToman,
    estimatedFeesToman,
    estimatedSlippageCostToman,
    estimatedNetProfitToman,
    totalDurationMinutes: (sliceCount - 1) * Math.max(5, intervalMinutes),
    safetyNote:
      sliceCount === 1
        ? 'حجم سفارش نسبت به عمق نقدینگی ناچیز است و اجرای یک‌باره بدون ایجاد تنش قیمتی برای همکار امکان‌پذیر است.'
        : `سفارش به ${sliceCount.toLocaleString('fa-IR')} بخش متعادل با فاصله ${intervalMinutes.toLocaleString('fa-IR')} دقیقه تقسیم شد تا سهم هر مرحله از عمق بازار حداکثر ${safeImpactPct.toLocaleString('fa-IR')}٪ باقی بماند.`,
  };
}
