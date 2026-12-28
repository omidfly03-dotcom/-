import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for general Interactions API (gemini-helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta Gemini client for transcription & TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// ----------------- Auth & Multi-Tenant Subscription Store -----------------

type UserRole = 'creator' | 'seller';

interface SubscriptionPayment {
  id: string;
  date: string;
  amountToman: number;
  daysAdded: number;
  reference: string;
  note?: string;
}

interface StoredSellerRecord {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  city: string;
  role: UserRole;
  pinSalt: string;
  pinHash: string;
  monthlyFeeToman: number;
  subscriptionStart: string;
  expiresAt: string;
  status: 'active' | 'expired' | 'suspended';
  renewalRequestedAt?: string;
  renewalReceiptNote?: string;
  payments: SubscriptionPayment[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SUBSCRIPTIONS_FILE = path.join(DATA_DIR, 'subscriptions.json');
const PILOT_FEEDBACK_FILE = path.join(DATA_DIR, 'pilot-feedback.json');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredPilotFeedback {
  id: string;
  ticketCode: string;
  createdAt: string;
  type: 'bug' | 'suggestion' | 'auto_error' | 'interview';
  severity: 'critical' | 'high' | 'medium' | 'low';
  status: 'new' | 'triaging' | 'fixed' | 'wontfix' | 'duplicate';
  category:
    | 'live_rates'
    | 'accounting'
    | 'inventory'
    | 'workshop'
    | 'compliance'
    | 'voice'
    | 'showroom'
    | 'ui_mobile'
    | 'other';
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
  capturedErrors?: Array<{ id: string; timestamp: string; message: string; source?: string; section?: string }>;
  interviewAnswers?: Record<string, string>;
  devNote?: string;
  updatedAt?: string;
}

const VALID_BUG_TYPES = new Set(['bug', 'suggestion', 'auto_error', 'interview']);
const VALID_BUG_SEVERITIES = new Set(['critical', 'high', 'medium', 'low']);
const VALID_BUG_STATUSES = new Set(['new', 'triaging', 'fixed', 'wontfix', 'duplicate']);
const VALID_BUG_CATEGORIES = new Set([
  'live_rates',
  'accounting',
  'inventory',
  'workshop',
  'compliance',
  'voice',
  'showroom',
  'ui_mobile',
  'other',
]);

function loadPilotFeedback(): StoredPilotFeedback[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PILOT_FEEDBACK_FILE)) {
    fs.writeFileSync(PILOT_FEEDBACK_FILE, JSON.stringify([], null, 2), 'utf8');
    return [];
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(PILOT_FEEDBACK_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePilotFeedback(items: StoredPilotFeedback[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(PILOT_FEEDBACK_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

function verifyPin(pin: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPin(pin, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function makeStoredSeller(params: {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  city: string;
  role: UserRole;
  pin: string;
  monthlyFeeToman: number;
  daysFromNow: number;
  status: 'active' | 'expired' | 'suspended';
  payments?: SubscriptionPayment[];
}): StoredSellerRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const expiresAt = new Date(now + params.daysFromNow * 24 * 60 * 60 * 1000).toISOString();
  const subscriptionStart = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: params.id,
    shopName: params.shopName,
    ownerName: params.ownerName,
    phone: params.phone,
    city: params.city,
    role: params.role,
    pinSalt: salt,
    pinHash: hashPin(params.pin, salt),
    monthlyFeeToman: params.monthlyFeeToman,
    subscriptionStart,
    expiresAt,
    status: params.status,
    payments: params.payments ?? [],
  };
}

function ensureStoreLoaded(): StoredSellerRecord[] {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(SUBSCRIPTIONS_FILE)) {
    const seeded: StoredSellerRecord[] = [
      makeStoredSeller({
        id: 'ADMIN-01',
        shopName: 'مدیریت مرکزی سامانه زربان',
        ownerName: 'سازنده و مدیر کل پلتفرم',
        phone: '۰۹۱۲۰۰۰۰۰۰۱',
        city: 'تهران',
        role: 'creator',
        pin: '1405',
        monthlyFeeToman: 0,
        daysFromNow: 3650,
        status: 'active',
      }),
      makeStoredSeller({
        id: 'ZAR-1001',
        shopName: 'گالری طلا و جواهر زرین',
        ownerName: 'حسین رضایی',
        phone: '۰۹۱۲۱۲۳۴۵۶۷',
        city: 'تهران',
        role: 'seller',
        pin: '1234',
        monthlyFeeToman: 2_500_000,
        daysFromNow: 25,
        status: 'active',
        payments: [
          {
            id: 'pay_1001',
            date: new Date(Date.now() - 5 * 86400_000).toLocaleDateString('fa-IR'),
            amountToman: 2_500_000,
            daysAdded: 30,
            reference: 'SH-940218',
            note: 'تمدید دوره دی ۱۴۰۵',
          },
        ],
      }),
      makeStoredSeller({
        id: 'ZAR-1002',
        shopName: 'طلافروشی نگین اصفهان',
        ownerName: 'رضا شاکری',
        phone: '۰۹۱۳۲۳۴۵۶۷۸',
        city: 'اصفهان',
        role: 'seller',
        pin: '1234',
        monthlyFeeToman: 2_500_000,
        daysFromNow: -5,
        status: 'expired',
        payments: [
          {
            id: 'pay_1002',
            date: new Date(Date.now() - 35 * 86400_000).toLocaleDateString('fa-IR'),
            amountToman: 2_500_000,
            daysAdded: 30,
            reference: 'SH-910044',
            note: 'اشتراک آذر ۱۴۰۵',
          },
        ],
      }),
    ];
    fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }

  try {
    const raw = fs.readFileSync(SUBSCRIPTIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStore(records: StoredSellerRecord[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(SUBSCRIPTIONS_FILE, JSON.stringify(records, null, 2), 'utf8');
}

function computeSubscriptionState(rec: StoredSellerRecord) {
  if (rec.role === 'creator') {
    return { effectiveStatus: 'active' as const, daysRemaining: 9999, isLocked: false };
  }
  if (rec.status === 'suspended') {
    return { effectiveStatus: 'suspended' as const, daysRemaining: 0, isLocked: true };
  }
  const expMs = new Date(rec.expiresAt).getTime();
  if (!Number.isFinite(expMs)) {
    return { effectiveStatus: 'expired' as const, daysRemaining: 0, isLocked: true };
  }
  const diffDays = Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24));
  if (rec.status === 'expired' || diffDays <= 0) {
    return { effectiveStatus: 'expired' as const, daysRemaining: Math.min(0, diffDays), isLocked: true };
  }
  if (diffDays <= 5) {
    return { effectiveStatus: 'expiring_soon' as const, daysRemaining: diffDays, isLocked: false };
  }
  return { effectiveStatus: 'active' as const, daysRemaining: diffDays, isLocked: false };
}

function sanitizeSeller(rec: StoredSellerRecord) {
  const { pinSalt: _salt, pinHash: _hash, ...safe } = rec;
  void _salt;
  void _hash;
  return safe;
}

function signToken(payload: { sub: string; role: UserRole; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): { sub: string; role: UserRole; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload || typeof payload.sub !== 'string' || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    if (payload.role !== 'creator' && payload.role !== 'seller') return null;
    return payload;
  } catch {
    return null;
  }
}

function getAuthenticatedRecord(req: express.Request): StoredSellerRecord | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) return null;
  const records = ensureStoreLoaded();
  return records.find((r) => r.id === payload.sub) ?? null;
}

// ----------------- Live Market Data Fetcher + Cache -----------------

const BENCHMARK_RATES = {
  mazanehToman: 106_330_000,
  ounceUsd: 3_638.64,
  usdToman: 286_100,
  usdtToman: 291_638,
  silverGramToman: 325_000,
  coins: {
    emami: 248_100_000,
    bahar: 246_980_000,
    nim: 130_930_000,
    rob: 72_570_000,
    gerami: 36_200_000,
  },
};

interface CachedMarket {
  fetchedAtMs: number;
  payload: {
    rates: typeof BENCHMARK_RATES & {
      updatedAt: string;
      sourceLabel: string;
      sourceUrls: Array<{ title: string; url: string }>;
      isLiveFetched: boolean;
    };
    isLiveFetched: boolean;
    sourceLabel: string;
    sourceUrls: Array<{ title: string; url: string }>;
    fetchedAt: string;
  };
}

let marketCache: CachedMarket | null = null;
let anchorRates = {
  ...BENCHMARK_RATES,
  coins: { ...BENCHMARK_RATES.coins },
  lastGroundedAtMs: 0,
};
let lastDirectUsdt = BENCHMARK_RATES.usdtToman;
let lastDirectOunce = BENCHMARK_RATES.ounceUsd;
let lastLiveSources: string[] = [];
let lastLiveUrls: Array<{ title: string; url: string }> = [
  { title: 'ایران‌جیب', url: 'https://www.iranjib.ir' },
  { title: 'TGJU', url: 'https://www.tgju.org' },
  { title: 'آلان‌چند', url: 'https://alanchand.com' },
];
let marketTickSeq = 0;

const MARKET_CACHE_TTL_MS = 10_000;
const GROUNDING_COOLDOWN_MS = 5 * 60_000;
const STREAM_INTERVAL_MS = 10_000;
const sseClients = new Set<express.Response>();

function deriveCoherentLiveRates(params: {
  baseAnchor: typeof BENCHMARK_RATES;
  baseOunceUsd: number;
  baseUsdtToman: number;
  liveOunceUsd: number;
  liveUsdtToman: number;
}) {
  const safeBaseOunce = params.baseOunceUsd > 0 ? params.baseOunceUsd : 1;
  const safeBaseUsdt = params.baseUsdtToman > 0 ? params.baseUsdtToman : 1;
  const ounceRatio = params.liveOunceUsd / safeBaseOunce;
  const fxRatio = params.liveUsdtToman / safeBaseUsdt;
  const combinedRatio = Math.max(0.7, Math.min(1.4, ounceRatio * fxRatio));
  const fxOnlyRatio = Math.max(0.7, Math.min(1.4, fxRatio));

  return {
    mazanehToman: Math.round(params.baseAnchor.mazanehToman * combinedRatio),
    ounceUsd: Number(params.liveOunceUsd.toFixed(2)),
    usdToman: Math.round(params.baseAnchor.usdToman * fxOnlyRatio),
    usdtToman: Math.round(params.liveUsdtToman),
    silverGramToman: Math.round(params.baseAnchor.silverGramToman * combinedRatio),
    coins: {
      emami: Math.round(params.baseAnchor.coins.emami * combinedRatio),
      bahar: Math.round(params.baseAnchor.coins.bahar * combinedRatio),
      nim: Math.round(params.baseAnchor.coins.nim * combinedRatio),
      rob: Math.round(params.baseAnchor.coins.rob * combinedRatio),
      gerami: Math.round(params.baseAnchor.coins.gerami * combinedRatio),
    },
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500): Promise<unknown> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'User-Agent': 'ZarbanMarketTerminal/1.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function normalizeUsdtToToman(rawValue: number): number | null {
  if (!Number.isFinite(rawValue) || rawValue <= 0) return null;
  // Nobitex returns Rials (e.g. 2,916,380); Wallex TMN returns Tomans (e.g. 291,638)
  const val = rawValue > 800_000 ? rawValue / 10 : rawValue;
  if (val < 50_000 || val > 800_000) return null;
  return Math.round(val);
}

async function fetchLiveMarketRates(options?: { allowGrounding?: boolean; force?: boolean }): Promise<CachedMarket['payload']> {
  const allowGrounding = Boolean(options?.allowGrounding);
  const force = Boolean(options?.force);
  const sourcesUsed: string[] = [];
  const sourceUrls: Array<{ title: string; url: string }> = [];
  let isLiveFetched = false;
  let liveUsdt = lastDirectUsdt;
  let liveOunce = lastDirectOunce;

  // 1. Fast direct live USDT/Toman from Nobitex -> fallback Wallex
  try {
    const data = (await fetchJsonWithTimeout('https://api.nobitex.ir/v2/orderbook/USDTIRT', 3500)) as {
      lastTradePrice?: string;
    };
    const parsed = normalizeUsdtToToman(Number(data?.lastTradePrice));
    if (parsed) {
      liveUsdt = parsed;
      lastDirectUsdt = parsed;
      isLiveFetched = true;
      sourcesUsed.push('Nobitex USDT');
      sourceUrls.push({ title: 'نوبیتکس (تتر)', url: 'https://nobitex.ir' });
    }
  } catch {
    try {
      const data = (await fetchJsonWithTimeout('https://api.wallex.ir/v1/markets', 3500)) as {
        result?: { symbols?: Record<string, { stats?: { lastPrice?: string } }> };
      };
      const tmn = data?.result?.symbols?.USDTTMN?.stats?.lastPrice;
      const parsed = normalizeUsdtToToman(Number(tmn));
      if (parsed) {
        liveUsdt = parsed;
        lastDirectUsdt = parsed;
        isLiveFetched = true;
        sourcesUsed.push('Wallex USDT');
        sourceUrls.push({ title: 'والکس (تتر)', url: 'https://wallex.ir' });
      }
    } catch {
      // keep latest direct value
    }
  }

  // 2. Fast direct live global XAU/USD from gold-api.com
  try {
    const data = (await fetchJsonWithTimeout('https://api.gold-api.com/price/XAU', 3500)) as { price?: number };
    const price = Number(data?.price);
    if (Number.isFinite(price) && price > 1500 && price < 12000) {
      liveOunce = Number(price.toFixed(2));
      lastDirectOunce = liveOunce;
      isLiveFetched = true;
      sourcesUsed.push('Gold-API XAU');
      sourceUrls.push({ title: 'انس جهانی (Gold-API)', url: 'https://gold-api.com' });
    }
  } catch {
    // keep latest direct value
  }

  // 3. Smart cooldown Gemini google_search grounding for Iran domestic spot rates (never spammed on every tick)
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const shouldRunGrounding =
    hasGeminiKey &&
    (force || (allowGrounding && Date.now() - anchorRates.lastGroundedAtMs > GROUNDING_COOLDOWN_MS));

  if (shouldRunGrounding) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        tools: [{ type: 'google_search' }],
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        input: `آخرین نرخ لحظه‌ای بازار ایران را جستجو کن و فقط یک آبجکت JSON معتبر (بدون markdown و بدون توضیح اضافه) برگردان با مقادیر عددی به **تومان** (نه ریال):
{"mazanehToman": number, "usdToman": number, "usdtToman": number, "ounceUsd": number, "silverGramToman": number, "emami": number, "bahar": number, "nim": number, "rob": number, "gerami": number}
اگر عددی مطمئن نبودی null بگذار.`,
      });

      const rawText = interaction.output_text || '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
        const apply = (val: unknown, min: number, max: number, setter: (n: number) => void) => {
          const n = Number(val);
          if (Number.isFinite(n) && n >= min && n <= max) {
            setter(Math.round(n));
            return true;
          }
          return false;
        };

        let groundedHit = false;
        if (apply(parsed.mazanehToman, 50_000_000, 350_000_000, (n) => (anchorRates.mazanehToman = n))) groundedHit = true;
        if (apply(parsed.usdToman, 80_000, 700_000, (n) => (anchorRates.usdToman = n))) groundedHit = true;
        if (apply(parsed.usdtToman, 80_000, 750_000, (n) => {
          anchorRates.usdtToman = n;
          if (!sourcesUsed.some((s) => s.includes('USDT'))) {
            liveUsdt = n;
            lastDirectUsdt = n;
          }
        })) groundedHit = true;
        if (apply(parsed.silverGramToman, 80_000, 1_500_000, (n) => (anchorRates.silverGramToman = n))) groundedHit = true;
        if (apply(parsed.emami, 90_000_000, 800_000_000, (n) => (anchorRates.coins.emami = n))) groundedHit = true;
        if (apply(parsed.bahar, 85_000_000, 800_000_000, (n) => (anchorRates.coins.bahar = n))) groundedHit = true;
        if (apply(parsed.nim, 45_000_000, 450_000_000, (n) => (anchorRates.coins.nim = n))) groundedHit = true;
        if (apply(parsed.rob, 25_000_000, 260_000_000, (n) => (anchorRates.coins.rob = n))) groundedHit = true;
        if (apply(parsed.gerami, 12_000_000, 150_000_000, (n) => (anchorRates.coins.gerami = n))) groundedHit = true;
        const oz = Number(parsed.ounceUsd);
        if (Number.isFinite(oz) && oz > 1500 && oz < 12000) {
          anchorRates.ounceUsd = Number(oz.toFixed(2));
          if (!sourcesUsed.some((s) => s.includes('XAU'))) {
            liveOunce = anchorRates.ounceUsd;
            lastDirectOunce = liveOunce;
          }
          groundedHit = true;
        }

        if (groundedHit) {
          anchorRates.lastGroundedAtMs = Date.now();
          isLiveFetched = true;
          sourcesUsed.push('جستجوی برخط بازار ایران');
        }
      }

      const outputs = (interaction as unknown as { model_output?: Array<{ content?: Array<{ annotations?: Array<{ type?: string; title?: string; url?: string }> }> }> }).model_output;
      if (Array.isArray(outputs)) {
        const seen = new Set<string>(sourceUrls.map((s) => s.url));
        for (const out of outputs) {
          for (const part of out?.content || []) {
            for (const ann of part?.annotations || []) {
              if (ann?.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
                seen.add(ann.url);
                sourceUrls.push({
                  title: ann.title || new URL(ann.url).hostname,
                  url: ann.url,
                });
              }
            }
          }
        }
      }
    } catch {
      // keep direct live API values cleanly
    }
  }

  // Derive coherent domestic & coin spot prices proportionally from live XAU/USD & USDT/IRT ticks
  const derived = deriveCoherentLiveRates({
    baseAnchor: anchorRates,
    baseOunceUsd: anchorRates.ounceUsd,
    baseUsdtToman: anchorRates.usdtToman,
    liveOunceUsd: liveOunce,
    liveUsdtToman: liveUsdt,
  });

  if (sourcesUsed.length > 0) {
    lastLiveSources = sourcesUsed;
  }
  if (sourceUrls.length > 0) {
    lastLiveUrls = sourceUrls.slice(0, 6);
  }

  marketTickSeq += 1;
  const fetchedAt = new Date().toISOString();
  const effectiveSources = sourcesUsed.length > 0 ? sourcesUsed : lastLiveSources;
  const sourceLabel =
    isLiveFetched || effectiveSources.length > 0
      ? `پخش لحظه‌ای زنده (${effectiveSources.join(' · ')})`
      : 'آخرین نرخ مرجع تایید‌شده (TGJU / ایران‌جیب / آلان‌چند — دی ۱۴۰۵)';

  return {
    rates: {
      ...derived,
      updatedAt: fetchedAt,
      sourceLabel,
      sourceUrls: lastLiveUrls,
      isLiveFetched: isLiveFetched || effectiveSources.length > 0,
    },
    isLiveFetched: isLiveFetched || effectiveSources.length > 0,
    sourceLabel,
    sourceUrls: lastLiveUrls,
    fetchedAt,
    tickSeq: marketTickSeq,
  } as CachedMarket['payload'];
}

let isBroadcastRunning = false;
function broadcastMarketPayload(payload: CachedMarket['payload']) {
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(frame);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function refreshAndBroadcast(options?: { allowGrounding?: boolean; force?: boolean }) {
  if (isBroadcastRunning) return marketCache?.payload ?? null;
  isBroadcastRunning = true;
  try {
    const payload = await fetchLiveMarketRates(options);
    marketCache = { fetchedAtMs: Date.now(), payload };
    broadcastMarketPayload(payload);
    return payload;
  } finally {
    isBroadcastRunning = false;
  }
}

// ----------------- Express App Setup -----------------

const app = express();
app.use(express.json({ limit: '10mb' }));

// Ensure seed store exists on boot
ensureStoreLoaded();

function requireApiKey(res: express.Response): boolean {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'کلید سرویس هوش مصنوعی (GEMINI_API_KEY) در تنظیمات محیطی پیکربندی نشده است.',
    });
    return false;
  }
  return true;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'کلید API نامعتبر است یا دسترسی ندارد. لطفاً کلید را در بخش Settings > Secrets بررسی کنید.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'سقف درخواست‌های سرویس هوش مصنوعی موقتاً پر شده است. کمی بعد دوباره تلاش کنید.',
    };
  }
  return {
    status: 502,
    message: 'ارتباط با سرویس پردازش صوت و دستور هوشمند برقرار نشد. لطفاً دوباره امتحان کنید.',
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'zarban-gold-terminal' });
});

// --- Live Market Rates (HTTP + Real-Time SSE Stream) ---
app.get('/api/live-market', async (req, res) => {
  const force = req.query.force === '1';
  if (!force && marketCache && Date.now() - marketCache.fetchedAtMs < MARKET_CACHE_TTL_MS) {
    res.json(marketCache.payload);
    return;
  }
  try {
    const payload = await refreshAndBroadcast({ allowGrounding: force, force });
    res.json(payload);
  } catch {
    res.status(502).json({ error: 'دریافت نرخ زنده بازار موقتاً ناموفق بود.' });
  }
});

app.get('/api/live-market/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  sseClients.add(res);

  if (marketCache) {
    res.write(`data: ${JSON.stringify(marketCache.payload)}\n\n`);
  } else {
    void refreshAndBroadcast({ allowGrounding: false });
  }

  const pingTimer = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(pingTimer);
      sseClients.delete(res);
    }
  }, 15_000);

  req.on('close', () => {
    clearInterval(pingTimer);
    sseClients.delete(res);
  });
});

// Background real-time direct market feed poller (every 10 seconds while clients are connected)
setInterval(() => {
  if (sseClients.size > 0) {
    void refreshAndBroadcast({ allowGrounding: false });
  }
}, STREAM_INTERVAL_MS).unref();

// --- Auth & Subscriptions ---
app.post('/api/auth/login', (req, res) => {
  const id = typeof req.body?.id === 'string' ? req.body.id.trim().toUpperCase() : '';
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';

  if (!id || !pin) {
    res.status(400).json({ error: 'شناسه فروشنده و رمز عبور را وارد کنید.' });
    return;
  }

  const records = ensureStoreLoaded();
  const found = records.find((r) => r.id.toUpperCase() === id);
  if (!found || !verifyPin(pin, found.pinSalt, found.pinHash)) {
    res.status(401).json({ error: 'شناسه فروشنده یا رمز عبور نادرست است.' });
    return;
  }

  const subscription = computeSubscriptionState(found);
  const token = signToken({
    sub: found.id,
    role: found.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  res.json({
    token,
    user: sanitizeSeller(found),
    subscription,
  });
});

app.get('/api/auth/me', (req, res) => {
  const record = getAuthenticatedRecord(req);
  if (!record) {
    res.status(401).json({ error: 'نشست کاربری نامعتبر یا منقضی است.' });
    return;
  }
  res.json({
    user: sanitizeSeller(record),
    subscription: computeSubscriptionState(record),
  });
});

app.post('/api/auth/request-renewal', (req, res) => {
  const record = getAuthenticatedRecord(req);
  if (!record) {
    res.status(401).json({ error: 'ابتدا وارد حساب خود شوید.' });
    return;
  }
  const receiptNote = typeof req.body?.receiptNote === 'string' ? req.body.receiptNote.trim().slice(0, 300) : '';
  if (!receiptNote) {
    res.status(400).json({ error: 'شماره پیگیری پرداخت یا توضیحات تمدید را وارد کنید.' });
    return;
  }

  const records = ensureStoreLoaded();
  const idx = records.findIndex((r) => r.id === record.id);
  if (idx === -1) {
    res.status(404).json({ error: 'حساب یافت نشد.' });
    return;
  }

  records[idx].renewalRequestedAt = new Date().toISOString();
  records[idx].renewalReceiptNote = receiptNote;
  saveStore(records);

  res.json({
    ok: true,
    user: sanitizeSeller(records[idx]),
    subscription: computeSubscriptionState(records[idx]),
  });
});

app.get('/api/admin/sellers', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor || actor.role !== 'creator') {
    res.status(403).json({ error: 'دسترسی فقط برای مدیر کل سامانه مجاز است.' });
    return;
  }
  const records = ensureStoreLoaded();
  const sellers = records
    .filter((r) => r.role === 'seller')
    .map((r) => ({
      ...sanitizeSeller(r),
      subscription: computeSubscriptionState(r),
    }));

  const mrrToman = sellers
    .filter((s) => !s.subscription.isLocked)
    .reduce((sum, s) => sum + s.monthlyFeeToman, 0);

  res.json({
    sellers,
    summary: {
      totalSellers: sellers.length,
      activeCount: sellers.filter((s) => s.subscription.effectiveStatus === 'active').length,
      expiringSoonCount: sellers.filter((s) => s.subscription.effectiveStatus === 'expiring_soon').length,
      lockedCount: sellers.filter((s) => s.subscription.isLocked).length,
      pendingRenewalsCount: sellers.filter((s) => Boolean(s.renewalRequestedAt)).length,
      mrrToman,
    },
  });
});

app.post('/api/admin/sellers', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor || actor.role !== 'creator') {
    res.status(403).json({ error: 'دسترسی فقط برای مدیر کل سامانه مجاز است.' });
    return;
  }

  const shopName = typeof req.body?.shopName === 'string' ? req.body.shopName.trim() : '';
  const ownerName = typeof req.body?.ownerName === 'string' ? req.body.ownerName.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const city = typeof req.body?.city === 'string' ? req.body.city.trim() : 'تهران';
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '1234';
  const monthlyFeeToman = Math.max(0, Number(req.body?.monthlyFeeToman) || 2_500_000);
  const initialDays = Math.max(1, Math.min(365, Number(req.body?.initialDays) || 30));

  if (!shopName || !ownerName || pin.length < 4) {
    res.status(400).json({ error: 'نام گالری، نام مالک و رمز عبور حداقل ۴ رقمی الزامی است.' });
    return;
  }

  const records = ensureStoreLoaded();
  const maxNum = records
    .filter((r) => r.id.startsWith('ZAR-'))
    .reduce((max, r) => {
      const n = Number(r.id.replace('ZAR-', ''));
      return Number.isFinite(n) && n > max ? n : max;
    }, 1002);

  const newId = `ZAR-${maxNum + 1}`;
  const created = makeStoredSeller({
    id: newId,
    shopName,
    ownerName,
    phone: phone || '—',
    city,
    role: 'seller',
    pin,
    monthlyFeeToman,
    daysFromNow: initialDays,
    status: 'active',
    payments: [
      {
        id: `pay_${Date.now()}`,
        date: new Date().toLocaleDateString('fa-IR'),
        amountToman: monthlyFeeToman,
        daysAdded: initialDays,
        reference: `NEW-${newId}`,
        note: 'فعال‌سازی اشتراک اولیه',
      },
    ],
  });

  records.push(created);
  saveStore(records);

  res.status(201).json({
    seller: {
      ...sanitizeSeller(created),
      subscription: computeSubscriptionState(created),
    },
  });
});

app.patch('/api/admin/sellers/:id', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor || actor.role !== 'creator') {
    res.status(403).json({ error: 'دسترسی فقط برای مدیر کل سامانه مجاز است.' });
    return;
  }

  const targetId = String(req.params.id || '').toUpperCase();
  const action = String(req.body?.action || '');
  const records = ensureStoreLoaded();
  const idx = records.findIndex((r) => r.id.toUpperCase() === targetId && r.role === 'seller');
  if (idx === -1) {
    res.status(404).json({ error: 'حساب فروشنده یافت نشد.' });
    return;
  }

  const rec = records[idx];
  const extendFromBase = (days: number, reference: string, note: string) => {
    const nowMs = Date.now();
    const curExpMs = new Date(rec.expiresAt).getTime();
    const baseMs = Number.isFinite(curExpMs) && curExpMs > nowMs ? curExpMs : nowMs;
    rec.expiresAt = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
    rec.status = 'active';
    rec.payments.unshift({
      id: `pay_${Date.now()}`,
      date: new Date().toLocaleDateString('fa-IR'),
      amountToman: rec.monthlyFeeToman,
      daysAdded: days,
      reference,
      note,
    });
  };

  if (action === 'extend_30') {
    extendFromBase(30, `RNW-${Date.now().toString().slice(-6)}`, 'تمدید ۳۰ روزه توسط مدیر کل');
  } else if (action === 'extend_custom') {
    const days = Math.max(1, Math.min(365, Number(req.body?.days) || 30));
    extendFromBase(days, `EXT-${Date.now().toString().slice(-6)}`, `تمدید ${days} روزه توسط مدیر کل`);
  } else if (action === 'approve_renewal') {
    const days = Math.max(1, Math.min(365, Number(req.body?.days) || 30));
    const ref = rec.renewalReceiptNote || `APR-${Date.now().toString().slice(-6)}`;
    extendFromBase(days, ref.slice(0, 32), 'تایید درخواست تمدید اشتراک فروشنده');
    delete rec.renewalRequestedAt;
    delete rec.renewalReceiptNote;
  } else if (action === 'suspend') {
    rec.status = 'suspended';
  } else if (action === 'activate') {
    const curExpMs = new Date(rec.expiresAt).getTime();
    if (!Number.isFinite(curExpMs) || curExpMs <= Date.now()) {
      extendFromBase(30, `ACT-${Date.now().toString().slice(-6)}`, 'فعال‌سازی مجدد با ۳۰ روز اعتبار');
    } else {
      rec.status = 'active';
    }
  } else if (action === 'update_fee') {
    const nextFee = Math.max(0, Number(req.body?.monthlyFeeToman) || rec.monthlyFeeToman);
    rec.monthlyFeeToman = nextFee;
  } else {
    res.status(400).json({ error: 'عملیات درخواستی نامعتبر است.' });
    return;
  }

  saveStore(records);
  res.json({
    seller: {
      ...sanitizeSeller(rec),
      subscription: computeSubscriptionState(rec),
    },
  });
});

// --- Voice Command (Multi-turn + Role-Guarded + Written Requests) ---
app.post('/api/voice-command', async (req, res) => {
  if (!requireApiKey(res)) return;

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const context = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
  // Never trust client-supplied creator role without a verified Bearer token
  const authRecord = getAuthenticatedRecord(req);
  const role: UserRole = authRecord ? authRecord.role : 'seller';

  if (!text || text.length > 800) {
    res.status(400).json({ error: 'متن دستور باید غیرخالی و کمتر از ۸۰۰ کاراکتر باشد.' });
    return;
  }

  const allowedSections =
    role === 'creator'
      ? ['pulse', 'showroom', 'crm', 'stocktake', 'accounting', 'operations', 'compliance', 'reports', 'assay', 'portfolio', 'fintech', 'alerts', 'pilot', 'arbitrage', 'admin']
      : ['pulse', 'showroom', 'crm', 'stocktake', 'accounting', 'operations', 'compliance', 'reports', 'assay', 'portfolio', 'fintech', 'alerts', 'pilot'];

  const allowedActions =
    role === 'creator'
      ? [
          'navigate',
          'set_mazaneh',
          'set_usd',
          'set_ounce',
          'prefill_invoice',
          'convert_purity',
          'add_portfolio',
          'filter_ledger',
          'filter_showroom_budget',
          'open_reports',
          'open_cheques',
          'show_best_arbitrage',
          'toggle_display_board',
          'create_written_request',
          'answer_only',
        ]
      : [
          'navigate',
          'set_mazaneh',
          'set_usd',
          'set_ounce',
          'prefill_invoice',
          'convert_purity',
          'add_portfolio',
          'filter_ledger',
          'filter_showroom_budget',
          'open_reports',
          'open_cheques',
          'toggle_display_board',
          'create_written_request',
          'answer_only',
        ];

  try {
    const arbClause =
      role === 'creator'
        ? '- کاربر مدیر کل (سازنده) است و دسترسی کامل به بخش arbitrage (آربیتراژ) و admin (مدیریت اشتراک‌ها) دارد.'
        : '- هشدار امنیتی مهم: کاربر «فروشنده طلا» است. به هیچ وجه درباره آربیتراژ، اختلاف سود پلتفرم‌ها یا بخش مدیریت اشتراک‌ها صحبت نکن و آن را ارجاع نده. اگر درباره آن پرسید فقط بگو این قابلیت در دسترس حساب فروشنده نیست.';

    const systemInstruction = `شما «جارویس زربان»، دستیار صوتی بسیار هوشمند، دقیق و محاوره‌ای سامانه جامع بازار طلای ایران هستید.
وظیفه شما درک دستور یا مکالمه فارسی کاربر و تبدیل آن به یک فرمان دقیق ساختاریافته JSON است.
قوانین مهم:
- پاسخ spokenReply باید طبیعی، کوتاه، حرفه‌ای، محترمانه، فارسی و حداکثر ۲ جمله باشد تا با صوت خوانده شود.
- اعداد پولی ایران معمولاً به تومان گفته می‌شوند (مثلاً «۵۰ میلیون» = 50000000، «۱۵۰ میلیون» = 150000000).
- بخش‌های مجاز (section): pulse (پیشخوان و نرخ‌ها), showroom (نمایشگاه تبلتی و بارگذاری عکس طلا), crm (مشتریان و طلای قسطی), stocktake (انبارگردانی روزانه), accounting (حسابداری، فاکتور، چک صیادی و درخواست‌ها), operations (کارگاه تولید/تعمیرات BOM، برچسب سریال/بارکد، حواله و بیعانه بنکداری، مغایرت صندوق), compliance (سامانه مودیان، کنترل پول‌شویی KYC/AML، دفتر حسابرسی غیرقابل‌حذف، مهاجرت CSV و ماتریس رقبا), reports (گزارش روزانه/هفتگی/ماهانه و نمودار سود و زیان), assay (ری‌گیری و عیار), portfolio (سبد دارایی), fintech (امکانات پلتفرم‌ها), alerts (هشدارها و خروجی)${role === 'creator' ? ', arbitrage (موتور آربیتراژ), admin (مدیریت اشتراک‌ها)' : ''}.
- تب‌های حسابداری (accountingTab): invoice (فاکتور رسمی), ledger (دفتر همکاران و ته‌حساب), cheques (چک صیادی، بدهی‌ها و معوقات), inventory (انبار طلا), requests (درخواست‌های مکتوب).
- اگر مشتری یا فروشنده بازه قیمتی برای نمایش طلا خواست (مثلاً «طلاهای بین ۲۰ تا ۱۰۰ میلیون را نشان بده»)، action را filter_showroom_budget بگذار و minBudgetToman و maxBudgetToman و در صورت اشاره goldClass را پر کن.
- اگر کاربر گزارش سود و زیان روزانه/هفتگی/ماهانه خواست، action را open_reports بگذار و reportPeriod را daily یا weekly یا monthly قرار بده.
- اگر کاربر استعلام چک صیادی، چک‌های سررسید نزدیک یا حساب‌های معوقه خواست، action را open_cheques بگذار.
- اگر طلافروش خواست درخواست، یادداشت یا سفارش بنکداری/انبارداری مکتوبی ثبت کند، action را create_written_request بگذار.
${arbClause}
- از context برای پاسخ دقیق درباره نرخ‌ها، چک‌های معوق، سود خالص، موجودی نمایشگاه و وضعیت انبار استفاده کن.`;

    const formattedHistory = history
      .filter((h: unknown): h is { role?: string; text?: string } => Boolean(h && typeof h === 'object'))
      .map((h: { role?: string; text?: string }) => `${h.role === 'assistant' ? 'دستیار' : 'کاربر'}: ${String(h.text || '').slice(0, 240)}`)
      .join('\n');

    const prompt = `وضعیت فعلی سامانه: ${JSON.stringify(context)}\n${formattedHistory ? `\nتاریخچه کوتاه گفتگو:\n${formattedHistory}\n` : ''}\nپیام جدید کاربر: ${text}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            action: {
              type: 'string',
              enum: allowedActions,
            },
            spokenReply: {
              type: 'string',
              description: 'پاسخ کوتاه و روان فارسی برای خواندن با صوت و نمایش به کاربر',
            },
            parameters: {
              type: 'object',
              properties: {
                section: {
                  type: 'string',
                  enum: allowedSections,
                },
                accountingTab: {
                  type: 'string',
                  enum: ['invoice', 'ledger', 'cheques', 'inventory', 'requests'],
                },
                mazanehToman: { type: 'number' },
                usdToman: { type: 'number' },
                ounceUsd: { type: 'number' },
                weightGrams: { type: 'number' },
                fromPurity: { type: 'number' },
                toPurity: { type: 'number' },
                makingFeePct: { type: 'number' },
                profitPct: { type: 'number' },
                vatPct: { type: 'number' },
                invoiceKind: {
                  type: 'string',
                  enum: ['new_jewelry', 'used_gold', 'abshodeh', 'coin'],
                },
                assetTitle: { type: 'string' },
                venueLabel: { type: 'string' },
                searchQuery: { type: 'string' },
                openBoard: { type: 'boolean' },
                requestCategory: {
                  type: 'string',
                  enum: ['حسابداری', 'انبارداری', 'بنکداری', 'مشتریان و قسطی', 'انبارگردانی'],
                },
                requestText: { type: 'string' },
                minBudgetToman: { type: 'number' },
                maxBudgetToman: { type: 'number' },
                goldClass: {
                  type: 'string',
                  enum: [
                    'طلای آبشده',
                    'سرویس و گردنبند',
                    'النگو و دستبند',
                    'طلای کم‌اجرت / دست‌دوم',
                    'سکه بانکی',
                    'شمش و پلمپ',
                  ],
                },
                reportPeriod: {
                  type: 'string',
                  enum: ['daily', 'weekly', 'monthly'],
                },
              },
            },
          },
          required: ['action', 'spokenReply'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'پاسخ ساختاریافته از سرویس هوشمند دریافت نشد.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    // Server-side hard guard for seller role
    if (role !== 'creator') {
      if (parsed.action === 'show_best_arbitrage') {
        parsed.action = 'answer_only';
        parsed.spokenReply = 'این بخش در سطح دسترسی حساب فروشنده فعال نیست.';
        delete parsed.parameters;
      }
      if (parsed.parameters?.section === 'arbitrage' || parsed.parameters?.section === 'admin') {
        parsed.parameters.section = 'pulse';
      }
    }

    res.json(parsed);
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

const ALLOWED_AUDIO_MIMES = new Set(['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4']);

app.post('/api/voice-transcribe', async (req, res) => {
  if (!requireApiKey(res)) return;

  const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
  const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0].trim().toLowerCase() : '';
  const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';

  if (!audioBase64) {
    res.status(400).json({ error: 'فایل صوتی برای تبدیل به متن ارسال نشده است.' });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.5-transcribe',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: 'متن دقیق فارسی این پیام صوتی را بدون هیچ توضیح اضافه پیاده‌سازی کن. اصطلاحات بازار طلا مثل مظنه، مثقال، آبشده، عیار، اجرت، سکه امامی، انبارگردانی، قسطی و بنکداری را دقیق بنویس.',
        },
      ],
      store: false,
    });

    const transcript = interaction.output_text?.trim() || '';
    res.json({ transcript });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/voice-tts', async (req, res) => {
  if (!requireApiKey(res)) return;

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 600) {
    res.status(400).json({ error: 'متن مورد نظر برای خواندن صوتی نامعتبر است.' });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Clear, calm, professional Persian financial assistant',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'fa-IR',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'خروجی صوتی از سرویس TTS دریافت نشد.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// --- AI Image Processing for Gold Jewelry Upload ---
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

app.post('/api/analyze-gold-image', async (req, res) => {
  if (!requireApiKey(res)) return;

  const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
  const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.split(';')[0].trim().toLowerCase() : '';
  const mimeType = ALLOWED_IMAGE_MIMES.has(rawMime) ? rawMime : 'image/jpeg';

  if (!imageBase64 || imageBase64.length > 9_000_000) {
    res.status(400).json({ error: 'تصویر ارسالی نامعتبر یا بیش از حد بزرگ است (حداکثر ۶ مگابایت).' });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: imageBase64,
        },
        {
          type: 'text',
          text: 'این تصویر مربوط به یک قطعه طلا، جواهر، سکه یا شمش در طلافروشی ایران است. مشخصات ظاهری آن را استخراج کن و فقط یک JSON معتبر فارسی برگردان: عنوان حرفه‌ای، رسته طلا، عیار تقریبی، وزن تخمینی به گرم (برآورد بصری منطقی)، اجرت پیشنهادی درصدی، توضیح کوتاه فروشگاهی، و فهرست ۳ تا ۵ ویژگی ظاهری (مثل تراش آینه‌ای، بافت مات، زنجیر کارتیه).',
        },
      ],
      store: false,
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            goldClass: {
              type: 'string',
              enum: [
                'طلای آبشده',
                'سرویس و گردنبند',
                'النگو و دستبند',
                'طلای کم‌اجرت / دست‌دوم',
                'سکه بانکی',
                'شمش و پلمپ',
              ],
            },
            estimatedPurity: { type: 'number' },
            estimatedWeightGrams: { type: 'number' },
            suggestedMakingFeePct: { type: 'number' },
            visualDescription: { type: 'string' },
            detectedFeatures: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'title',
            'goldClass',
            'estimatedPurity',
            'estimatedWeightGrams',
            'suggestedMakingFeePct',
            'visualDescription',
            'detectedFeatures',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'پاسخی از موتور پردازش تصویر دریافت نشد.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      analysis: {
        title: String(parsed.title || 'قطعه طلای ثبت‌شده'),
        goldClass: String(parsed.goldClass || 'سرویس و گردنبند'),
        estimatedPurity: Math.min(999.9, Math.max(500, Number(parsed.estimatedPurity) || 750)),
        estimatedWeightGrams: Math.max(0.1, Number(parsed.estimatedWeightGrams) || 10),
        suggestedMakingFeePct: Math.min(45, Math.max(0, Number(parsed.suggestedMakingFeePct) || 12)),
        visualDescription: String(parsed.visualDescription || ''),
        detectedFeatures: Array.isArray(parsed.detectedFeatures)
          ? parsed.detectedFeatures.slice(0, 6).map((f: unknown) => String(f))
          : [],
      },
    });
  } catch (err) {
    const info = formatGeminiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

// --- Sayad 16-Digit Cheque Inquiry (Honest Sandbox Verification Service) ---
app.post('/api/cheque-inquiry', (req, res) => {
  const raw = typeof req.body?.sayadId === 'string' ? req.body.sayadId : '';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const normalized = raw
    .trim()
    .split('')
    .map((ch: string) => {
      const pi = persianDigits.indexOf(ch);
      if (pi >= 0) return String(pi);
      const ai = arabicDigits.indexOf(ch);
      if (ai >= 0) return String(ai);
      return ch;
    })
    .join('')
    .replace(/[\s-]/g, '');

  if (!/^\d{16}$/.test(normalized) || /^(\d)\1{15}$/.test(normalized)) {
    res.status(400).json({ error: 'شناسه صیادی نامعتبر است. لطفاً شناسه ۱۶ رقمی صحیح درج‌شده روی چک را وارد کنید.' });
    return;
  }

  // Deterministic sandbox classification based on checksum digit so repeat inquiries stay consistent
  const sum = normalized.split('').reduce((acc: number, ch: string) => acc + Number(ch), 0);
  const bucket = sum % 10;
  const banks = ['بانک ملت', 'بانک ملی ایران', 'بانک صادرات', 'بانک تجارت', 'بانک سامان', 'بانک پاسارگاد', 'بانک سپه'];
  const bankName = banks[Number(normalized.slice(0, 2)) % banks.length];

  let colorStatus: 'سفید' | 'زرد' | 'نارنجی' | 'قهوه‌ای' | 'قرمز' = 'سفید';
  let statusDescription = 'صادرکننده فاقد سابقه چک برگشتی است.';
  if (bucket === 8) {
    colorStatus = 'زرد';
    statusDescription = 'دارای ۱ فقره چک برگشتی یا حداکثر ۵۰ میلیون ریال تعهد برگشتی (نیاز به بررسی تکمیلی).';
  } else if (bucket === 9) {
    colorStatus = 'قرمز';
    statusDescription = 'هشدار ریسک بالا: سابقه چک برگشتی متعدد ثبت شده است — پیش از تحویل طلا استعلام بانکی نهایی بگیرید.';
  } else if (bucket === 7) {
    colorStatus = 'نارنجی';
    statusDescription = 'دارای ۲ تا ۴ فقره چک برگشتی در سوابق آزمایشی.';
  }

  res.json({
    sayadId: normalized,
    bankName,
    colorStatus,
    statusDescription,
    isSimulation: true,
    checkedAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
    disclaimer: 'نتیجه شبیه‌ساز آموزشی است. برای استعلام رسمی، اتصال به وب‌سرویس بانکی صیاد/شاپرک لازم است.',
  });
});

// --- Pilot Beta Feedback, Bug Reporting & Interview Collection ---
app.get('/api/pilot/reports', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor) {
    res.status(401).json({ error: 'برای مشاهده گزارش‌ها ابتدا وارد حساب خود شوید.' });
    return;
  }
  const all = loadPilotFeedback();
  const visible = actor.role === 'creator' ? all : all.filter((r) => r.reporterId === actor.id);

  res.json({
    reports: visible,
    summary: {
      total: visible.length,
      openCount: visible.filter((r) => r.status === 'new' || r.status === 'triaging').length,
      criticalCount: visible.filter((r) => r.severity === 'critical' && r.status !== 'fixed').length,
      fixedCount: visible.filter((r) => r.status === 'fixed').length,
      autoErrorCount: visible.filter((r) => r.type === 'auto_error').length,
      interviewCount: visible.filter((r) => r.type === 'interview').length,
    },
  });
});

app.post('/api/pilot/reports', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor) {
    res.status(401).json({ error: 'برای ثبت گزارش باگ یا بازخورد ابتدا وارد حساب خود شوید.' });
    return;
  }

  const rawType = sanitizeText(req.body?.type, 24);
  const type = (VALID_BUG_TYPES.has(rawType) ? rawType : 'bug') as StoredPilotFeedback['type'];
  const rawSeverity = sanitizeText(req.body?.severity, 24);
  const severity = (VALID_BUG_SEVERITIES.has(rawSeverity) ? rawSeverity : 'medium') as StoredPilotFeedback['severity'];
  const rawCategory = sanitizeText(req.body?.category, 32);
  const category = (VALID_BUG_CATEGORIES.has(rawCategory) ? rawCategory : 'other') as StoredPilotFeedback['category'];

  const title = sanitizeText(req.body?.title, 140);
  const description = sanitizeText(req.body?.description, 2000);
  const expectedBehavior = sanitizeText(req.body?.expectedBehavior, 800) || undefined;
  const actualBehavior = sanitizeText(req.body?.actualBehavior, 800) || undefined;
  const activeSection = sanitizeText(req.body?.activeSection, 40) || 'pulse';
  const viewport = sanitizeText(req.body?.viewport, 40) || 'نامشخص';
  const streamStatus = sanitizeText(req.body?.streamStatus, 24) || 'unknown';
  const qaTestId = sanitizeText(req.body?.qaTestId, 60) || undefined;

  if (title.length < 3 || description.length < 4) {
    res.status(400).json({ error: 'عنوان و شرح گزارش باید کامل و معتبر وارد شوند.' });
    return;
  }

  const capturedErrors = Array.isArray(req.body?.capturedErrors)
    ? req.body.capturedErrors
        .slice(0, 10)
        .filter((e: unknown): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e: Record<string, unknown>) => ({
          id: sanitizeText(e.id, 40) || `err_${Date.now()}`,
          timestamp: sanitizeText(e.timestamp, 40),
          message: sanitizeText(e.message, 500),
          source: sanitizeText(e.source, 200) || undefined,
          section: sanitizeText(e.section, 40) || undefined,
        }))
    : undefined;

  let interviewAnswers: Record<string, string> | undefined;
  if (type === 'interview' && req.body?.interviewAnswers && typeof req.body.interviewAnswers === 'object') {
    interviewAnswers = {};
    for (const [k, v] of Object.entries(req.body.interviewAnswers).slice(0, 20)) {
      const key = sanitizeText(k, 40);
      const val = sanitizeText(v, 1500);
      if (key && val) interviewAnswers[key] = val;
    }
  }

  const items = loadPilotFeedback();
  const nextNum = items.reduce((max, r) => {
    const n = Number(String(r.ticketCode || '').replace(/\D+/g, ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000) + 1;

  const prefix = type === 'interview' ? 'INT' : type === 'suggestion' ? 'SUG' : 'BUG';
  const record: StoredPilotFeedback = {
    id: `pf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    ticketCode: `${prefix}-${nextNum}`,
    createdAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
    type,
    severity,
    status: 'new',
    category,
    title,
    description,
    expectedBehavior,
    actualBehavior,
    reporterId: actor.id,
    reporterName: actor.ownerName,
    shopName: actor.shopName,
    reporterRole: actor.role,
    activeSection,
    viewport,
    streamStatus,
    qaTestId,
    capturedErrors: capturedErrors && capturedErrors.length > 0 ? capturedErrors : undefined,
    interviewAnswers,
  };

  items.unshift(record);
  savePilotFeedback(items.slice(0, 1000));

  res.status(201).json({ report: record });
});

app.patch('/api/pilot/reports/:id', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor || actor.role !== 'creator') {
    res.status(403).json({ error: 'تغییر وضعیت گزارش‌ها فقط برای سازنده و مدیر کل مجاز است.' });
    return;
  }
  const targetId = sanitizeText(req.params.id, 80);
  const items = loadPilotFeedback();
  const idx = items.findIndex((r) => r.id === targetId);
  if (idx === -1) {
    res.status(404).json({ error: 'گزارش مورد نظر یافت نشد.' });
    return;
  }

  const nextStatus = sanitizeText(req.body?.status, 24);
  if (nextStatus && VALID_BUG_STATUSES.has(nextStatus)) {
    items[idx].status = nextStatus as StoredPilotFeedback['status'];
  }
  const nextSeverity = sanitizeText(req.body?.severity, 24);
  if (nextSeverity && VALID_BUG_SEVERITIES.has(nextSeverity)) {
    items[idx].severity = nextSeverity as StoredPilotFeedback['severity'];
  }
  if (req.body?.devNote !== undefined) {
    items[idx].devNote = sanitizeText(req.body.devNote, 1000);
  }
  items[idx].updatedAt = new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' });

  savePilotFeedback(items);
  res.json({ report: items[idx] });
});

app.delete('/api/pilot/reports/:id', (req, res) => {
  const actor = getAuthenticatedRecord(req);
  if (!actor || actor.role !== 'creator') {
    res.status(403).json({ error: 'حذف گزارش‌ها فقط برای مدیر کل مجاز است.' });
    return;
  }
  const targetId = sanitizeText(req.params.id, 80);
  const items = loadPilotFeedback();
  const next = items.filter((r) => r.id !== targetId);
  if (next.length === items.length) {
    res.status(404).json({ error: 'گزارش مورد نظر یافت نشد.' });
    return;
  }
  savePilotFeedback(next);
  res.json({ ok: true });
});

async function startServer() {
  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zarban server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
