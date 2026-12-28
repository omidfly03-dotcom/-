export type ActiveSection =
  | 'pulse'
  | 'showroom'
  | 'crm'
  | 'stocktake'
  | 'accounting'
  | 'operations'
  | 'compliance'
  | 'reports'
  | 'assay'
  | 'portfolio'
  | 'fintech'
  | 'alerts'
  | 'pilot'
  | 'arbitrage'
  | 'admin';

export type AccountingTab = 'invoice' | 'ledger' | 'cheques' | 'inventory' | 'requests';

export type UserRole = 'creator' | 'seller';

export interface SubscriptionPayment {
  id: string;
  date: string;
  amountToman: number;
  daysAdded: number;
  reference: string;
  note?: string;
}

export interface SellerAccount {
  id: string; // e.g. ADMIN-01 or ZAR-1001
  shopName: string;
  ownerName: string;
  phone: string;
  city: string;
  role: UserRole;
  monthlyFeeToman: number;
  subscriptionStart: string; // ISO date
  expiresAt: string; // ISO date
  status: 'active' | 'expired' | 'suspended';
  renewalRequestedAt?: string;
  renewalReceiptNote?: string;
  payments: SubscriptionPayment[];
}

export type CoinKind = 'emami' | 'bahar' | 'nim' | 'rob' | 'gerami';

export interface MarketRates {
  mazanehToman: number;
  ounceUsd: number;
  usdToman: number;
  usdtToman: number;
  silverGramToman: number;
  coins: Record<CoinKind, number>;
  updatedAt: string;
  sourceLabel?: string;
  sourceUrls?: Array<{ title: string; url: string }>;
  isLiveFetched?: boolean;
}

export interface VenueQuote {
  id: string;
  name: string;
  category: 'traditional' | 'platform' | 'etf' | 'provincial';
  city?: string;
  buyPremiumPct: number;
  sellDiscountPct: number;
  buyFeePct: number;
  sellFeePct: number;
  transferFeeToman: number;
  availableDepthGrams: number;
  settlementHours: number;
  minBuyLabel?: string;
  physicalDelivery?: string;
  note: string;
}

export interface EtfQuote {
  ticker: string;
  name: string;
  marketPriceToman: number;
  navToman: number;
  goldEquivPerUnitMg: number;
  volumeMillions: number;
}

export type ArbitrageFamily =
  | 'platform_vs_mazaneh'
  | 'etf_vs_spot'
  | 'coin_bubble'
  | 'fx_ounce_parity'
  | 'provincial';

export interface ArbitrageOpportunity {
  id: string;
  family: ArbitrageFamily;
  familyLabel: string;
  title: string;
  buyVenueId: string;
  buyVenueName: string;
  sellVenueId: string;
  sellVenueName: string;
  buyPricePerGram18: number;
  sellPricePerGram18: number;
  grossSpreadPct: number;
  grossSpreadTomanPerGram: number;
  totalCostPct: number;
  netProfitPct: number;
  netProfitTomanPerGram: number;
  breakevenSpreadPct: number;
  maxSafeDepthGrams: number;
  estimatedRefGrams: number;
  settlementHours: number;
  isProfitable: boolean;
  riskLevel: 'کم' | 'متوسط' | 'بالا';
  rationale: string;
}

export interface ArbitrageSlice {
  sliceIndex: number;
  venueLabel: string;
  grams: number;
  scheduledMinuteOffset: number;
  expectedBuyPrice: number;
  expectedSellPrice: number;
  expectedNetToman: number;
  venueImpactPct: number;
  status: 'زمان‌بندی‌شده' | 'تکمیل‌شده';
}

export interface LowImpactPlan {
  opportunityId: string;
  opportunityTitle: string;
  targetGrams: number;
  maxVenueImpactPct: number;
  slices: ArbitrageSlice[];
  lumpSumSlippagePct: number;
  slicedSlippagePct: number;
  slippageSavedPct: number;
  estimatedGrossProfitToman: number;
  estimatedFeesToman: number;
  estimatedSlippageCostToman: number;
  estimatedNetProfitToman: number;
  totalDurationMinutes: number;
  safetyNote: string;
}

export interface ArbitrageExecutionRecord {
  id: string;
  createdAt: string;
  title: string;
  buyVenueName: string;
  sellVenueName: string;
  targetGrams: number;
  sliceCount: number;
  maxVenueImpactPct: number;
  estimatedNetProfitToman: number;
  estimatedNetPct: number;
  status: 'در حال اجرا' | 'تکمیل‌شده' | 'لغو‌شده';
}

export type WeightUnit = 'gram' | 'mithqal_seirafi' | 'mithqal_shari' | 'troy_oz' | 'sout' | 'nokhod';
export type InvoiceKind = 'new_jewelry' | 'used_gold' | 'abshodeh' | 'coin';

export interface InvoiceInput {
  kind: InvoiceKind;
  weightGrams: number;
  purity: number;
  gram18Price: number;
  feeMode: 'percent' | 'fixed_per_gram';
  makingFeeValue: number;
  profitPct: number;
  vatPct: number;
  coinUnitPrice?: number;
  coinQuantity?: number;
  applyVatOnUsedProfit?: boolean;
  stoneOrMiscToman?: number;
}

export interface InvoiceResult {
  rawGoldToman: number;
  makingFeeToman: number;
  profitToman: number;
  vatToman: number;
  miscToman: number;
  totalToman: number;
  gram18Equivalent: number;
  effectivePerGramToman: number;
}

export interface SavedInvoice {
  id: string;
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerPhone: string;
  customerNationalId: string;
  itemTitle: string;
  input: InvoiceInput;
  result: InvoiceResult;
  tradeInWeightGrams?: number;
  tradeInPurity?: number;
  tradeInDeductionToman?: number;
  netPayableToman?: number;
  moadianReady: boolean;
}

export interface Counterparty {
  id: string;
  name: string;
  role: 'بنکدار' | 'آبشده‌فروش' | 'کارگاه سازنده' | 'کیفی' | 'مشتری';
  phone: string;
  city: string;
  notes?: string;
}

export interface LedgerEntry {
  id: string;
  date: string;
  counterpartyId: string;
  entryType: 'خرید آبشده' | 'فروش آبشده' | 'دریافت طلا' | 'پرداخت طلا' | 'دریافت وجه' | 'پرداخت وجه' | 'بستن فی';
  weightDeltaGram18: number;
  cashDeltaToman: number;
  purity?: number;
  angCode?: string;
  unitGram18Price?: number;
  description: string;
}

export interface InventoryItem {
  id: string;
  code: string;
  title: string;
  category: 'آبشده' | 'طلای نو' | 'طلای دست‌دوم' | 'سکه' | 'شمش' | 'صندوق طلا';
  weightGrams: number;
  purity: number;
  quantity: number;
  angCode?: string;
  labName?: string;
  makingFeePct?: number;
  custodyLocation: 'vault' | 'showcase' | 'customer' | 'workshop';
  location: string;
  notes?: string;
}

export interface AssayRecord {
  id: string;
  date: string;
  angCode: string;
  labName: string;
  grossWeightGrams: number;
  statedPurity: number;
  testedPurity: number;
  sellerName: string;
  status: 'تایید‌شده' | 'اختلاف جزئی' | 'نیاز به بازآزمایی';
  notes?: string;
}

export interface PortfolioPosition {
  id: string;
  title: string;
  assetType: 'physical' | 'abshodeh' | 'platform' | 'etf' | 'coin';
  venueLabel: string;
  weightGrams18: number;
  coinKind?: CoinKind;
  quantity?: number;
  avgBuyPricePerGram18: number;
  addedAt: string;
}

export interface MarketAlert {
  id: string;
  metric: 'mazaneh' | 'gram18' | 'emami_bubble_pct' | 'best_arb_pct';
  operator: 'gte' | 'lte';
  threshold: number;
  label: string;
  active: boolean;
  lastTriggeredAt?: string;
}

// ---------- NEW: CRM, Installment Gold & Per-Customer Portal ----------

export type GoldCategoryClass =
  | 'طلای آبشده'
  | 'سرویس و گردنبند'
  | 'النگو و دستبند'
  | 'طلای کم‌اجرت / دست‌دوم'
  | 'سکه بانکی'
  | 'شمش و پلمپ';

export type CustomerTier =
  | 'خریدار قسطی'
  | 'مشتری نقدی ویژه'
  | 'سفارشی‌ساز'
  | 'سرمایه‌گذار خرد'
  | 'همکار';

export interface InstallmentItem {
  number: number;
  dueDate: string;
  amountToman: number;
  paid: boolean;
  paidAt?: string;
}

export interface InstallmentContract {
  id: string;
  title: string;
  goldClass: GoldCategoryClass;
  weightGrams18: number;
  totalPriceToman: number;
  downPaymentToman: number;
  monthlyFeePct: number;
  collateralNote: string;
  custodyStatus: 'نزد مشتری (اقساطی)' | 'امانی در گنجینه' | 'تحویل‌شده / تسویه';
  createdAt: string;
  schedule: InstallmentItem[];
}

export interface CustomerMessage {
  id: string;
  sender: 'seller' | 'customer';
  text: string;
  createdAt: string;
}

export interface CustomerProfile {
  id: string;
  portalCode: string; // e.g. CUST-4012
  fullName: string;
  phone: string;
  nationalId: string;
  city: string;
  tier: CustomerTier;
  preferredGoldClass: GoldCategoryClass;
  creditLimitToman: number;
  kycVerified: boolean;
  notes?: string;
  contracts: InstallmentContract[];
  messages: CustomerMessage[];
}

// ---------- NEW: Daily Gold Vault Stocktake & Customer Custody ----------

export interface CustodyHolding {
  id: string;
  holderName: string;
  holderType: 'مشتری (امانی/اقساط)' | 'کارگاه سازنده' | 'بنکدار/کیفی';
  itemTitle: string;
  goldClass: GoldCategoryClass;
  weightGrams18: number;
  handedOverDate: string;
  dueReturnDate: string;
  status: 'در دست مشتری/همکار' | 'برگشت به گنجینه';
  receiptCode: string;
}

export interface StocktakeAudit {
  id: string;
  date: string;
  operatorName: string;
  bookVaultGrams: number;
  countedVaultGrams: number;
  bookShowcaseGrams: number;
  countedShowcaseGrams: number;
  inCustomerHandsGrams: number;
  inWorkshopGrams: number;
  varianceGrams: number;
  varianceToman: number;
  status: 'تایید‌شده بدون مغایرت' | 'هشدار مغایرت';
  notes: string;
}

// ---------- NEW: Written Requests from Jewelers (via Voice or Manual) ----------

export interface WrittenRequest {
  id: string;
  createdAt: string;
  category: 'حسابداری' | 'انبارداری' | 'بنکداری' | 'مشتریان و قسطی' | 'انبارگردانی';
  text: string;
  source: 'دستیار صوتی' | 'ثبت دستی';
  status: 'ثبت‌شده' | 'در حال بررسی' | 'انجام‌شده';
}

export interface AutoSaveRule {
  id: string;
  title: string;
  amountToman: number;
  frequency: 'روزانه' | 'هفتگی' | 'ماهانه';
  targetPlatform: string;
  active: boolean;
}

// ---------- NEW 2026: Electronic Showroom Catalog & AI Image Processing ----------

export interface ShowroomItem {
  id: string;
  sku: string;
  title: string;
  goldClass: GoldCategoryClass;
  weightGrams: number;
  purity: number;
  feeMode: 'percent' | 'fixed_per_gram';
  makingFeeValue: number;
  profitPct: number;
  vatPct: number;
  stoneOrMiscToman?: number;
  showcaseBay: string;
  imageUrl: string;
  inStock: boolean;
  aiDescription?: string;
  detectedFeatures?: string[];
  createdAt: string;
}

// ---------- NEW 2026: Sayad Cheque Inquiry & AR/AP Overdue Debts ----------

export type ChequeStatus = 'در جریان' | 'وصول‌شده' | 'پاس‌شده' | 'برگشتی' | 'لغو‌شده';

export interface ChequeRecord {
  id: string;
  sayadId: string;
  direction: 'receivable' | 'payable';
  partyName: string;
  nationalId: string;
  bankName: string;
  amountToman: number;
  issueDate: string;
  dueDate: string;
  dueDateIso: string;
  status: ChequeStatus;
  sayadColorStatus?: 'سفید' | 'زرد' | 'نارنجی' | 'قهوه‌ای' | 'قرمز';
  sayadCheckedAt?: string;
  notes?: string;
}

export interface OverdueReceivable {
  id: string;
  kind: 'receivable' | 'payable';
  partyName: string;
  phone: string;
  goldWeightGram18?: number;
  amountToman: number;
  paidAmountToman: number;
  dueDate: string;
  dueDateIso: string;
  status: 'جاری' | 'معوق' | 'تسویه‌شده';
  description: string;
}

export interface ExpenseRecord {
  id: string;
  date: string;
  category: 'اجاره' | 'حقوق و دستمزد' | 'امنیت و بیمه' | 'مالیات و اتحادیه' | 'بازاریابی' | 'سایر';
  title: string;
  amountToman: number;
}

// ---------- NEW 2026: Daily / Weekly / Monthly Infographic P&L Reports ----------

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface PeriodReportPoint {
  label: string;
  revenueToman: number;
  costToman: number;
  netProfitToman: number;
  goldGrams18: number;
}

export interface VoiceCommandAction {
  action:
    | 'navigate'
    | 'set_mazaneh'
    | 'set_usd'
    | 'set_ounce'
    | 'prefill_invoice'
    | 'convert_purity'
    | 'add_portfolio'
    | 'filter_ledger'
    | 'filter_showroom_budget'
    | 'open_reports'
    | 'open_cheques'
    | 'show_best_arbitrage'
    | 'toggle_display_board'
    | 'create_written_request'
    | 'answer_only';
  spokenReply: string;
  parameters?: {
    section?: ActiveSection;
    accountingTab?: AccountingTab;
    mazanehToman?: number;
    usdToman?: number;
    ounceUsd?: number;
    weightGrams?: number;
    fromPurity?: number;
    toPurity?: number;
    makingFeePct?: number;
    profitPct?: number;
    vatPct?: number;
    invoiceKind?: InvoiceKind;
    assetTitle?: string;
    venueLabel?: string;
    searchQuery?: string;
    openBoard?: boolean;
    requestCategory?: WrittenRequest['category'];
    requestText?: string;
    minBudgetToman?: number;
    maxBudgetToman?: number;
    goldClass?: GoldCategoryClass;
    reportPeriod?: ReportPeriod;
  };
}

// ---------- NEW 2026 Enterprise Spec: Workshop BOM, Serials, Wholesale, Drawer & Audit ----------

export type WorkshopStage =
  | 'ثبت‌شده'
  | 'در حال ساخت'
  | 'مخراج‌کاری / پرداخت'
  | 'کنترل عیار و تحویل'
  | 'تحویل‌شده';

export interface WorkshopOrder {
  id: string;
  orderCode: string;
  kind: 'ساخت سفارشی (BOM)' | 'تعمیرات تخصصی' | 'تغییر سایز و آبکاری';
  customerName: string;
  goldsmithName: string;
  itemTitle: string;
  goldClass: GoldCategoryClass;
  purity: number;
  inputWeightGrams: number;
  outputWeightGrams: number;
  allowedWastagePct: number;
  laborWageToman: number;
  stoneAndPartsToman: number;
  quotedPriceToman: number;
  dueDate: string;
  stage: WorkshopStage;
  notes?: string;
}

export interface SerializedPiece {
  id: string;
  serialCode: string;
  title: string;
  goldClass: GoldCategoryClass;
  weightGrams: number;
  purity: number;
  makingFeePct: number;
  location: string;
  status: 'موجود در گالری' | 'در دست کارگاه' | 'فروخته‌شده' | 'امانی مشتری';
  sealedAt: string;
  verifiedCount: number;
}

export interface WholesaleContract {
  id: string;
  contractCode: string;
  counterpartyName: string;
  direction: 'خرید عمده (بیعانه)' | 'فروش عمده (حواله)';
  goldType: 'آبشده' | 'سکه بانکی' | 'شمش ۲۴ عیار';
  lockedWeightGrams18: number;
  lockedFeePerGram18: number;
  depositToman: number;
  settlementDueDate: string;
  status: 'فعال / باز' | 'تسویه‌شده' | 'لغو‌شده';
  notes?: string;
}

export interface DrawerReconciliation {
  id: string;
  date: string;
  shiftLabel: string;
  operatorName: string;
  expectedCashToman: number;
  countedCashToman: number;
  expectedPosToman: number;
  countedPosToman: number;
  expectedTransferToman: number;
  countedTransferToman: number;
  expectedGoldDeltaGrams18: number;
  countedGoldDeltaGrams18: number;
  totalVarianceToman: number;
  goldVarianceGrams18: number;
  status: 'تراز دقیق' | 'دارای مغایرت';
  notes?: string;
}

export type AuditModule =
  | 'بازار و نرخ'
  | 'فاکتور و حسابداری'
  | 'کارگاه و سریال'
  | 'مودیان و CSV'
  | 'انبارگردانی'
  | 'چک صیادی'
  | 'جارویس صوتی'
  | 'امنیت و دسترسی';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  module: AuditModule;
  actionSummary: string;
  prevHash: string;
  entryHash: string;
}

// ---------- NEW 2026 Pilot Beta Testing, Bug Reporting & Store Checklists ----------

export type BugReportType = 'bug' | 'suggestion' | 'auto_error' | 'interview';
export type BugReportSeverity = 'critical' | 'high' | 'medium' | 'low';
export type BugReportStatus = 'new' | 'triaging' | 'fixed' | 'wontfix' | 'duplicate';
export type BugReportCategory =
  | 'live_rates'
  | 'accounting'
  | 'inventory'
  | 'workshop'
  | 'compliance'
  | 'voice'
  | 'showroom'
  | 'ui_mobile'
  | 'other';

export type PilotChecklistStatus = 'pass' | 'fail' | 'skip';

export interface CapturedRuntimeError {
  id: string;
  timestamp: string;
  message: string;
  source?: string;
  section?: string;
}

export interface PilotFeedbackReport {
  id: string;
  ticketCode: string;
  createdAt: string;
  type: BugReportType;
  severity: BugReportSeverity;
  status: BugReportStatus;
  category: BugReportCategory;
  title: string;
  description: string;
  expectedBehavior?: string;
  actualBehavior?: string;
  reporterId: string;
  reporterName: string;
  shopName: string;
  reporterRole: UserRole;
  activeSection: string;
  viewport: string;
  streamStatus: string;
  qaTestId?: string;
  capturedErrors?: CapturedRuntimeError[];
  interviewAnswers?: Record<string, string>;
  devNote?: string;
  updatedAt?: string;
}

export interface StoreChecklistRecord {
  dateKey: string;
  phase: 'open' | 'close';
  checkedIds: string[];
  completedAt?: string;
  operatorName: string;
  note?: string;
}


