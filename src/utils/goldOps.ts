import type { InstallmentItem, SellerAccount } from '../types/gold';

export function generateInstallmentSchedule(params: {
  totalPriceToman: number;
  downPaymentToman: number;
  months: number;
  monthlyFeePct: number;
  startDate?: Date;
}): {
  principalRemaining: number;
  totalWithFee: number;
  monthlyAmount: number;
  schedule: InstallmentItem[];
} {
  const total = Math.max(0, params.totalPriceToman);
  const down = Math.min(total, Math.max(0, params.downPaymentToman));
  const months = Math.max(1, Math.min(48, Math.round(params.months)));
  const feePct = Math.max(0, params.monthlyFeePct);

  const principalRemaining = total - down;
  const totalFee = principalRemaining * (feePct / 100) * months;
  const totalWithFee = Math.round(principalRemaining + totalFee);
  const baseMonthly = Math.floor(totalWithFee / months);
  const remainder = totalWithFee - baseMonthly * months;

  const baseDate = params.startDate ? new Date(params.startDate) : new Date();
  const schedule: InstallmentItem[] = [];

  for (let i = 1; i <= months; i++) {
    const due = new Date(baseDate);
    due.setMonth(due.getMonth() + i);
    schedule.push({
      number: i,
      dueDate: due.toLocaleDateString('fa-IR'),
      amountToman: i === months ? baseMonthly + remainder : baseMonthly,
      paid: false,
    });
  }

  return {
    principalRemaining,
    totalWithFee,
    monthlyAmount: baseMonthly,
    schedule,
  };
}

export function calculateStocktakeVariance(params: {
  bookVaultGrams: number;
  countedVaultGrams: number;
  bookShowcaseGrams: number;
  countedShowcaseGrams: number;
  gram18Price: number;
  toleranceGrams?: number;
}): {
  vaultVariance: number;
  showcaseVariance: number;
  totalVarianceGrams: number;
  varianceToman: number;
  alertTriggered: boolean;
  status: 'تایید‌شده بدون مغایرت' | 'هشدار مغایرت';
} {
  const tolerance = params.toleranceGrams ?? 0.1;
  const vaultVariance = Number((params.countedVaultGrams - params.bookVaultGrams).toFixed(3));
  const showcaseVariance = Number((params.countedShowcaseGrams - params.bookShowcaseGrams).toFixed(3));
  const totalVarianceGrams = Number((vaultVariance + showcaseVariance).toFixed(3));
  const varianceToman = Math.round(totalVarianceGrams * Math.max(0, params.gram18Price));
  const alertTriggered = Math.abs(totalVarianceGrams) > tolerance;

  return {
    vaultVariance,
    showcaseVariance,
    totalVarianceGrams,
    varianceToman,
    alertTriggered,
    status: alertTriggered ? 'هشدار مغایرت' : 'تایید‌شده بدون مغایرت',
  };
}

export function evaluateSubscriptionStatus(
  seller: Pick<SellerAccount, 'role' | 'status' | 'expiresAt'>,
  nowMs = Date.now()
): {
  effectiveStatus: 'active' | 'expiring_soon' | 'expired' | 'suspended';
  daysRemaining: number;
  isLocked: boolean;
} {
  if (seller.role === 'creator') {
    return { effectiveStatus: 'active', daysRemaining: 9999, isLocked: false };
  }
  if (seller.status === 'suspended') {
    return { effectiveStatus: 'suspended', daysRemaining: 0, isLocked: true };
  }
  const expMs = new Date(seller.expiresAt).getTime();
  if (!Number.isFinite(expMs)) {
    return { effectiveStatus: 'expired', daysRemaining: 0, isLocked: true };
  }
  const diffDays = Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24));
  if (seller.status === 'expired' || diffDays <= 0) {
    return { effectiveStatus: 'expired', daysRemaining: Math.min(0, diffDays), isLocked: true };
  }
  if (diffDays <= 5) {
    return { effectiveStatus: 'expiring_soon', daysRemaining: diffDays, isLocked: false };
  }
  return { effectiveStatus: 'active', daysRemaining: diffDays, isLocked: false };
}

export function canAccessArbitrage(role: SellerAccount['role'] | null | undefined): boolean {
  return role === 'creator';
}
