import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  Bug,
  Calculator,
  ClipboardCheck,
  FlaskConical,
  Gem,
  Hammer,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Moon,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type {
  AccountingTab,
  ActiveSection,
  ArbitrageExecutionRecord,
  AssayRecord,
  AuditLogEntry,
  AuditModule,
  AutoSaveRule,
  CapturedRuntimeError,
  ChequeRecord,
  Counterparty,
  CustodyHolding,
  CustomerProfile,
  DrawerReconciliation,
  ExpenseRecord,
  GoldCategoryClass,
  InventoryItem,
  InvoiceInput,
  LedgerEntry,
  MarketAlert,
  MarketRates,
  OverdueReceivable,
  PilotChecklistStatus,
  PortfolioPosition,
  ReportPeriod,
  SavedInvoice,
  SellerAccount,
  SerializedPiece,
  ShowroomItem,
  StocktakeAudit,
  StoreChecklistRecord,
  VoiceCommandAction,
  WholesaleContract,
  WorkshopOrder,
  WrittenRequest,
} from './types/gold';
import {
  SEED_ALERTS,
  SEED_ARBITRAGE_LOG,
  SEED_ASSAY_RECORDS,
  SEED_AUDIT_LOG,
  SEED_AUTOSAVE_RULES,
  SEED_CHEQUES,
  SEED_COUNTERPARTIES,
  SEED_CUSTODY,
  SEED_CUSTOMERS,
  SEED_DRAWER_RECONCILIATIONS,
  SEED_ETFS,
  SEED_EXPENSES,
  SEED_HISTORICAL_SERIES,
  SEED_INVENTORY,
  SEED_INVOICES,
  SEED_LEDGER,
  SEED_OVERDUE_ITEMS,
  SEED_PORTFOLIO,
  SEED_RATES,
  SEED_REPORT_SERIES,
  SEED_REQUESTS,
  SEED_SERIALIZED_PIECES,
  SEED_SHOWROOM_ITEMS,
  SEED_STOCKTAKES,
  SEED_VENUES,
  SEED_WHOLESALE_CONTRACTS,
  SEED_WORKSHOP_ORDERS,
} from './data/seedData';
import { calculateCoinBubble, mazanehToGram18, theoreticalGram18 } from './utils/goldMath';
import { canAccessArbitrage } from './utils/goldOps';
import { scanArbitrageOpportunities } from './utils/arbitrageEngine';
import { loadFromStorage, saveToStorage } from './utils/storage';
import { MarketPulseView } from './components/MarketPulseView';
import { ArbitrageView } from './components/ArbitrageView';
import { AccountingView } from './components/AccountingView';
import { AssayLabView } from './components/AssayLabView';
import { PortfolioView } from './components/PortfolioView';
import { AlertsExportView } from './components/AlertsExportView';
import { VoiceAssistantDrawer } from './components/VoiceAssistantDrawer';
import { ShopDisplayBoard } from './components/ShopDisplayBoard';
import { LoginGate, type SubscriptionSnapshot } from './components/LoginGate';
import { AdminSubscriptionsView } from './components/AdminSubscriptionsView';
import { CrmView } from './components/CrmView';
import { StocktakeView } from './components/StocktakeView';
import { FintechToolsView } from './components/FintechToolsView';
import { ShowroomCatalogView } from './components/ShowroomCatalogView';
import { ReportsView } from './components/ReportsView';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { LivePriceTicker, type LiveTickDeltas } from './components/LivePriceTicker';
import { OperationsHubView } from './components/OperationsHubView';
import { ComplianceAndAuditView } from './components/ComplianceAndAuditView';
import { PilotTestingView } from './components/PilotTestingView';
import { BugReportModal, type BugModalPrefill } from './components/BugReportModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { createAuditEntry } from './utils/goldEnterprise';
import { DEFAULT_COLOR_THEME, type ColorThemeId } from './utils/theme';

const ALL_NAV_ITEMS: Array<{
  id: ActiveSection;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  creatorOnly?: boolean;
}> = [
  { id: 'pulse', label: 'پیشخوان و نبض بازار', shortLabel: 'بازار', icon: LayoutDashboard },
  { id: 'showroom', label: 'ویترین تبلتی و آپلود عکس', shortLabel: 'ویترین', icon: Gem },
  { id: 'accounting', label: 'حسابداری، چک و معوقات', shortLabel: 'حسابداری', icon: Calculator },
  { id: 'operations', label: 'کارگاه، سریال و حواله', shortLabel: 'کارگاه', icon: Hammer },
  { id: 'compliance', label: 'مودیان، حسابرسی و رقبا', shortLabel: 'مودیان', icon: ShieldAlert },
  { id: 'reports', label: 'گزارش سود و زیان', shortLabel: 'گزارش', icon: BarChart3 },
  { id: 'crm', label: 'مشتریان و طلای قسطی', shortLabel: 'مشتریان', icon: Users },
  { id: 'stocktake', label: 'انبارگردانی روزانه', shortLabel: 'انبارگردانی', icon: ClipboardCheck },
  { id: 'assay', label: 'ری‌گیری و مبدل عیار', shortLabel: 'ری‌گیری', icon: FlaskConical },
  { id: 'portfolio', label: 'سبد دارایی و صندوق‌ها', shortLabel: 'سبد', icon: Briefcase },
  { id: 'fintech', label: 'امکانات پلتفرم‌ها', shortLabel: 'ابزارها', icon: Sparkles },
  { id: 'alerts', label: 'هشدارها و گزارش', shortLabel: 'هشدارها', icon: Bell },
  { id: 'pilot', label: 'تست میدانی و گزارش باگ', shortLabel: 'باگ‌ها', icon: Bug },
  { id: 'arbitrage', label: 'آربیتراژ آرام و هوشمند', shortLabel: 'آربیتراژ', icon: Scale, creatorOnly: true },
  { id: 'admin', label: 'مدیریت اشتراک‌ها', shortLabel: 'اشتراک‌ها', icon: ShieldCheck, creatorOnly: true },
];

const SESSION_TOKEN_KEY = 'zarban_v3_auth_token';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => loadFromStorage('dark_mode', false));
  const [colorTheme, setColorTheme] = useState<ColorThemeId>(() =>
    loadFromStorage('color_theme', DEFAULT_COLOR_THEME)
  );
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(SESSION_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [currentUser, setCurrentUser] = useState<SellerAccount | null>(null);
  const [currentSub, setCurrentSub] = useState<SubscriptionSnapshot | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() => Boolean(authToken));

  const [activeSection, setActiveSection] = useState<ActiveSection>('pulse');
  const [accountingTab, setAccountingTab] = useState<AccountingTab>('invoice');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [liveSimEnabled, setLiveSimEnabled] = useState(false);
  const [liveStreamEnabled, setLiveStreamEnabled] = useState(true);
  const [streamStatus, setStreamStatus] = useState<'connected' | 'reconnecting' | 'paused'>('reconnecting');
  const [rateDeltas, setRateDeltas] = useState<LiveTickDeltas>({});
  const [lastTickTimeLabel, setLastTickTimeLabel] = useState(() =>
    new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );
  const [isRefreshingLive, setIsRefreshingLive] = useState(false);

  // Core persisted states
  const [rates, setRates] = useState<MarketRates>(() => loadFromStorage('rates', SEED_RATES));
  const [venues, setVenues] = useState(() => SEED_VENUES);
  const [etfs] = useState(() => SEED_ETFS);
  const [history, setHistory] = useState(() => SEED_HISTORICAL_SERIES);

  const [counterparties, setCounterparties] = useState<Counterparty[]>(() =>
    loadFromStorage('counterparties', SEED_COUNTERPARTIES)
  );
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>(() =>
    loadFromStorage('ledger', SEED_LEDGER)
  );
  const [inventory, setInventory] = useState<InventoryItem[]>(() =>
    loadFromStorage('inventory', SEED_INVENTORY)
  );
  const [invoices, setInvoices] = useState<SavedInvoice[]>(() =>
    loadFromStorage('invoices', SEED_INVOICES)
  );
  const [assayRecords, setAssayRecords] = useState<AssayRecord[]>(() =>
    loadFromStorage('assay_records', SEED_ASSAY_RECORDS)
  );
  const [portfolio, setPortfolio] = useState<PortfolioPosition[]>(() =>
    loadFromStorage('portfolio', SEED_PORTFOLIO)
  );
  const [executionLog, setExecutionLog] = useState<ArbitrageExecutionRecord[]>(() =>
    loadFromStorage('arb_log', SEED_ARBITRAGE_LOG)
  );
  const [alerts, setAlerts] = useState<MarketAlert[]>(() => loadFromStorage('alerts', SEED_ALERTS));
  const [customers, setCustomers] = useState<CustomerProfile[]>(() =>
    loadFromStorage('customers', SEED_CUSTOMERS)
  );
  const [custodyHoldings, setCustodyHoldings] = useState<CustodyHolding[]>(() =>
    loadFromStorage('custody_holdings', SEED_CUSTODY)
  );
  const [stocktakeAudits, setStocktakeAudits] = useState<StocktakeAudit[]>(() =>
    loadFromStorage('stocktake_audits', SEED_STOCKTAKES)
  );
  const [writtenRequests, setWrittenRequests] = useState<WrittenRequest[]>(() =>
    loadFromStorage('written_requests', SEED_REQUESTS)
  );
  const [autoSaveRules, setAutoSaveRules] = useState<AutoSaveRule[]>(() =>
    loadFromStorage('autosave_rules', SEED_AUTOSAVE_RULES)
  );
  const [showroomItems, setShowroomItems] = useState<ShowroomItem[]>(() =>
    loadFromStorage('showroom_items', SEED_SHOWROOM_ITEMS)
  );
  const [cheques, setCheques] = useState<ChequeRecord[]>(() =>
    loadFromStorage('cheques', SEED_CHEQUES)
  );
  const [overdueItems, setOverdueItems] = useState<OverdueReceivable[]>(() =>
    loadFromStorage('overdue_items', SEED_OVERDUE_ITEMS)
  );
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(() =>
    loadFromStorage('expenses', SEED_EXPENSES)
  );
  const [workshopOrders, setWorkshopOrders] = useState<WorkshopOrder[]>(() =>
    loadFromStorage('workshop_orders', SEED_WORKSHOP_ORDERS)
  );
  const [serializedPieces, setSerializedPieces] = useState<SerializedPiece[]>(() =>
    loadFromStorage('serialized_pieces', SEED_SERIALIZED_PIECES)
  );
  const [wholesaleContracts, setWholesaleContracts] = useState<WholesaleContract[]>(() =>
    loadFromStorage('wholesale_contracts', SEED_WHOLESALE_CONTRACTS)
  );
  const [drawerRecords, setDrawerRecords] = useState<DrawerReconciliation[]>(() =>
    loadFromStorage('drawer_records', SEED_DRAWER_RECONCILIATIONS)
  );
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(() =>
    loadFromStorage('audit_log', SEED_AUDIT_LOG)
  );
  const [qaResults, setQaResults] = useState<Record<string, PilotChecklistStatus>>(() =>
    loadFromStorage('pilot_qa_results', {})
  );
  const [storeChecklist, setStoreChecklist] = useState<Record<string, StoreChecklistRecord>>(() =>
    loadFromStorage('store_daily_checklist', {})
  );
  const [bugModalOpen, setBugModalOpen] = useState(false);
  const [bugModalPrefill, setBugModalPrefill] = useState<BugModalPrefill | null>(null);
  const [capturedErrors, setCapturedErrors] = useState<CapturedRuntimeError[]>([]);
  const [pilotRefreshKey, setPilotRefreshKey] = useState(0);

  // Shared cross-view tool states (controllable by JARVIS Voice Assistant)
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('monthly');
  const [showroomBudgetMin, setShowroomBudgetMin] = useState<number | null>(null);
  const [showroomBudgetMax, setShowroomBudgetMax] = useState<number | null>(null);
  const [showroomGoldClass, setShowroomGoldClass] = useState<GoldCategoryClass | 'all'>('all');
  const [draftItemTitle, setDraftItemTitle] = useState<string | undefined>(undefined);
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [converterWeight, setConverterWeight] = useState(150);
  const [converterFromPurity, setConverterFromPurity] = useState(705);
  const [converterToPurity, setConverterToPurity] = useState(750);
  const [invoiceDraft, setInvoiceDraft] = useState<InvoiceInput>({
    kind: 'new_jewelry',
    weightGrams: 10,
    purity: 750,
    gram18Price: Math.round(mazanehToGram18(SEED_RATES.mazanehToman)),
    feeMode: 'percent',
    makingFeeValue: 14,
    profitPct: 7,
    vatPct: 10,
    coinQuantity: 1,
    coinUnitPrice: SEED_RATES.coins.emami,
  });

  // Sync Tailwind dark class & color theme palette token
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    saveToStorage('dark_mode', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.dataset.theme = colorTheme;
    saveToStorage('color_theme', colorTheme);
  }, [colorTheme]);

  // Verify existing session token on mount
  useEffect(() => {
    if (!authToken) {
      setAuthChecking(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) {
          if (!cancelled) {
            setAuthToken(null);
            setCurrentUser(null);
            setCurrentSub(null);
            try {
              window.localStorage.removeItem(SESSION_TOKEN_KEY);
            } catch {
              // ignore
            }
          }
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setCurrentUser(data.user);
          setCurrentSub(data.subscription);
        }
      } catch {
        // Keep user on login screen if unreachable
      } finally {
        if (!cancelled) setAuthChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  // Apply incoming real-time market tick with directional flash deltas & chart sync
  const applyIncomingLiveRates = useCallback((incoming: Partial<MarketRates>) => {
    setRates((prev) => {
      const nextRates: MarketRates = {
        ...prev,
        ...incoming,
        coins: {
          ...prev.coins,
          ...(incoming.coins || {}),
        },
      };
      const prevG18 = Math.round(mazanehToGram18(prev.mazanehToman));
      const nextG18 = Math.round(mazanehToGram18(nextRates.mazanehToman));
      const prevG24 = Math.round(prevG18 * (24 / 18));
      const nextG24 = Math.round(nextG18 * (24 / 18));

      setRateDeltas({
        mazaneh: nextRates.mazanehToman - prev.mazanehToman,
        gram18: nextG18 - prevG18,
        gram24: nextG24 - prevG24,
        ounceUsd: Number((nextRates.ounceUsd - prev.ounceUsd).toFixed(2)),
        usd: nextRates.usdToman - prev.usdToman,
        usdt: nextRates.usdtToman - prev.usdtToman,
        emami: nextRates.coins.emami - prev.coins.emami,
        silver: nextRates.silverGramToman - prev.silverGramToman,
      });

      setInvoiceDraft((d) => ({
        ...d,
        gram18Price: nextG18,
      }));

      setLastTickTimeLabel(
        new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );

      if (nextG18 !== prevG18 || nextRates.ounceUsd !== prev.ounceUsd) {
        const theo = theoreticalGram18(nextRates.ounceUsd, nextRates.usdToman);
        setHistory((h) => [
          ...h.slice(-11),
          {
            label: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            gram18: Math.round(nextG18 / 1000),
            intrinsic18: Math.round(theo / 1000),
            bubblePct: Number(calculateCoinBubble('emami', nextRates).bubblePct.toFixed(1)),
          },
        ]);
      }

      return nextRates;
    });
  }, []);

  // Live market rate manual/force refresh
  const fetchLiveMarket = useCallback(
    async (force = false) => {
      setIsRefreshingLive(true);
      try {
        const res = await fetch(`/api/live-market${force ? '?force=1' : ''}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.rates) {
          applyIncomingLiveRates(data.rates);
        }
      } catch {
        // Keep latest verified local rates cleanly
      } finally {
        setIsRefreshingLive(false);
      }
    },
    [applyIncomingLiveRates]
  );

  // Real-time Server-Sent Events (SSE) continuous gold/FX stream
  useEffect(() => {
    if (!liveStreamEnabled) {
      setStreamStatus('paused');
      return;
    }

    let es: EventSource | null = null;
    let fallbackPoll: number | null = null;

    setStreamStatus('reconnecting');
    try {
      es = new EventSource('/api/live-market/stream');
      es.onopen = () => {
        setStreamStatus('connected');
      };
      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data?.rates) {
            setStreamStatus('connected');
            applyIncomingLiveRates(data.rates);
          }
        } catch {
          // ignore malformed tick frame
        }
      };
      es.onerror = () => {
        setStreamStatus('reconnecting');
      };
    } catch {
      fallbackPoll = window.setInterval(() => void fetchLiveMarket(false), 12_000);
    }

    // Immediate initial pull to ensure latest tick on mount
    void fetchLiveMarket(false);

    return () => {
      if (es) es.close();
      if (fallbackPoll !== null) window.clearInterval(fallbackPoll);
    };
  }, [liveStreamEnabled, applyIncomingLiveRates, fetchLiveMarket]);

  const appendAudit = useCallback(
    (module: AuditModule, actionSummary: string) => {
      setAuditLog((prev) => {
        const prevHash = prev[0]?.entryHash ?? 'GENESIS-1405';
        const entry = createAuditEntry({
          prevHash,
          actorName: currentUser?.ownerName || 'اپراتور سامانه',
          actorRole: currentUser?.role || 'seller',
          module,
          actionSummary,
        });
        return [entry, ...prev].slice(0, 200);
      });
    },
    [currentUser]
  );

  // Strict RBAC guard: kick sellers out of creator-only sections
  const isCreator = canAccessArbitrage(currentUser?.role);
  const navItems = useMemo(
    () => ALL_NAV_ITEMS.filter((item) => !item.creatorOnly || isCreator),
    [isCreator]
  );

  useEffect(() => {
    if (!isCreator && (activeSection === 'arbitrage' || activeSection === 'admin')) {
      setActiveSection('pulse');
    }
  }, [isCreator, activeSection]);

  // Reset scroll to top on workspace change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection]);

  // Persist domain records
  useEffect(() => saveToStorage('rates', rates), [rates]);
  useEffect(() => saveToStorage('counterparties', counterparties), [counterparties]);
  useEffect(() => saveToStorage('ledger', ledgerEntries), [ledgerEntries]);
  useEffect(() => saveToStorage('inventory', inventory), [inventory]);
  useEffect(() => saveToStorage('invoices', invoices), [invoices]);
  useEffect(() => saveToStorage('assay_records', assayRecords), [assayRecords]);
  useEffect(() => saveToStorage('portfolio', portfolio), [portfolio]);
  useEffect(() => saveToStorage('arb_log', executionLog), [executionLog]);
  useEffect(() => saveToStorage('alerts', alerts), [alerts]);
  useEffect(() => saveToStorage('customers', customers), [customers]);
  useEffect(() => saveToStorage('custody_holdings', custodyHoldings), [custodyHoldings]);
  useEffect(() => saveToStorage('stocktake_audits', stocktakeAudits), [stocktakeAudits]);
  useEffect(() => saveToStorage('written_requests', writtenRequests), [writtenRequests]);
  useEffect(() => saveToStorage('autosave_rules', autoSaveRules), [autoSaveRules]);
  useEffect(() => saveToStorage('showroom_items', showroomItems), [showroomItems]);
  useEffect(() => saveToStorage('cheques', cheques), [cheques]);
  useEffect(() => saveToStorage('overdue_items', overdueItems), [overdueItems]);
  useEffect(() => saveToStorage('expenses', expenses), [expenses]);
  useEffect(() => saveToStorage('workshop_orders', workshopOrders), [workshopOrders]);
  useEffect(() => saveToStorage('serialized_pieces', serializedPieces), [serializedPieces]);
  useEffect(() => saveToStorage('wholesale_contracts', wholesaleContracts), [wholesaleContracts]);
  useEffect(() => saveToStorage('drawer_records', drawerRecords), [drawerRecords]);
  useEffect(() => saveToStorage('audit_log', auditLog), [auditLog]);
  useEffect(() => saveToStorage('pilot_qa_results', qaResults), [qaResults]);
  useEffect(() => saveToStorage('store_daily_checklist', storeChecklist), [storeChecklist]);

  // Capture unexpected runtime errors globally so sellers can attach them in 1 click
  useEffect(() => {
    const pushErr = (message: string, source?: string) => {
      const cleaned = message.trim().slice(0, 400);
      if (!cleaned) return;
      setCapturedErrors((prev) =>
        [
          {
            id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            message: cleaned,
            source: source?.slice(0, 140),
            section: activeSection,
          },
          ...prev,
        ].slice(0, 15)
      );
    };
    const onError = (e: ErrorEvent) => {
      pushErr(e.message || 'خطای اجرای جاوااسکریپت', e.filename ? `${e.filename}:${e.lineno}` : undefined);
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const msg = e.reason instanceof Error ? e.reason.message : String(e.reason || 'Promise rejection');
      pushErr(msg);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [activeSection]);

  const openBugModal = useCallback((prefill?: BugModalPrefill) => {
    setBugModalPrefill(prefill ?? null);
    setBugModalOpen(true);
  }, []);

  // Optional gentle simulated live market micro-ticks
  useEffect(() => {
    if (!liveSimEnabled) return;
    const timer = window.setInterval(() => {
      setRates((prev) => {
        const delta = Math.round((Math.random() - 0.49) * 180_000);
        const fxDelta = Math.round((Math.random() - 0.49) * 350);
        const ozDelta = Number(((Math.random() - 0.49) * 3.1).toFixed(2));
        const nextMazaneh = Math.max(50_000_000, prev.mazanehToman + delta);
        const nextUsd = Math.max(50_000, prev.usdToman + fxDelta);
        const nextUsdt = Math.max(50_000, prev.usdtToman + fxDelta);
        const nextOunce = Math.max(1500, Number((prev.ounceUsd + ozDelta).toFixed(2)));
        const nextG18 = mazanehToGram18(nextMazaneh);
        const nextTheo = theoreticalGram18(nextOunce, nextUsd);

        setHistory((h) => {
          const nextPoint = {
            label: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            gram18: Math.round(nextG18 / 1000),
            intrinsic18: Math.round(nextTheo / 1000),
            bubblePct: Number(
              calculateCoinBubble('emami', {
                ...prev,
                mazanehToman: nextMazaneh,
                usdToman: nextUsd,
                usdtToman: nextUsdt,
                ounceUsd: nextOunce,
              }).bubblePct.toFixed(1)
            ),
          };
          return [...h.slice(-11), nextPoint];
        });

        return {
          ...prev,
          mazanehToman: nextMazaneh,
          usdToman: nextUsd,
          usdtToman: nextUsdt,
          ounceUsd: nextOunce,
          coins: {
            ...prev.coins,
            emami: Math.max(50_000_000, prev.coins.emami + Math.round(delta * 2.1)),
          },
          updatedAt: new Date().toISOString(),
        };
      });

      setVenues((vs) =>
        vs.map((v) =>
          v.category === 'traditional'
            ? v
            : {
                ...v,
                buyPremiumPct: Number((v.buyPremiumPct + (Math.random() - 0.5) * 0.04).toFixed(2)),
                sellDiscountPct: Number((v.sellDiscountPct + (Math.random() - 0.5) * 0.04).toFixed(2)),
              }
        )
      );
    }, 3500);
    return () => window.clearInterval(timer);
  }, [liveSimEnabled]);

  const opportunities = useMemo(
    () => (isCreator ? scanArbitrageOpportunities(rates, venues, etfs, 100) : []),
    [isCreator, rates, venues, etfs]
  );
  const bestArb = isCreator ? opportunities[0] ?? null : null;
  const emamiBubble = useMemo(() => calculateCoinBubble('emami', rates, 'usd'), [rates]);
  const gram18 = mazanehToGram18(rates.mazanehToman);

  const currentMetrics = useMemo(
    () => ({
      mazaneh: rates.mazanehToman,
      gram18: Math.round(gram18),
      emami_bubble_pct: Number(emamiBubble.bubblePct.toFixed(2)),
      best_arb_pct: bestArb ? Number(bestArb.netProfitPct.toFixed(2)) : 0,
    }),
    [rates.mazanehToman, gram18, emamiBubble.bubblePct, bestArb]
  );

  const triggeredAlertsCount = useMemo(
    () =>
      alerts.filter(
        (al) =>
          (isCreator || al.metric !== 'best_arb_pct') &&
          al.active &&
          (al.operator === 'gte'
            ? currentMetrics[al.metric] >= al.threshold
            : currentMetrics[al.metric] <= al.threshold)
      ).length,
    [alerts, currentMetrics, isCreator]
  );

  const handleLoginSuccess = (token: string, user: SellerAccount, sub: SubscriptionSnapshot) => {
    setAuthToken(token);
    setCurrentUser(user);
    setCurrentSub(sub);
    setActiveSection('pulse');
    setAuditLog((prev) => {
      const prevHash = prev[0]?.entryHash ?? 'GENESIS-1405';
      const entry = createAuditEntry({
        prevHash,
        actorName: user.ownerName,
        actorRole: user.role,
        module: 'امنیت و دسترسی',
        actionSummary: `ورود موفق به حساب ${user.id} (${user.shopName})`,
      });
      return [entry, ...prev].slice(0, 200);
    });
    try {
      window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setCurrentUser(null);
    setCurrentSub(null);
    setActiveSection('pulse');
    try {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
  };

  const handleUpdateRates = (patch: Partial<MarketRates>) => {
    setRates((prev) => {
      const merged = { ...prev, ...patch };
      if (patch.mazanehToman) {
        setInvoiceDraft((d) => ({ ...d, gram18Price: Math.round(mazanehToGram18(patch.mazanehToman!)) }));
      }
      return merged;
    });
    appendAudit('بازار و نرخ', 'به‌روزرسانی دستی نرخ‌های مبنای سامانه توسط کاربر');
  };

  const handleExecuteVoiceAction = (action: VoiceCommandAction) => {
    appendAudit('جارویس صوتی', `اجرای فرمان صوتی: ${action.action}${action.spokenReply ? ` — ${action.spokenReply.slice(0, 70)}` : ''}`);
    const p = action.parameters || {};
    if (p.section) {
      if ((p.section === 'arbitrage' || p.section === 'admin') && !isCreator) {
        setActiveSection('pulse');
      } else {
        setActiveSection(p.section);
      }
    }
    if (p.accountingTab) setAccountingTab(p.accountingTab);

    switch (action.action) {
      case 'set_mazaneh':
        if (p.mazanehToman && p.mazanehToman > 0) {
          handleUpdateRates({ mazanehToman: p.mazanehToman, updatedAt: new Date().toISOString() });
        }
        break;
      case 'set_usd':
        if (p.usdToman && p.usdToman > 0) {
          handleUpdateRates({ usdToman: p.usdToman, updatedAt: new Date().toISOString() });
        }
        break;
      case 'set_ounce':
        if (p.ounceUsd && p.ounceUsd > 0) {
          handleUpdateRates({ ounceUsd: p.ounceUsd, updatedAt: new Date().toISOString() });
        }
        break;
      case 'prefill_invoice':
        setActiveSection('accounting');
        setAccountingTab('invoice');
        setInvoiceDraft((prev) => ({
          ...prev,
          kind: p.invoiceKind ?? prev.kind,
          weightGrams: p.weightGrams ?? prev.weightGrams,
          makingFeeValue: p.makingFeePct ?? prev.makingFeeValue,
          feeMode: p.makingFeePct !== undefined ? 'percent' : prev.feeMode,
          profitPct: p.profitPct ?? prev.profitPct,
          vatPct: p.vatPct ?? prev.vatPct,
          gram18Price: Math.round(gram18),
        }));
        break;
      case 'convert_purity':
        setActiveSection('assay');
        if (p.weightGrams) setConverterWeight(p.weightGrams);
        if (p.fromPurity) setConverterFromPurity(p.fromPurity);
        if (p.toPurity) setConverterToPurity(p.toPurity);
        break;
      case 'add_portfolio':
        setActiveSection('portfolio');
        if (p.weightGrams && p.weightGrams > 0) {
          setPortfolio((prev) => [
            {
              id: `pf_${Date.now()}`,
              title: p.assetTitle || 'دارایی ثبت‌شده با فرمان صوتی',
              assetType: 'abshodeh',
              venueLabel: p.venueLabel || 'ثبت صوتی',
              weightGrams18: p.weightGrams!,
              avgBuyPricePerGram18: Math.round(gram18),
              addedAt: new Date().toLocaleDateString('fa-IR'),
            },
            ...prev,
          ]);
        }
        break;
      case 'filter_ledger':
        setActiveSection('accounting');
        setAccountingTab('ledger');
        if (typeof p.searchQuery === 'string') setLedgerSearch(p.searchQuery);
        break;
      case 'create_written_request':
        setActiveSection('accounting');
        setAccountingTab('requests');
        if (p.requestText && p.requestText.trim()) {
          setWrittenRequests((prev) => [
            {
              id: `req_${Date.now()}`,
              createdAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
              category: p.requestCategory || 'بنکداری',
              text: p.requestText!.trim(),
              source: 'دستیار صوتی',
              status: 'ثبت‌شده',
            },
            ...prev,
          ]);
        }
        break;
      case 'filter_showroom_budget':
        setActiveSection('showroom');
        setShowroomBudgetMin(p.minBudgetToman ?? 0);
        setShowroomBudgetMax(p.maxBudgetToman ?? 5_000_000_000);
        setShowroomGoldClass(p.goldClass ?? 'all');
        break;
      case 'open_reports':
        setActiveSection('reports');
        if (p.reportPeriod) setReportPeriod(p.reportPeriod);
        break;
      case 'open_cheques':
        setActiveSection('accounting');
        setAccountingTab('cheques');
        break;
      case 'show_best_arbitrage':
        if (isCreator) setActiveSection('arbitrage');
        break;
      case 'toggle_display_board':
        setBoardOpen(p.openBoard ?? true);
        break;
      default:
        break;
    }
  };

  // --- Auth & Subscription Lockout Gates ---
  if (authChecking) {
    return (
      <div
        dir="rtl"
        className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#0C0B0A] text-stone-600 dark:text-stone-400 text-sm"
      >
        در حال بررسی اعتبار اشتراک...
      </div>
    );
  }

  if (!currentUser || !authToken || !currentSub) {
    return (
      <LoginGate
        mode="login"
        theme={darkMode ? 'dark' : 'light'}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  if (currentSub.isLocked) {
    return (
      <LoginGate
        mode="locked"
        lockedUser={currentUser}
        lockedSub={currentSub}
        authToken={authToken}
        theme={darkMode ? 'dark' : 'light'}
        onToggleTheme={() => setDarkMode((d) => !d)}
        onLoginSuccess={handleLoginSuccess}
        onRenewalSubmitted={(u, s) => {
          setCurrentUser(u);
          setCurrentSub(s);
        }}
        onLogout={handleLogout}
      />
    );
  }

  const activeNav = navItems.find((n) => n.id === activeSection) ?? navItems[0];

  const voiceContextSummary = {
    mazanehToman: rates.mazanehToman,
    gram18Toman: Math.round(gram18),
    ounceUsd: rates.ounceUsd,
    usdToman: rates.usdToman,
    usdtToman: rates.usdtToman,
    silverGramToman: rates.silverGramToman,
    emamiCoinToman: rates.coins.emami,
    emamiBubblePct: Number(emamiBubble.bubblePct.toFixed(2)),
    customersCount: customers.length,
    writtenRequestsCount: writtenRequests.length,
    showroomItemsCount: showroomItems.length,
    pendingChequesCount: cheques.filter((c) => c.status === 'در جریان').length,
    bouncedChequesCount: cheques.filter((c) => c.status === 'برگشتی').length,
    overdueCount: overdueItems.filter((o) => o.status === 'معوق').length,
    reportPeriod,
    ...(isCreator
      ? {
          bestArbitrage: bestArb
            ? { title: bestArb.title, netProfitPct: Number(bestArb.netProfitPct.toFixed(2)) }
            : null,
        }
      : {}),
    portfolioItems: portfolio.length,
    counterpartiesCount: counterparties.length,
  };

  return (
    <div className="min-h-screen flex zarban-shell text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen w-[264px] shrink-0 flex-col border-l border-slate-200/80 dark:border-slate-800/80 zarban-rail no-print">
        <div className="h-16 px-5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3">
          <img
            src="/src/assets/images/zarban_bullion_emblem_1798381249243.jpg"
            alt="زربان"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-amber-500/40 shrink-0 shadow-sm"
          />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-none">
              زربان
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
              {currentUser.shopName}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="منوی اصلی">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'zarban-nav-active font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'alerts' && triggeredAlertsCount > 0 && (
                  <span className="font-numeric text-xs font-semibold zarban-text-brand">
                    {triggeredAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
            <span className="font-numeric font-semibold text-slate-700 dark:text-slate-300">
              {currentUser.id}
            </span>
            <span>
              {isCreator
                ? 'مدیر کل پلتفرم'
                : `اعتبار: ${currentSub.daysRemaining.toLocaleString('fa-IR')} روز`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl zarban-btn-primary px-4 py-2.5 text-sm font-medium"
          >
            <Mic className="w-4 h-4" />
            جارویس صوتی زربان
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج / تعویض حساب
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex bg-slate-950/50" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[82vw] h-full zarban-rail p-4 flex flex-col gap-4 border-l border-slate-200 dark:border-slate-800 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">زربان</div>
                <div className="text-[11px] text-slate-500">{currentUser.id} · {currentUser.shopName}</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="بستن منو"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1 flex-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-lg px-3.5 py-3 text-sm font-medium ${
                      active
                        ? 'zarban-nav-active'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-300"
            >
              <LogOut className="w-4 h-4" />
              خروج / تعویض حساب
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Header */}
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800/80 zarban-header backdrop-blur-md px-4 md:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منو"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="lg:hidden text-base font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              زربان
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap truncate">
              {activeNav.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeSwitcher value={colorTheme} darkMode={darkMode} onChange={setColorTheme} />
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label={darkMode ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => openBugModal()}
              aria-label="گزارش سریع باگ"
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/90 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 px-2.5 sm:px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <Bug className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">گزارش باگ</span>
              {capturedErrors.length > 0 && (
                <span className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-rose-600 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg zarban-btn-primary px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Mic className="w-4 h-4" />
              <span>جارویس</span>
            </button>
          </div>
        </header>

        {/* Persistent Real-Time Streaming Gold & FX Ticker Bar */}
        <LivePriceTicker
          rates={rates}
          deltas={rateDeltas}
          streamStatus={streamStatus}
          lastTickTimeLabel={lastTickTimeLabel}
          isRefreshing={isRefreshingLive}
          onToggleStream={() => setLiveStreamEnabled((v) => !v)}
          onForceRefresh={() => {
            void fetchLiveMarket(true);
            appendAudit('بازار و نرخ', 'استعلام فوری نرخ زنده بازار طلا و ارز توسط کاربر');
          }}
        />

        {/* Active Workspace Viewport */}
        <main className="flex-1 p-4 md:p-6 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          <ErrorBoundary
            key={activeSection}
            sectionLabel={activeNav.label}
            onGoHome={() => setActiveSection('pulse')}
            onReportCrash={(msg) =>
              openBugModal({
                type: 'auto_error',
                severity: 'critical',
                title: `کرش صفحه در بخش ${activeNav.label}`,
                description: `هنگام کار با بخش «${activeNav.label}» خطای فنی زیر رخ داد: ${msg}`,
              })
            }
          >
          {activeSection === 'pulse' && (
            <MarketPulseView
              rates={rates}
              onUpdateRates={handleUpdateRates}
              venues={venues}
              etfs={etfs}
              history={history}
              liveSimEnabled={liveSimEnabled}
              onToggleLiveSim={() => setLiveSimEnabled((v) => !v)}
              bestArb={bestArb}
              canViewArbitrage={isCreator}
              isRefreshingLive={isRefreshingLive}
              onRefreshLive={() => void fetchLiveMarket(true)}
              onNavigate={setActiveSection}
              onOpenBoard={() => setBoardOpen(true)}
            />
          )}

          {activeSection === 'showroom' && (
            <ShowroomCatalogView
              items={showroomItems}
              rates={rates}
              initialBudgetMin={showroomBudgetMin}
              initialBudgetMax={showroomBudgetMax}
              initialGoldClass={showroomGoldClass}
              onUpdateItems={setShowroomItems}
              onSendToInvoice={(draft, titleStr) => {
                setInvoiceDraft((prev) => ({
                  ...prev,
                  ...draft,
                  gram18Price: Math.round(gram18),
                }));
                setDraftItemTitle(titleStr);
                setAccountingTab('invoice');
                setActiveSection('accounting');
              }}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              period={reportPeriod}
              onChangePeriod={setReportPeriod}
              baseSeries={SEED_REPORT_SERIES}
              invoices={invoices}
              expenses={expenses}
              onUpdateExpenses={setExpenses}
            />
          )}

          {activeSection === 'crm' && (
            <CrmView
              customers={customers}
              gram18Price={Math.round(gram18)}
              onUpdateCustomers={setCustomers}
            />
          )}

          {activeSection === 'stocktake' && (
            <StocktakeView
              inventory={inventory}
              custodyHoldings={custodyHoldings}
              audits={stocktakeAudits}
              gram18Price={Math.round(gram18)}
              operatorName={currentUser.ownerName}
              onUpdateCustody={setCustodyHoldings}
              onAddAudit={(audit) => setStocktakeAudits((prev) => [audit, ...prev])}
            />
          )}

          {activeSection === 'arbitrage' && isCreator && (
            <ArbitrageView
              opportunities={opportunities}
              executionLog={executionLog}
              onRecordExecution={(rec) => setExecutionLog((prev) => [rec, ...prev])}
              onUpdateExecutionStatus={(id, status) =>
                setExecutionLog((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
              }
              onDeleteExecution={(id) => setExecutionLog((prev) => prev.filter((r) => r.id !== id))}
            />
          )}

          {activeSection === 'admin' && isCreator && (
            <AdminSubscriptionsView authToken={authToken} />
          )}

          {activeSection === 'accounting' && (
            <AccountingView
              activeTab={accountingTab}
              onChangeTab={setAccountingTab}
              rates={rates}
              counterparties={counterparties}
              ledgerEntries={ledgerEntries}
              inventory={inventory}
              invoices={invoices}
              invoiceDraft={invoiceDraft}
              onUpdateInvoiceDraft={(patch) => setInvoiceDraft((prev) => ({ ...prev, ...patch }))}
              onSaveInvoice={(inv) => {
                setInvoices((prev) => [inv, ...prev]);
                appendAudit('فاکتور و حسابداری', `ثبت فاکتور رسمی شماره ${inv.invoiceNumber} برای ${inv.customerName}`);
              }}
              onDeleteInvoice={(id) => {
                setInvoices((prev) => prev.filter((i) => i.id !== id));
                appendAudit('فاکتور و حسابداری', `حذف فاکتور شناسه ${id}`);
              }}
              onAddLedgerEntry={(entry) => setLedgerEntries((prev) => [entry, ...prev])}
              onAddCounterparty={(cp) => setCounterparties((prev) => [...prev, cp])}
              onAddInventoryItem={(item) => setInventory((prev) => [item, ...prev])}
              onDeleteInventoryItem={(id) => setInventory((prev) => prev.filter((i) => i.id !== id))}
              ledgerSearch={ledgerSearch}
              onLedgerSearchChange={setLedgerSearch}
              writtenRequests={writtenRequests}
              onAddWrittenRequest={(req) => setWrittenRequests((prev) => [req, ...prev])}
              onUpdateWrittenRequestStatus={(id, status) =>
                setWrittenRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
              }
              onDeleteWrittenRequest={(id) =>
                setWrittenRequests((prev) => prev.filter((r) => r.id !== id))
              }
              cheques={cheques}
              overdueItems={overdueItems}
              onUpdateCheques={setCheques}
              onUpdateOverdueItems={setOverdueItems}
              draftItemTitle={draftItemTitle}
            />
          )}

          {activeSection === 'operations' && (
            <OperationsHubView
              rates={rates}
              operatorName={currentUser.ownerName}
              workshopOrders={workshopOrders}
              onUpdateWorkshopOrders={setWorkshopOrders}
              serializedPieces={serializedPieces}
              onUpdateSerializedPieces={setSerializedPieces}
              wholesaleContracts={wholesaleContracts}
              onUpdateWholesaleContracts={setWholesaleContracts}
              drawerRecords={drawerRecords}
              onAddDrawerRecord={(rec) => setDrawerRecords((prev) => [rec, ...prev])}
              onLogAudit={(mod, summary) => appendAudit(mod, summary)}
            />
          )}

          {activeSection === 'compliance' && (
            <ComplianceAndAuditView
              invoices={invoices}
              customers={customers}
              auditLog={auditLog}
              onImportInventory={(items) => setInventory((prev) => [...items, ...prev])}
              onLogAudit={(mod, summary) => appendAudit(mod, summary)}
            />
          )}

          {activeSection === 'assay' && (
            <AssayLabView
              rates={rates}
              records={assayRecords}
              onAddRecord={(rec) => setAssayRecords((prev) => [rec, ...prev])}
              onDeleteRecord={(id) => setAssayRecords((prev) => prev.filter((r) => r.id !== id))}
              converterWeight={converterWeight}
              converterFromPurity={converterFromPurity}
              converterToPurity={converterToPurity}
              onUpdateConverter={(patch) => {
                if (patch.weight !== undefined) setConverterWeight(patch.weight);
                if (patch.fromPurity !== undefined) setConverterFromPurity(patch.fromPurity);
                if (patch.toPurity !== undefined) setConverterToPurity(patch.toPurity);
              }}
            />
          )}

          {activeSection === 'portfolio' && (
            <PortfolioView
              rates={rates}
              positions={portfolio}
              onAddPosition={(pos) => setPortfolio((prev) => [pos, ...prev])}
              onDeletePosition={(id) => setPortfolio((prev) => prev.filter((p) => p.id !== id))}
            />
          )}

          {activeSection === 'fintech' && (
            <FintechToolsView
              rates={rates}
              autoSaveRules={autoSaveRules}
              onUpdateAutoSaveRules={setAutoSaveRules}
            />
          )}

          {activeSection === 'alerts' && (
            <AlertsExportView
              alerts={alerts}
              onAddAlert={(al) => setAlerts((prev) => [al, ...prev])}
              onToggleAlert={(id) =>
                setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a)))
              }
              onDeleteAlert={(id) => setAlerts((prev) => prev.filter((a) => a.id !== id))}
              currentMetrics={currentMetrics}
              inventory={inventory}
              ledgerEntries={ledgerEntries}
              invoices={invoices}
              customers={customers}
              stocktakeAudits={stocktakeAudits}
              executionLog={executionLog}
              canViewArbitrage={isCreator}
              fullBackupPayload={{
                rates,
                counterparties,
                ledgerEntries,
                inventory,
                invoices,
                customers,
                custodyHoldings,
                stocktakeAudits,
                writtenRequests,
                autoSaveRules,
                showroomItems,
                cheques,
                overdueItems,
                expenses,
                assayRecords,
                portfolio,
                ...(isCreator ? { executionLog } : {}),
                alerts: isCreator ? alerts : alerts.filter((a) => a.metric !== 'best_arb_pct'),
              }}
            />
          )}

          {activeSection === 'pilot' && (
            <PilotTestingView
              authToken={authToken}
              isCreator={isCreator}
              operatorName={currentUser.ownerName}
              qaResults={qaResults}
              onUpdateQaResults={setQaResults}
              storeChecklist={storeChecklist}
              onUpdateStoreChecklist={setStoreChecklist}
              reportsRefreshKey={pilotRefreshKey}
              onNavigate={setActiveSection}
              onOpenBugModal={openBugModal}
              onLogAudit={(mod, summary) => appendAudit(mod, summary)}
            />
          )}
          </ErrorBoundary>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-slate-200/80 dark:border-slate-800/80 zarban-header backdrop-blur-md grid grid-cols-5 no-print"
          aria-label="ناوبری موبایل"
        >
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active
                    ? 'zarban-text-brand'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Voice Assistant Drawer */}
      <VoiceAssistantDrawer
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        contextSummary={voiceContextSummary}
        userRole={currentUser.role}
        authToken={authToken}
        onExecuteAction={handleExecuteVoiceAction}
      />

      {/* Quick In-App Bug Report Modal */}
      <BugReportModal
        open={bugModalOpen}
        onClose={() => setBugModalOpen(false)}
        authToken={authToken}
        activeSection={activeSection}
        activeSectionLabel={activeNav.label}
        streamStatus={streamStatus}
        capturedErrors={capturedErrors}
        prefill={bugModalPrefill}
        onSubmitted={(report) => {
          setPilotRefreshKey((k) => k + 1);
          appendAudit('امنیت و دسترسی', `ثبت گزارش تست/باگ ${report.ticketCode}: ${report.title}`);
        }}
      />

      {/* Fullscreen Shop Display Board */}
      <ShopDisplayBoard open={boardOpen} onClose={() => setBoardOpen(false)} rates={rates} />
    </div>
  );
}
