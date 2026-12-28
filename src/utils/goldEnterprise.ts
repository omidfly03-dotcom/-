import type {
  AuditLogEntry,
  AuditModule,
  InventoryItem,
  SavedInvoice,
  UserRole,
  WorkshopOrder,
} from '../types/gold';

const AML_KYC_THRESHOLD_TOMAN = 10_000_000;

export function normalizeDigitsToLatin(input: string): string {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  return input
    .split('')
    .map((ch) => {
      const pi = persian.indexOf(ch);
      if (pi >= 0) return String(pi);
      const ai = arabic.indexOf(ch);
      if (ai >= 0) return String(ai);
      return ch;
    })
    .join('');
}

export interface LiveAnchorInput {
  mazanehToman: number;
  usdToman: number;
  usdtToman: number;
  ounceUsd: number;
  silverGramToman: number;
  emami: number;
  bahar: number;
  nim: number;
  rob: number;
  gerami: number;
}

export function deriveCoherentRatesFromAnchor(
  anchor: LiveAnchorInput,
  liveOunceUsd: number,
  liveUsdtToman: number
): LiveAnchorInput {
  const safeBaseOunce = anchor.ounceUsd > 0 ? anchor.ounceUsd : 1;
  const safeBaseUsdt = anchor.usdtToman > 0 ? anchor.usdtToman : 1;
  const ounceRatio = liveOunceUsd > 0 ? liveOunceUsd / safeBaseOunce : 1;
  const fxRatio = liveUsdtToman > 0 ? liveUsdtToman / safeBaseUsdt : 1;
  const combinedRatio = Math.max(0.7, Math.min(1.4, ounceRatio * fxRatio));
  const fxOnlyRatio = Math.max(0.7, Math.min(1.4, fxRatio));

  return {
    mazanehToman: Math.round(anchor.mazanehToman * combinedRatio),
    ounceUsd: Number((liveOunceUsd > 0 ? liveOunceUsd : anchor.ounceUsd).toFixed(2)),
    usdToman: Math.round(anchor.usdToman * fxOnlyRatio),
    usdtToman: Math.round(liveUsdtToman > 0 ? liveUsdtToman : anchor.usdtToman),
    silverGramToman: Math.round(anchor.silverGramToman * combinedRatio),
    emami: Math.round(anchor.emami * combinedRatio),
    bahar: Math.round(anchor.bahar * combinedRatio),
    nim: Math.round(anchor.nim * combinedRatio),
    rob: Math.round(anchor.rob * combinedRatio),
    gerami: Math.round(anchor.gerami * combinedRatio),
  };
}

export function computeOrderEconomics(
  order: Pick<
    WorkshopOrder,
    | 'purity'
    | 'inputWeightGrams'
    | 'outputWeightGrams'
    | 'allowedWastagePct'
    | 'laborWageToman'
    | 'stoneAndPartsToman'
    | 'quotedPriceToman'
  >,
  gram18PriceToman: number
) {
  const purityFactor = Math.max(0, order.purity) / 750;
  const rawBurnGrams = Math.max(0, order.inputWeightGrams - order.outputWeightGrams);
  const actualWastagePct =
    order.inputWeightGrams > 0 ? (rawBurnGrams / order.inputWeightGrams) * 100 : 0;
  const withinAllowance = actualWastagePct <= order.allowedWastagePct + 0.001;
  const goldInputCostToman = Math.round(order.inputWeightGrams * purityFactor * gram18PriceToman);
  const wastageCostToman = Math.round(rawBurnGrams * purityFactor * gram18PriceToman);
  const totalCostToman =
    goldInputCostToman + Math.round(order.laborWageToman) + Math.round(order.stoneAndPartsToman);
  const netMarginToman = Math.round(order.quotedPriceToman) - totalCostToman;
  const netMarginPct = order.quotedPriceToman > 0 ? (netMarginToman / order.quotedPriceToman) * 100 : 0;

  return {
    burnLossGrams: Number(rawBurnGrams.toFixed(3)),
    actualWastagePct: Number(actualWastagePct.toFixed(2)),
    withinAllowance,
    goldInputCostToman,
    wastageCostToman,
    totalCostToman,
    netMarginToman,
    netMarginPct: Number(netMarginPct.toFixed(2)),
  };
}

export function generatePieceSerial(purity: number, sequence: number, year = 1405): string {
  const cleanPurity = Math.round(Math.max(100, Math.min(999, purity)));
  const cleanSeq = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');
  return `ZRB-${cleanPurity}-${year}-${cleanSeq}`;
}

export function buildBarcodeBars(code: string): number[] {
  const bars: number[] = [2, 1, 2]; // start guard
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    bars.push((ch % 3) + 1);
    bars.push(((ch >> 2) % 2) + 1);
  }
  bars.push(2, 1, 2); // end guard
  return bars;
}

export function buildQrMatrix(code: string, size = 11): boolean[][] {
  let seed = 2166136261;
  for (let i = 0; i < code.length; i++) {
    seed ^= code.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }

  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const stampFinder = (ox: number, oy: number) => {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        grid[oy + r][ox + c] = !(r === 1 && c === 1);
      }
    }
  };
  stampFinder(0, 0);
  stampFinder(size - 3, 0);
  stampFinder(0, size - 3);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 4 && c < 4) ||
        (r < 4 && c >= size - 4) ||
        (r >= size - 4 && c < 4);
      if (inFinder) continue;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (seed & 1) === 1;
    }
  }
  return grid;
}

export function isValidIranNationalId(raw: string): boolean {
  const digits = normalizeDigitsToLatin(raw).replace(/\D/g, '');
  if (!/^\d{10}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;
  const check = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(digits[i]) * (10 - i);
  }
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

export function computeAuditHash(prevHash: string, payload: string): string {
  const combined = `${prevHash}|${payload}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < combined.length; i++) {
    const ch = combined.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((h2 << 5) + (h2 >>> 2));
    h2 = h2 >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.toUpperCase();
}

export function createAuditEntry(params: {
  prevHash: string;
  actorName: string;
  actorRole: UserRole;
  module: AuditModule;
  actionSummary: string;
  timestamp?: string;
}): AuditLogEntry {
  const timestamp =
    params.timestamp ||
    new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'medium' });
  const id = `aud_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  const payload = `${timestamp}|${params.actorName}|${params.actorRole}|${params.module}|${params.actionSummary}`;
  const entryHash = computeAuditHash(params.prevHash, payload);
  return {
    id,
    timestamp,
    actorName: params.actorName,
    actorRole: params.actorRole,
    module: params.module,
    actionSummary: params.actionSummary,
    prevHash: params.prevHash,
    entryHash,
  };
}

export function verifyAuditChain(entries: AuditLogEntry[]): {
  isValid: boolean;
  checkedCount: number;
  brokenAtId?: string;
} {
  // Entries are stored newest-first (index 0 is latest)
  const chronological = [...entries].reverse();
  let expectedPrev = 'GENESIS-1405';
  for (const entry of chronological) {
    if (entry.prevHash !== expectedPrev) {
      return { isValid: false, checkedCount: chronological.length, brokenAtId: entry.id };
    }
    const payload = `${entry.timestamp}|${entry.actorName}|${entry.actorRole}|${entry.module}|${entry.actionSummary}`;
    const recomputed = computeAuditHash(entry.prevHash, payload);
    if (recomputed !== entry.entryHash) {
      return { isValid: false, checkedCount: chronological.length, brokenAtId: entry.id };
    }
    expectedPrev = entry.entryHash;
  }
  return { isValid: true, checkedCount: chronological.length };
}

export interface InvoiceComplianceResult {
  requiresAmlKyc: boolean;
  hasNationalId: boolean;
  nationalIdValidFormat: boolean;
  hasPhone: boolean;
  moadianStatus: 'آماده ارسال' | 'نیاز به کد ملی معتبر' | 'ناقص (KYC)';
  sandboxTaxId: string;
  vatRatePct: number;
  vatBaseToman: number;
  expectedVatToman: number;
}

export function evaluateInvoiceCompliance(invoice: SavedInvoice): InvoiceComplianceResult {
  const total = invoice.result.totalToman;
  const requiresAmlKyc = total >= AML_KYC_THRESHOLD_TOMAN;
  const cleanId = normalizeDigitsToLatin(invoice.customerNationalId || '').replace(/\D/g, '');
  const hasNationalId = cleanId.length === 10;
  const nationalIdValidFormat = hasNationalId && !/^(\d)\1{9}$/.test(cleanId);
  const hasPhone = normalizeDigitsToLatin(invoice.customerPhone || '').replace(/\D/g, '').length >= 10;

  let moadianStatus: InvoiceComplianceResult['moadianStatus'] = 'آماده ارسال';
  if (requiresAmlKyc && !nationalIdValidFormat) {
    moadianStatus = 'نیاز به کد ملی معتبر';
  } else if (requiresAmlKyc && !hasPhone) {
    moadianStatus = 'ناقص (KYC)';
  }

  const vatBaseToman = Math.round(invoice.result.makingFeeToman + invoice.result.profitToman);
  const vatRatePct = invoice.input.kind === 'new_jewelry' ? invoice.input.vatPct || 10 : 0;
  const expectedVatToman =
    invoice.input.kind === 'new_jewelry'
      ? Math.round((vatBaseToman * vatRatePct) / 100)
      : Math.round(invoice.result.vatToman);

  const hashPart = computeAuditHash('MOD', `${invoice.invoiceNumber}|${total}|${cleanId}`).slice(0, 12);
  const sandboxTaxId = `A1405Z${hashPart}`;

  return {
    requiresAmlKyc,
    hasNationalId,
    nationalIdValidFormat,
    hasPhone,
    moadianStatus,
    sandboxTaxId,
    vatRatePct,
    vatBaseToman,
    expectedVatToman,
  };
}

export interface CsvImportPreview {
  items: InventoryItem[];
  skippedRows: number;
  errors: string[];
}

export function parseInventoryCsv(csvText: string): CsvImportPreview {
  const clean = csvText.replace(/^\uFEFF/, '').trim();
  if (!clean) {
    return { items: [], skippedRows: 0, errors: ['فایل یا متن CSV خالی است.'] };
  }

  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { items: [], skippedRows: 0, errors: ['ردیفی برای پردازش یافت نشد.'] };
  }

  const delimiter = lines[0].includes(';') ? ';' : ',';
  const splitRow = (line: string) =>
    line
      .split(delimiter)
      .map((cell) => cell.trim().replace(/^"|"$/g, '').trim());

  const firstRow = splitRow(lines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader =
    firstRow.some((h) =>
      ['title', 'name', 'عنوان', 'نام', 'وزن', 'weight', 'عیار', 'purity'].some((kw) => h.includes(kw))
    );

  const dataLines = looksLikeHeader ? lines.slice(1) : lines;
  const items: InventoryItem[] = [];
  const errors: string[] = [];
  let skippedRows = 0;

  const mapCategory = (raw: string): InventoryItem['category'] => {
    if (raw.includes('آبشده')) return 'آبشده';
    if (raw.includes('دست') || raw.includes('کهنه')) return 'طلای دست‌دوم';
    if (raw.includes('سکه')) return 'سکه';
    if (raw.includes('شمش')) return 'شمش';
    if (raw.includes('صندوق')) return 'صندوق طلا';
    return 'طلای نو';
  };

  dataLines.forEach((line, idx) => {
    const cols = splitRow(line);
    const title = cols[0] || '';
    const category = mapCategory(cols[1] || 'طلای نو');
    const weight = Number(normalizeDigitsToLatin(cols[2] || '').replace(/[^\d.]/g, ''));
    const purity = Number(normalizeDigitsToLatin(cols[3] || '750').replace(/[^\d.]/g, '')) || 750;
    const qty = Math.max(1, Math.round(Number(normalizeDigitsToLatin(cols[4] || '1').replace(/[^\d.]/g, '')) || 1));
    const location = cols[5] || 'گاوصندوق اصلی';

    if (!title || !Number.isFinite(weight) || weight <= 0) {
      skippedRows += 1;
      errors.push(`ردیف ${idx + 1}: عنوان یا وزن معتبر نیست.`);
      return;
    }

    items.push({
      id: `imp_${Date.now()}_${idx}`,
      code: `CSV-${String(idx + 1).padStart(3, '0')}`,
      title,
      category,
      weightGrams: Number(weight.toFixed(3)),
      purity: Math.min(999.9, Math.max(500, purity)),
      quantity: qty,
      custodyLocation: 'vault',
      location,
      notes: 'واردشده از فایل CSV',
    });
  });

  return { items, skippedRows, errors };
}

export const COMPETITOR_MATRIX = [
  {
    feature: 'حسابداری دوگانه (مثقال/گرم + تومان)',
    zarban: true,
    chortkeh: true,
    kian: true,
    ounce: true,
    zarnegar: true,
    global: 'محدود',
  },
  {
    feature: 'پخش لحظه‌ای قیمت طلا، دلار، تتر و انس',
    zarban: true,
    chortkeh: false,
    kian: false,
    ounce: 'نرم‌افزاری',
    zarnegar: false,
    global: false,
  },
  {
    feature: 'دستیار صوتی فارسی (جارویس + STT/TTS)',
    zarban: true,
    chortkeh: false,
    kian: false,
    ounce: false,
    zarnegar: false,
    global: false,
  },
  {
    feature: 'ویترین تبلتی + پردازش تصویر AI',
    zarban: true,
    chortkeh: false,
    kian: false,
    ounce: false,
    zarnegar: false,
    global: 'Trovv',
  },
  {
    feature: 'کارگاه ساخت، تعمیرات BOM و پرت ذوب',
    zarban: true,
    chortkeh: 'محدود',
    kian: true,
    ounce: true,
    zarnegar: true,
    global: 'Flawless',
  },
  {
    feature: 'سریال‌گذاری QR/بارکد و انبارگردانی ضدسرقت',
    zarban: true,
    chortkeh: false,
    kian: 'بارکد',
    ounce: 'بارکد',
    zarnegar: 'بارکد',
    global: 'CaratIQ',
  },
  {
    feature: 'استعلام چک صیادی و پیگیری معوقات',
    zarban: true,
    chortkeh: 'مدیریت چک',
    kian: 'مدیریت چک',
    ounce: 'مدیریت چک',
    zarnegar: 'مدیریت چک',
    global: false,
  },
  {
    feature: 'انطباق سامانه مودیان و کنترل پول‌شویی (KYC)',
    zarban: true,
    chortkeh: 'ادعا‌شده',
    kian: 'ادعا‌شده',
    ounce: 'ادعا‌شده',
    zarnegar: true,
    global: false,
  },
  {
    feature: 'دفتر حسابرسی غیرقابل‌حذف (Hash-Chain)',
    zarban: true,
    chortkeh: false,
    kian: false,
    ounce: false,
    zarnegar: false,
    global: 'محدود',
  },
  {
    feature: 'تحت وب/موبایل بدون قفل سخت‌افزاری + ۴ تم',
    zarban: true,
    chortkeh: true,
    kian: false,
    ounce: false,
    zarnegar: false,
    global: true,
  },
];
