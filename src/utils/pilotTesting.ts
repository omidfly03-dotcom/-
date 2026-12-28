import type { ActiveSection, BugReportCategory, BugReportSeverity, BugReportStatus, BugReportType, PilotChecklistStatus } from '../types/gold';

export interface PilotTestCase {
  id: string;
  section: ActiveSection;
  title: string;
  steps: string;
  expectedResult: string;
  priority: 'ضروری' | 'مهم' | 'تکمیلی';
}

export interface PilotInterviewQuestion {
  id: string;
  topic: string;
  question: string;
  placeholder: string;
}

export interface StoreChecklistItemDef {
  id: string;
  phase: 'open' | 'close';
  title: string;
  hint: string;
}

export interface BugDraftInput {
  type: BugReportType;
  severity: BugReportSeverity;
  category: BugReportCategory;
  title: string;
  description: string;
  expectedBehavior?: string;
  actualBehavior?: string;
}

export const PILOT_TEST_CASES: PilotTestCase[] = [
  {
    id: 'qa_live_ticker',
    section: 'pulse',
    title: 'نوار نرخ لحظه‌ای و استعلام زنده',
    steps: 'به پیشخوان بروید، دکمه «استعلام نرخ زنده» را بزنید و ۳۰ ثانیه نوار بالای صفحه را نگاه کنید.',
    expectedResult: 'نرخ مظنه، ۱۸ و ۲۴ عیار، امامی، انس، دلار، تتر و نقره بدون بریدگی نمایش داده و به‌روز شوند.',
    priority: 'ضروری',
  },
  {
    id: 'qa_invoice_tradein',
    section: 'accounting',
    title: 'فاکتور رسمی و تعویض طلای کهنه با نو',
    steps: 'در حسابداری یک فاکتور جدید بسازید، وزن و اجرت وارد کنید و گزینه «کسر طلای کهنه» را فعال کنید.',
    expectedResult: 'جمع کل، مالیات، ارزش طلای کهنه و مبلغ خالص پرداختی دقیقاً بدون خطای اعشاری محاسبه و چاپ شوند.',
    priority: 'ضروری',
  },
  {
    id: 'qa_cheque_sayad',
    section: 'accounting',
    title: 'استعلام چک صیادی ۱۶ رقمی و معوقات',
    steps: 'در تب «چک صیادی و معوقات» یک شناسه ۱۶ رقمی وارد و استعلام بگیرید (تست با اعداد فارسی هم انجام شود).',
    expectedResult: 'اعتبارسنجی شماره ۱۶ رقمی و نتیجه وضعیت رنگی بدون خطا نمایش داده شود.',
    priority: 'ضروری',
  },
  {
    id: 'qa_stocktake',
    section: 'stocktake',
    title: 'انبارگردانی روزانه و امانی مشتری',
    steps: 'مقدار شمارش‌شده گنجینه و ویترین را تغییر دهید و یک گزارش انبارگردانی ثبت کنید.',
    expectedResult: 'مغایرت وزنی و ریالی فوراً محاسبه و هشدار کسری به درستی نمایش داده شود.',
    priority: 'ضروری',
  },
  {
    id: 'qa_showroom_ai',
    section: 'showroom',
    title: 'ویترین تبلتی و فیلتر بازه قیمتی مشتری',
    steps: 'بازه قیمت (مثلاً ۲۰ تا ۱۵۰ میلیون تومان) انتخاب کنید و یک قطعه به فاکتور ارسال کنید.',
    expectedResult: 'قطعات منطبق نمایش داده شوند و دکمه ارسال به فاکتور مقادیر را به حسابداری منتقل کند.',
    priority: 'مهم',
  },
  {
    id: 'qa_workshop_bom',
    section: 'operations',
    title: 'کارگاه ساخت (BOM) و کنترل پرت و کسری',
    steps: 'یک سفارش کارگاه جدید با وزن ورودی و خروجی ثبت کنید و وضعیت آن را تغییر دهید.',
    expectedResult: 'درصد پرت/کسری واقعی، مقایسه با سقف مجاز و حاشیه سود سفارش محاسبه شود.',
    priority: 'مهم',
  },
  {
    id: 'qa_serial_qr',
    section: 'operations',
    title: 'سریال‌گذاری QR و بارکد ضدسرقت',
    steps: 'یک قطعه جدید با سریال پلمپ صادر کنید، دکمه استعلام و چاپ برچسب را امتحان کنید.',
    expectedResult: 'کد QR و بارکد اختصاصی ایجاد و شمارنده استعلام افزایش یابد.',
    priority: 'مهم',
  },
  {
    id: 'qa_wholesale',
    section: 'operations',
    title: 'حواله و بیعانه بنکداری',
    steps: 'در تب «حواله و بیعانه بنکداری» یک قرارداد باز با قیمت قفل‌شده ثبت یا تسویه کنید.',
    expectedResult: 'معادل دلاری و جمع تعهد باز بنکداری بلافاصله به‌روز شود.',
    priority: 'مهم',
  },
  {
    id: 'qa_drawer_close',
    section: 'operations',
    title: 'مغایرت‌گیری صندوق نقد، پوز و طلا',
    steps: 'در تب «مغایرت‌گیری صندوق روزانه» ارقام شمارش‌شده را عمداً با اختلاف وارد کنید.',
    expectedResult: 'مغایرت ریالی و وزنی (گرم ۱۸) شناسایی و وضعیت «دارای مغایرت» ثبت شود.',
    priority: 'ضروری',
  },
  {
    id: 'qa_compliance_csv',
    section: 'compliance',
    title: 'مودیان، KYC، دفتر حسابرسی و مهاجرت CSV',
    steps: 'صحت زنجیره هش دفتر حسابرسی را بررسی کنید و یک فایل نمونه CSV را پیش‌نمایش بگیرید.',
    expectedResult: 'زنجیره حسابرسی «سالم» گزارش شود و هشدار ۱۰ میلیونی برای فاکتورهای بالا فعال باشد.',
    priority: 'مهم',
  },
  {
    id: 'qa_jarvis_voice',
    section: 'pulse',
    title: 'دستیار صوتی فارسی (جارویس)',
    steps: 'پنجره جارویس را باز کنید و یک دستور مثل «گزارش ماهانه سود و زیان را نشان بده» بفرستید.',
    expectedResult: 'دستیار پاسخ فارسی کوتاه بدهد و صفحه را به گزارش ماهانه منتقل کند.',
    priority: 'تکمیلی',
  },
  {
    id: 'qa_mobile_theme',
    section: 'reports',
    title: 'گزارش سود و زیان، تغییر تم و نمایش موبایل',
    steps: 'بازه روزانه/هفتگی/ماهانه را جابجا کنید، تم رنگی و حالت شب را عوض کنید و با گوشی بررسی کنید.',
    expectedResult: 'نمودارها خوانا باشند، هیچ متنی از کادر بیرون نزند و منوی موبایل روان کار کند.',
    priority: 'مهم',
  },
];

export const PILOT_INTERVIEW_QUESTIONS: PilotInterviewQuestion[] = [
  {
    id: 'q_inventory',
    topic: 'مدیریت موجودی',
    question: 'اکنون چگونه موجودی طلا را کنترل می‌کنید؟ بزرگ‌ترین چالش شما در شمارش یا پیگیری طلا چیست؟',
    placeholder: 'مثلاً: اختلاف وزن آخر روز، زمان‌بر بودن شمارش النگوها...',
  },
  {
    id: 'q_sales',
    topic: 'فروش و صدور فاکتور',
    question: 'در فرآیند فروش و صدور فاکتور، چه اطلاعاتی را دستی وارد می‌کنید و چه امکاناتی کم دارید؟',
    placeholder: 'مثلاً: اتصال مستقیم به ترازو، تعویض طلای کهنه در فاکتور...',
  },
  {
    id: 'q_security',
    topic: 'امنیت و ضدسرقت',
    question: 'چه راهکارهایی برای جلوگیری از سرقت دارید و اگر مغایرتی پیش بیاید چطور متوجه می‌شوید؟',
    placeholder: 'مثلاً: کنترل دو نفره، لاگ تغییرات، دوربین و بارکد پلمپ...',
  },
  {
    id: 'q_customer',
    topic: 'تجربه مشتری',
    question: 'مشتریان شما چه انتظاراتی از خدمات پس از فروش دارند (ضمانت بازخرید، کیف جواهر، پرو مجازی)؟',
    placeholder: 'نظر مشتریان درباره گواهی دیجیتال و یادآوری سرویس...',
  },
  {
    id: 'q_supply',
    topic: 'بازار و تأمین عمده',
    question: 'چگونه از اصالت عرضه کالا مطمئن می‌شوید و چه مشکلاتی با بنکداران دارید؟',
    placeholder: 'مثلاً: تسویه حواله، نوسان قیمت بین سفارش تا تحویل...',
  },
  {
    id: 'q_finance',
    topic: 'مالی و حسابداری',
    question: 'آیا حسابداری با فروشگاه یکپارچه است؟ برای مدیریت چک‌ها، بدهی‌ها و معوقات چه نیازهایی دارید؟',
    placeholder: 'نام نرم‌افزار فعلی (مثل هلو، زرحساب، پارسیان) و کاستی‌های آن...',
  },
  {
    id: 'q_tech',
    topic: 'پذیرش فناوری',
    question: 'تا چه حد با ابزارهای دیجیتال راحت هستید و دوست دارید چه قابلیت تازه‌ای اضافه شود؟',
    placeholder: 'مثلاً: فرمان صوتی، گزارش تلگرام/واتساپ، نمایشگر تبلتی مشتری...',
  },
  {
    id: 'q_privacy',
    topic: 'محرمانگی و دسترسی',
    question: 'چه اطلاعاتی حیاتی است که فقط خودتان ببینید و هر کارمند چه سطح دسترسی لازم دارد؟',
    placeholder: 'مثلاً: مخفی بودن سود خالص، سقف تخفیف مجاز کارمند...',
  },
  {
    id: 'q_differentiation',
    topic: 'تمایز و رقابت',
    question: 'نظر شما درباره کیف دیجیتال طلا یا نمایش AR قطعات چیست؟ مشتریان استقبال می‌کنند؟',
    placeholder: 'ارزیابی عملی در صنف و شهر شما...',
  },
  {
    id: 'q_regulatory',
    topic: 'رگولاتوری و مالیات',
    question: 'از نظر سامانه مودیان، عیار و مقررات اتحادیه چه دغدغه‌هایی دارید؟',
    placeholder: 'مثلاً: ارسال فاکتور، ثبت کد ملی بالای ۱۰ میلیون...',
  },
  {
    id: 'q_pricing',
    topic: 'مدل اشتراک و قیمت',
    question: 'برای این امکانات یکپارچه (دستیار صوتی، کیف دیجیتال، حسابداری) چه مدل اشتراکی مناسب‌تر است؟',
    placeholder: 'ماهانه، سالانه، یا بر اساس تعداد شعبه و تراکنش...',
  },
];

export const DAILY_STORE_CHECKLIST_ITEMS: StoreChecklistItemDef[] = [
  { id: 'open_safe', phase: 'open', title: 'بازگشایی گاوصندوق با حضور ۲ نفر و کنترل پلمپ', hint: 'تطبیق شماره پلمپ با گزارش شب قبل' },
  { id: 'open_scale', phase: 'open', title: 'کالیبراسیون و صفر کردن ترازوی دیجیتال', hint: 'تست با وزنه مرجع استاندارد' },
  { id: 'open_rates', phase: 'open', title: 'بررسی نرخ لحظه‌ای مظنه، ۱۸ عیار و سکه در زربان', hint: 'اطمینان از سبز بودن نشانگر پخش زنده' },
  { id: 'open_showcase', phase: 'open', title: 'چیدمان ویترین و کنترل برچسب‌های QR قطعات', hint: 'ثبت قطعات ارسال‌شده به کارگاه در بخش کارگاه' },
  { id: 'open_alarms', phase: 'open', title: 'تست دوربین، دزدگیر و سیستم اطفاء حریق', hint: 'اطمینان از ضبط فعال DVR/NVR' },
  { id: 'close_drawer', phase: 'close', title: 'بستن مغایرت صندوق نقد، پوز، کارت‌به‌کارت و طلا', hint: 'ثبت در تب مغایرت‌گیری صندوق روزانه' },
  { id: 'close_stock', phase: 'close', title: 'شمارش و تطبیق طلای ویترین و گنجینه با نرم‌افزار', hint: 'ثبت گزارش انبارگردانی روزانه و کنترل کسری' },
  { id: 'close_cheques', phase: 'close', title: 'بازبینی چک‌های صیادی سررسید فردا و بدهی‌های معوق', hint: 'در بخش حسابداری ← چک صیادی و معوقات' },
  { id: 'close_backup', phase: 'close', title: 'تهیه نسخه پشتیبان و بررسی سلامت زنجیره حسابرسی', hint: 'از بخش مودیان و حسابرسی یا هشدارها' },
  { id: 'close_lock', phase: 'close', title: 'انتقال کامل طلا به گاوصندوق، قفل و فعال‌سازی دزدگیر', hint: 'تایید نهایی توسط مدیر شیفت' },
];

export const BUG_SEVERITY_LABELS: Record<BugReportSeverity, string> = {
  critical: 'بحرانی (توقف کار)',
  high: 'مهم',
  medium: 'متوسط',
  low: 'جزئی / پیشنهادی',
};

export const BUG_STATUS_LABELS: Record<BugReportStatus, string> = {
  new: 'جدید',
  triaging: 'در حال بررسی',
  fixed: 'رفع‌شده',
  wontfix: 'خارج از اولویت',
  duplicate: 'تکراری',
};

export const BUG_CATEGORY_LABELS: Record<BugReportCategory, string> = {
  live_rates: 'قیمت لحظه‌ای و ارز',
  accounting: 'فاکتور، حسابداری و چک',
  inventory: 'انبار، انبارگردانی و سریال',
  workshop: 'کارگاه BOM و حواله',
  compliance: 'مودیان، KYC و CSV',
  voice: 'دستیار صوتی (جارویس)',
  showroom: 'ویترین و پردازش تصویر',
  ui_mobile: 'ظاهر، تم و موبایل',
  other: 'سایر موارد',
};

export function validateBugDraft(draft: BugDraftInput): string | null {
  const title = draft.title.trim();
  const description = draft.description.trim();
  if (title.length < 4) {
    return 'لطفاً یک عنوان کوتاه (حداقل ۴ حرف) برای گزارش وارد کنید.';
  }
  if (title.length > 140) {
    return 'عنوان گزارش نباید بیشتر از ۱۴۰ کاراکتر باشد.';
  }
  if (description.length < 8) {
    return 'لطفاً توضیح مختصری (حداقل ۸ حرف) از مشکل یا پیشنهاد بنویسید.';
  }
  if (description.length > 2000) {
    return 'متن توضیحات بیش از حد طولانی است (حداکثر ۲۰۰۰ کاراکتر).';
  }
  return null;
}

export function computePilotChecklistStats(
  results: Record<string, PilotChecklistStatus>,
  totalTests = PILOT_TEST_CASES.length
) {
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  for (const status of Object.values(results)) {
    if (status === 'pass') passed += 1;
    else if (status === 'fail') failed += 1;
    else if (status === 'skip') skipped += 1;
  }
  const completed = passed + failed + skipped;
  const remaining = Math.max(0, totalTests - completed);
  const passRatePct = passed + failed > 0 ? Math.round((passed / (passed + failed)) * 100) : 0;
  const progressPct = totalTests > 0 ? Math.round((completed / totalTests) * 100) : 0;
  return { totalTests, completed, remaining, passed, failed, skipped, passRatePct, progressPct };
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection (=, +, -, @, \t, \r)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",;]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildBugExportCsv(
  rows: Array<{
    ticketCode: string;
    createdAt: string;
    type: string;
    severity: string;
    status: string;
    category: string;
    reporterId: string;
    shopName: string;
    activeSection: string;
    title: string;
    description: string;
    devNote?: string;
  }>
): string {
  const headers = [
    'کد تیکت',
    'زمان ثبت',
    'نوع',
    'شدت',
    'وضعیت',
    'بخش',
    'شناسه گزارشگر',
    'نام فروشگاه',
    'صفحه فعال',
    'عنوان',
    'توضیحات',
    'یادداشت فنی',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.ticketCode,
        r.createdAt,
        r.type,
        r.severity,
        r.status,
        r.category,
        r.reporterId,
        r.shopName,
        r.activeSection,
        r.title,
        r.description,
        r.devNote || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  // UTF-8 BOM for clean Persian rendering in Excel
  return `\uFEFF${lines.join('\n')}`;
}
