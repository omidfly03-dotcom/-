import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, Printer, Trash2 } from 'lucide-react';
import type {
  AccountingTab,
  ChequeRecord,
  Counterparty,
  InventoryItem,
  InvoiceInput,
  InvoiceKind,
  LedgerEntry,
  MarketRates,
  OverdueReceivable,
  SavedInvoice,
  WrittenRequest,
} from '../types/gold';
import {
  calculateDualBalances,
  calculateInvoice,
  equivalent750,
  formatNumericLtr,
  formatToman,
  mazanehToGram18,
} from '../utils/goldMath';
import {
  calculateExactInvoice,
  verifyDoubleEntryTrialBalance,
} from '../utils/accountingPrecision';
import { ChequesAndDebtsPanel } from './ChequesAndDebtsPanel';

interface AccountingViewProps {
  activeTab: AccountingTab;
  onChangeTab: (tab: AccountingTab) => void;
  rates: MarketRates;
  counterparties: Counterparty[];
  ledgerEntries: LedgerEntry[];
  inventory: InventoryItem[];
  invoices: SavedInvoice[];
  invoiceDraft: InvoiceInput;
  onUpdateInvoiceDraft: (patch: Partial<InvoiceInput>) => void;
  onSaveInvoice: (invoice: SavedInvoice) => void;
  onDeleteInvoice: (id: string) => void;
  onAddLedgerEntry: (entry: LedgerEntry) => void;
  onAddCounterparty: (cp: Counterparty) => void;
  onAddInventoryItem: (item: InventoryItem) => void;
  onDeleteInventoryItem: (id: string) => void;
  ledgerSearch: string;
  onLedgerSearchChange: (q: string) => void;
  writtenRequests: WrittenRequest[];
  onAddWrittenRequest: (req: WrittenRequest) => void;
  onUpdateWrittenRequestStatus: (id: string, status: WrittenRequest['status']) => void;
  onDeleteWrittenRequest: (id: string) => void;
  cheques: ChequeRecord[];
  overdueItems: OverdueReceivable[];
  onUpdateCheques: (items: ChequeRecord[]) => void;
  onUpdateOverdueItems: (items: OverdueReceivable[]) => void;
  draftItemTitle?: string;
}

const INVOICE_KIND_LABELS: Record<InvoiceKind, string> = {
  new_jewelry: 'مصنوعات نو',
  used_gold: 'طلای دست‌دوم',
  abshodeh: 'طلای آبشده',
  coin: 'سکه',
};

export function AccountingView({
  activeTab,
  onChangeTab,
  rates,
  counterparties,
  ledgerEntries,
  inventory,
  invoices,
  invoiceDraft,
  onUpdateInvoiceDraft,
  onSaveInvoice,
  onDeleteInvoice,
  onAddLedgerEntry,
  onAddCounterparty,
  onAddInventoryItem,
  onDeleteInventoryItem,
  ledgerSearch,
  onLedgerSearchChange,
  writtenRequests,
  onAddWrittenRequest,
  onUpdateWrittenRequestStatus,
  onDeleteWrittenRequest,
  cheques,
  overdueItems,
  onUpdateCheques,
  onUpdateOverdueItems,
  draftItemTitle,
}: AccountingViewProps) {
  const liveGram18 = Math.round(mazanehToGram18(rates.mazanehToman));

  // Invoice Customer State
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNationalId, setCustomerNationalId] = useState('');
  const [itemTitle, setItemTitle] = useState(draftItemTitle || 'سرویس و النگو ۱۸ عیار');
  const [tradeInEnabled, setTradeInEnabled] = useState(false);
  const [tradeInWeight, setTradeInWeight] = useState('');
  const [tradeInPurity, setTradeInPurity] = useState('750');
  const [invoiceNotice, setInvoiceNotice] = useState<string | null>(null);

  useEffect(() => {
    if (draftItemTitle && draftItemTitle.trim()) {
      setItemTitle(draftItemTitle.trim());
    }
  }, [draftItemTitle]);

  // Ledger form state
  const [newEntryCpId, setNewEntryCpId] = useState(counterparties[0]?.id ?? '');
  const [newEntryType, setNewEntryType] = useState<LedgerEntry['entryType']>('فروش آبشده');
  const [newEntryWeight, setNewEntryWeight] = useState('');
  const [newEntryPurity, setNewEntryPurity] = useState('750');
  const [newEntryCash, setNewEntryCash] = useState('');
  const [newEntryAng, setNewEntryAng] = useState('');
  const [newEntryDesc, setNewEntryDesc] = useState('');
  const [showAddCp, setShowAddCp] = useState(false);
  const [cpName, setCpName] = useState('');
  const [cpRole, setCpRole] = useState<Counterparty['role']>('بنکدار');
  const [cpPhone, setCpPhone] = useState('');
  const [cpCity, setCpCity] = useState('تهران');

  // Inventory form state
  const [invFilter, setInvFilter] = useState<'all' | InventoryItem['category']>('all');
  const [invTitle, setInvTitle] = useState('');
  const [invCategory, setInvCategory] = useState<InventoryItem['category']>('آبشده');
  const [invWeight, setInvWeight] = useState('');
  const [invPurity, setInvPurity] = useState('750');
  const [invQty, setInvQty] = useState('1');
  const [invAng, setInvAng] = useState('');
  const [invLocation, setInvLocation] = useState('گاوصندوق اصلی');
  const [invCustody, setInvCustody] = useState<InventoryItem['custodyLocation']>('vault');

  // Written requests form state
  const [reqCategory, setReqCategory] = useState<WrittenRequest['category']>('بنکداری');
  const [reqText, setReqText] = useState('');

  const invoiceResult = useMemo(
    () =>
      calculateInvoice({
        ...invoiceDraft,
        gram18Price: invoiceDraft.gram18Price > 0 ? invoiceDraft.gram18Price : liveGram18,
      }),
    [invoiceDraft, liveGram18]
  );

  const exactInvoice = useMemo(
    () =>
      calculateExactInvoice({
        ...invoiceDraft,
        gram18Price: invoiceDraft.gram18Price > 0 ? invoiceDraft.gram18Price : liveGram18,
      }),
    [invoiceDraft, liveGram18]
  );

  const trialBalance = useMemo(
    () => verifyDoubleEntryTrialBalance(ledgerEntries),
    [ledgerEntries]
  );

  const balances = useMemo(
    () => calculateDualBalances(counterparties, ledgerEntries),
    [counterparties, ledgerEntries]
  );

  const filteredCounterparties = useMemo(() => {
    const q = ledgerSearch.trim();
    if (!q) return counterparties;
    return counterparties.filter((cp) => cp.name.includes(q) || cp.city.includes(q) || cp.role.includes(q));
  }, [counterparties, ledgerSearch]);

  const filteredLedgerEntries = useMemo(() => {
    const q = ledgerSearch.trim();
    if (!q) return ledgerEntries;
    const matchedIds = new Set(filteredCounterparties.map((c) => c.id));
    return ledgerEntries.filter(
      (e) => matchedIds.has(e.counterpartyId) || e.description.includes(q) || (e.angCode && e.angCode.includes(q))
    );
  }, [ledgerEntries, ledgerSearch, filteredCounterparties]);

  const filteredInventory = useMemo(() => {
    if (invFilter === 'all') return inventory;
    return inventory.filter((i) => i.category === invFilter);
  }, [inventory, invFilter]);

  const totalInventoryGram18 = useMemo(
    () =>
      inventory.reduce(
        (sum, item) => sum + equivalent750(item.weightGrams * item.quantity, item.purity),
        0
      ),
    [inventory]
  );

  const tradeInWeightNum = tradeInEnabled ? Math.max(0, Number(tradeInWeight) || 0) : 0;
  const tradeInPurityNum = Math.max(500, Math.min(999, Number(tradeInPurity) || 750));
  const tradeInEq18 = tradeInEnabled ? equivalent750(tradeInWeightNum, tradeInPurityNum) : 0;
  const tradeInUnitPrice = invoiceDraft.gram18Price > 0 ? invoiceDraft.gram18Price : liveGram18;
  const tradeInDeductionToman = Math.round(tradeInEq18 * tradeInUnitPrice);
  const netPayableToman = Math.max(0, invoiceResult.totalToman - tradeInDeductionToman);

  const handleSaveInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = `ZR-1405-${Math.floor(1000 + Math.random() * 9000)}`;
    const saved: SavedInvoice = {
      id: `sinv_${Date.now()}`,
      invoiceNumber: num,
      date: new Date().toLocaleDateString('fa-IR'),
      customerName: customerName.trim() || 'مشتری حضوری',
      customerPhone: customerPhone.trim(),
      customerNationalId: customerNationalId.trim(),
      itemTitle: itemTitle.trim() || INVOICE_KIND_LABELS[invoiceDraft.kind],
      input: {
        ...invoiceDraft,
        gram18Price: tradeInUnitPrice,
      },
      result: invoiceResult,
      ...(tradeInEnabled && tradeInWeightNum > 0
        ? {
            tradeInWeightGrams: tradeInWeightNum,
            tradeInPurity: tradeInPurityNum,
            tradeInDeductionToman,
            netPayableToman,
          }
        : {}),
      moadianReady: customerNationalId.trim().length >= 10,
    };
    onSaveInvoice(saved);
    setInvoiceNotice(
      `فاکتور شماره ${num} با مبلغ قابل پرداخت ${formatToman(tradeInEnabled && tradeInWeightNum > 0 ? netPayableToman : invoiceResult.totalToman)} تومان ذخیره شد.`
    );
    setTimeout(() => setInvoiceNotice(null), 5000);
  };

  const handleAddLedgerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntryCpId) return;
    const rawW = Number(newEntryWeight) || 0;
    const purity = Number(newEntryPurity) || 750;
    const eq18 = equivalent750(Math.abs(rawW), purity);
    const cashVal = Number(newEntryCash) || 0;

    let weightDelta = 0;
    let cashDelta = 0;
    if (newEntryType === 'فروش آبشده' || newEntryType === 'پرداخت طلا') {
      weightDelta = eq18;
      cashDelta = -cashVal;
    } else if (newEntryType === 'خرید آبشده' || newEntryType === 'دریافت طلا') {
      weightDelta = -eq18;
      cashDelta = cashVal;
    } else if (newEntryType === 'پرداخت وجه') {
      cashDelta = cashVal;
    } else if (newEntryType === 'دریافت وجه') {
      cashDelta = -cashVal;
    } else if (newEntryType === 'بستن فی') {
      weightDelta = eq18;
      cashDelta = -eq18 * liveGram18;
    }

    onAddLedgerEntry({
      id: `led_${Date.now()}`,
      date: new Date().toLocaleDateString('fa-IR'),
      counterpartyId: newEntryCpId,
      entryType: newEntryType,
      weightDeltaGram18: Number(weightDelta.toFixed(3)),
      cashDeltaToman: Math.round(cashDelta),
      purity,
      angCode: newEntryAng.trim() || undefined,
      unitGram18Price: liveGram18,
      description: newEntryDesc.trim() || `${newEntryType} — ثبت‌شده در دفتر ته‌حساب`,
    });
    setNewEntryWeight('');
    setNewEntryCash('');
    setNewEntryAng('');
    setNewEntryDesc('');
  };

  const handleAddCounterpartySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpName.trim()) return;
    const created: Counterparty = {
      id: `cp_${Date.now()}`,
      name: cpName.trim(),
      role: cpRole,
      phone: cpPhone.trim(),
      city: cpCity.trim() || 'تهران',
    };
    onAddCounterparty(created);
    setNewEntryCpId(created.id);
    setCpName('');
    setCpPhone('');
    setShowAddCp(false);
  };

  const handleAddInventorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Number(invWeight);
    const p = Number(invPurity);
    const q = Math.max(1, Number(invQty) || 1);
    if (!invTitle.trim() || w <= 0 || p <= 0) return;

    onAddInventoryItem({
      id: `inv_${Date.now()}`,
      code: `ZB-${Math.floor(1000 + Math.random() * 9000)}`,
      title: invTitle.trim(),
      category: invCategory,
      weightGrams: w,
      purity: p,
      quantity: q,
      angCode: invAng.trim() || undefined,
      custodyLocation: invCustody,
      location: invLocation.trim() || 'گاوصندوق اصلی',
    });
    setInvTitle('');
    setInvWeight('');
    setInvAng('');
    setInvQty('1');
  };

  const handleAddRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqText.trim()) return;
    onAddWrittenRequest({
      id: `req_${Date.now()}`,
      createdAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
      category: reqCategory,
      text: reqText.trim(),
      source: 'ثبت دستی',
      status: 'ثبت‌شده',
    });
    setReqText('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            حسابداری زرگری، ته‌حساب و فاکتور رسمی
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            تجمیع کامل امکانات زرنگار، کیمیا، اونس و محک: فاکتور اتحادیه (آماده سامانه مودیان)، دفتر دوگانه وزنی-ریالی و انبار تفکیک‌شده.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 shrink-0">
          {(
            [
              { id: 'invoice', label: 'فاکتور رسمی' },
              { id: 'ledger', label: 'دفتر همکاران' },
              { id: 'cheques', label: 'چک صیادی و معوقات' },
              { id: 'inventory', label: 'انبار و ویترین' },
              { id: 'requests', label: `درخواست‌های مکتوب (${writtenRequests.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: UNION-COMPLIANT INVOICE BUILDER */}
      {activeTab === 'invoice' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveInvoiceSubmit}
            className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5 no-print"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                تنظیم اقلام فاکتور
              </h2>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(Object.keys(INVOICE_KIND_LABELS) as InvoiceKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => onUpdateInvoiceDraft({ kind: k })}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      invoiceDraft.kind === k
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {INVOICE_KIND_LABELS[k]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">شرح کالا</span>
                <input
                  type="text"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">نام خریدار</span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="مثلاً: علی محمدی"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">کد ملی (جهت سامانه مودیان)</span>
                <input
                  type="text"
                  value={customerNationalId}
                  onChange={(e) => setCustomerNationalId(e.target.value)}
                  placeholder="0012345678"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">شماره تماس مشتری</span>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0912..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  نرخ هر گرم ۱۸ عیار (تومان)
                </span>
                <input
                  type="number"
                  value={invoiceDraft.gram18Price || liveGram18}
                  onChange={(e) => onUpdateInvoiceDraft({ gram18Price: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                />
              </label>

              {invoiceDraft.kind === 'coin' ? (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">تعداد سکه</span>
                    <input
                      type="number"
                      min={1}
                      value={invoiceDraft.coinQuantity ?? 1}
                      onChange={(e) => onUpdateInvoiceDraft({ coinQuantity: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">قیمت واحد سکه (تومان)</span>
                    <input
                      type="number"
                      value={invoiceDraft.coinUnitPrice ?? rates.coins.emami}
                      onChange={(e) => onUpdateInvoiceDraft({ coinUnitPrice: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">وزن (گرم)</span>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={invoiceDraft.weightGrams}
                      onChange={(e) => onUpdateInvoiceDraft({ weightGrams: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">عیار</span>
                    <input
                      type="number"
                      min={1}
                      max={999.9}
                      step="0.1"
                      value={invoiceDraft.purity}
                      onChange={(e) => onUpdateInvoiceDraft({ purity: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </>
              )}

              {invoiceDraft.kind === 'new_jewelry' && (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">نوع اجرت</span>
                    <select
                      value={invoiceDraft.feeMode}
                      onChange={(e) =>
                        onUpdateInvoiceDraft({ feeMode: e.target.value as 'percent' | 'fixed_per_gram' })
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="percent">درصدی (٪)</option>
                      <option value="fixed_per_gram">تومانی به ازای هر گرم</option>
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      مقدار اجرت ({invoiceDraft.feeMode === 'percent' ? '٪' : 'تومان/گرم'})
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={invoiceDraft.makingFeeValue}
                      onChange={(e) => onUpdateInvoiceDraft({ makingFeeValue: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </>
              )}

              {invoiceDraft.kind !== 'coin' && (
                <>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">سود فروشنده (٪)</span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={invoiceDraft.profitPct}
                      onChange={(e) => onUpdateInvoiceDraft({ profitPct: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      مالیات ارزش افزوده روی اجرت و سود (٪)
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={invoiceDraft.vatPct}
                      onChange={(e) => onUpdateInvoiceDraft({ vatPct: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric text-slate-900 dark:text-slate-100"
                    />
                  </label>
                </>
              )}
            </div>

            {/* Old-Gold Trade-In / Swap Deduction */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tradeInEnabled}
                  onChange={(e) => setTradeInEnabled(e.target.checked)}
                  className="rounded border-slate-400"
                />
                <span>تعویض طلای کهنه با نو (کسر مستقیم ارزش طلای مشتری از فاکتور)</span>
              </label>
              {tradeInEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-500">وزن طلای تعویضی (گرم)</span>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={tradeInWeight}
                      onChange={(e) => setTradeInWeight(e.target.value)}
                      placeholder="مثلاً 5.40"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-numeric"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-500">عیار طلای تعویضی</span>
                    <input
                      type="number"
                      min={500}
                      max={999}
                      value={tradeInPurity}
                      onChange={(e) => setTradeInPurity(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-numeric"
                    />
                  </label>
                  <div className="flex flex-col justify-end pb-1 text-xs">
                    <span className="text-slate-500">مبلغ قابل کسر:</span>
                    <span className="font-numeric font-bold text-emerald-700 dark:text-emerald-400">
                      {formatToman(tradeInDeductionToman)} تومان
                    </span>
                  </div>
                </div>
              )}
            </div>

            {invoiceNotice && (
              <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
                {invoiceNotice}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                className="rounded-lg bg-amber-600 hover:bg-amber-500 px-5 py-2.5 text-sm font-medium text-white transition-colors"
              >
                ثبت و ذخیره فاکتور
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors"
              >
                <Printer className="w-4 h-4" />
                چاپ فاکتور رسمی
              </button>
            </div>
          </form>

          {/* Live Printable Preview */}
          <div className="xl:col-span-5 space-y-6">
            <div className="print-surface rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    پیش‌نمایش فاکتور فروش طلا
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {INVOICE_KIND_LABELS[invoiceDraft.kind]} · مطابق فرمول اتحادیه طلا و جواهر
                  </div>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {new Date().toLocaleDateString('fa-IR')}
                </span>
              </div>

              <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <div>کالا: {itemTitle || INVOICE_KIND_LABELS[invoiceDraft.kind]}</div>
                <div>خریدار: {customerName || 'مشتری حضوری'}</div>
                {customerNationalId && <div>کد ملی: <span className="font-numeric">{customerNationalId}</span></div>}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">معادل وزن ۱۸ عیار (۷۵۰)</span>
                  <span className="font-numeric text-slate-900 dark:text-white">
                    {formatNumericLtr(invoiceResult.gram18Equivalent, 3)} g
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">بهای اصل طلای خام</span>
                  <span className="font-numeric text-slate-900 dark:text-white">
                    {formatToman(invoiceResult.rawGoldToman)} تومان
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">اجرت ساخت</span>
                  <span className="font-numeric text-slate-900 dark:text-white">
                    {formatToman(invoiceResult.makingFeeToman)} تومان
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">سود فروشنده</span>
                  <span className="font-numeric text-slate-900 dark:text-white">
                    {formatToman(invoiceResult.profitToman)} تومان
                  </span>
                </div>
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">مالیات بر ارزش افزوده (فقط اجرت و سود)</span>
                  <span className="font-numeric text-amber-700 dark:text-amber-400">
                    {formatToman(invoiceResult.vatToman)} تومان
                  </span>
                </div>
              </div>

              {tradeInEnabled && tradeInWeightNum > 0 && (
                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-2 flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
                  <span>کسر تعویض طلای کهنه (<span className="font-numeric">{formatNumericLtr(tradeInWeightNum, 2)}</span> گرم · عیار <span className="font-numeric">{tradeInPurityNum}</span>)</span>
                  <span className="font-numeric font-bold">− {formatToman(tradeInDeductionToman)}</span>
                </div>
              )}

              <div className="border-t-2 border-slate-900 dark:border-amber-500/60 pt-4 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {tradeInEnabled && tradeInWeightNum > 0 ? 'مابه‌التفاوت قابل پرداخت' : 'مبلغ قابل پرداخت'}
                </span>
                <span className="font-numeric text-xl font-bold text-amber-700 dark:text-amber-400">
                  {formatToman(tradeInEnabled && tradeInWeightNum > 0 ? netPayableToman : invoiceResult.totalToman)}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 text-left">
                تمام‌شده هر {invoiceDraft.kind === 'coin' ? 'عدد' : 'گرم'}:{' '}
                <span className="font-numeric">{formatToman(invoiceResult.effectivePerGramToman)}</span> تومان
              </div>
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-800 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>کنترل دقت حسابداری (عدد صحیح بدون خطای اعشاری)</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span>اختلاف:</span>
                  <span className="font-numeric font-bold">{exactInvoice.checksumDiffToman.toString()}</span>
                  <span>تومان</span>
                  <span aria-hidden="true">·</span>
                  <span>جمع دقیق:</span>
                  <span className="font-numeric font-semibold">
                    {Number(exactInvoice.totalToman).toLocaleString('en-US')}
                  </span>
                </span>
              </div>
            </div>

            {/* Saved Invoices List */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden no-print">
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  فاکتورهای ثبت‌شده ({invoices.length.toLocaleString('fa-IR')})
                </h3>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[260px] overflow-y-auto scrollbar-thin">
                {invoices.length === 0 ? (
                  <div className="p-5 text-center text-xs text-slate-500">هنوز فاکتوری ذخیره نشده است.</div>
                ) : (
                  invoices.map((inv) => (
                    <div key={inv.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {inv.customerName} — {inv.itemTitle}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {inv.invoiceNumber} · {inv.date} · {inv.moadianReady ? 'آماده مودیان' : 'فاقد کد ملی'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-numeric text-xs font-semibold text-slate-900 dark:text-white">
                          {formatToman(inv.result.totalToman)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteInvoice(inv.id)}
                          aria-label={`حذف فاکتور ${inv.invoiceNumber}`}
                          className="p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DUAL WEIGHT & CASH LEDGER */}
      {activeTab === 'ledger' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={ledgerSearch}
              onChange={(e) => onLedgerSearchChange(e.target.value)}
              placeholder="جستجوی نام همکار، شهر یا کد انگ..."
              aria-label="جستجو در دفتر همکاران"
              className="w-full sm:w-80 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => setShowAddCp((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors"
            >
              <Plus className="w-4 h-4" />
              افزودن همکار جدید
            </button>
          </div>

          {showAddCp && (
            <form
              onSubmit={handleAddCounterpartySubmit}
              className="rounded-xl border border-amber-300 dark:border-amber-700/60 bg-white dark:bg-[#111827] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
            >
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">نام همکار / مشتری</span>
                <input
                  required
                  value={cpName}
                  onChange={(e) => setCpName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">نقش</span>
                <select
                  value={cpRole}
                  onChange={(e) => setCpRole(e.target.value as Counterparty['role'])}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="بنکدار">بنکدار</option>
                  <option value="آبشده‌فروش">آبشده‌فروش</option>
                  <option value="کارگاه سازنده">کارگاه سازنده</option>
                  <option value="کیفی">کیفی</option>
                  <option value="مشتری">مشتری</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">تلفن</span>
                <input
                  value={cpPhone}
                  onChange={(e) => setCpPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">شهر</span>
                <input
                  value={cpCity}
                  onChange={(e) => setCpCity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                />
              </label>
              <button
                type="submit"
                className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white"
              >
                ذخیره همکار
              </button>
            </form>
          )}

          {/* Double-Entry Trial Balance Checksum Bar */}
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/25 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-medium text-emerald-900 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>تراز آزمایشی دوطرفه (مبنای میلی‌گرم و تومان صحیح)</span>
              <span aria-hidden="true">·</span>
              <span>{trialBalance.isBalanced ? 'بدهکار = بستانکار' : 'نیاز به بررسی مغایرت'}</span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-emerald-800 dark:text-emerald-200">
              <span>
                گردش بدهکار:{' '}
                <span className="font-numeric font-semibold">{formatToman(trialBalance.totalDebitToman)}</span> تومان
              </span>
              <span>
                اختلاف ریالی:{' '}
                <span className="font-numeric font-bold">{trialBalance.driftToman}</span> تومان
              </span>
              <span>
                اختلاف وزنی:{' '}
                <span className="font-numeric font-bold">{trialBalance.driftMg}</span> میلی‌گرم
              </span>
            </div>
          </div>

          {/* Counterparty Dual Balance Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                تراز دوگانه وزنی و ریالی همکاران (ته‌حساب)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="text-right font-medium px-5 py-3">نام طرف حساب</th>
                    <th className="text-left font-medium px-4 py-3">تراز وزنی (گرم ۱۸)</th>
                    <th className="text-left font-medium px-4 py-3">معادل مثقال ۱۷</th>
                    <th className="text-left font-medium px-5 py-3">تراز ریالی (تومان)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredCounterparties.map((cp) => {
                    const b = balances[cp.id] || { weightGram18: 0, weightMithqal17: 0, cashToman: 0, entryCount: 0 };
                    return (
                      <tr key={cp.id}>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{cp.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {cp.role} · {cp.city} · {b.entryCount} سند
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3.5 text-left font-numeric font-semibold ${
                            b.weightGram18 >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {formatNumericLtr(b.weightGram18, 2)} g
                        </td>
                        <td className="px-4 py-3.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                          {formatNumericLtr(b.weightMithqal17, 2)}
                        </td>
                        <td
                          className={`px-5 py-3.5 text-left font-numeric font-semibold ${
                            b.cashToman >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {formatToman(b.cashToman)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Record Ledger Entry Form */}
          <form
            onSubmit={handleAddLedgerSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              ثبت سند جدید (حواله آبشده / تسویه / بستن فی)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">طرف حساب</span>
                <select
                  value={newEntryCpId}
                  onChange={(e) => setNewEntryCpId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  {counterparties.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">نوع عملیات</span>
                <select
                  value={newEntryType}
                  onChange={(e) => setNewEntryType(e.target.value as LedgerEntry['entryType'])}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
                >
                  <option value="فروش آبشده">فروش آبشده</option>
                  <option value="خرید آبشده">خرید آبشده</option>
                  <option value="دریافت طلا">دریافت طلا</option>
                  <option value="پرداخت طلا">پرداخت طلا</option>
                  <option value="دریافت وجه">دریافت وجه</option>
                  <option value="پرداخت وجه">پرداخت وجه</option>
                  <option value="بستن فی">بستن فی</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">وزن (گرم)</span>
                <input
                  type="number"
                  step="0.01"
                  value={newEntryWeight}
                  onChange={(e) => setNewEntryWeight(e.target.value)}
                  placeholder="مثلاً 25"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">عیار</span>
                <input
                  type="number"
                  value={newEntryPurity}
                  onChange={(e) => setNewEntryPurity(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">مبلغ ریالی (تومان)</span>
                <input
                  type="number"
                  value={newEntryCash}
                  onChange={(e) => setNewEntryCash(e.target.value)}
                  placeholder="اختیاری"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">کد انگ</span>
                <input
                  value={newEntryAng}
                  onChange={(e) => setNewEntryAng(e.target.value)}
                  placeholder="اختیاری"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
                />
              </label>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                value={newEntryDesc}
                onChange={(e) => setNewEntryDesc(e.target.value)}
                placeholder="شرح سند و توضیحات حواله..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-600 hover:bg-amber-500 px-5 py-2 text-sm font-medium text-white whitespace-nowrap"
              >
                ثبت سند در ته‌حساب
              </button>
            </div>
          </form>

          {/* Ledger Journal */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                ریز گردش اسناد ({filteredLedgerEntries.length.toLocaleString('fa-IR')})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="text-right font-medium px-5 py-2.5">تاریخ / نوع</th>
                    <th className="text-right font-medium px-4 py-2.5">همکار و شرح</th>
                    <th className="text-left font-medium px-4 py-2.5">تغییر وزن (۱۸ عیار)</th>
                    <th className="text-left font-medium px-5 py-2.5">تغییر تومان</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredLedgerEntries.map((e) => {
                    const cpNameStr = counterparties.find((c) => c.id === e.counterpartyId)?.name || 'نامشخص';
                    return (
                      <tr key={e.id}>
                        <td className="px-5 py-3 whitespace-nowrap">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{e.entryType}</div>
                          <div className="text-xs text-slate-500">{e.date}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-800 dark:text-slate-200">{cpNameStr}</div>
                          <div className="text-xs text-slate-500">
                            {e.description}
                            {e.angCode ? ` · انگ ${e.angCode}` : ''}
                          </div>
                        </td>
                        <td
                          className={`px-4 py-3 text-left font-numeric font-medium ${
                            e.weightDeltaGram18 >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {e.weightDeltaGram18 >= 0 ? '+' : ''}
                          {formatNumericLtr(e.weightDeltaGram18, 2)} g
                        </td>
                        <td
                          className={`px-5 py-3 text-left font-numeric font-medium ${
                            e.cashDeltaToman >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {formatToman(e.cashDeltaToman)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SAYAD CHEQUE INQUIRY & OVERDUE AR/AP */}
      {activeTab === 'cheques' && (
        <ChequesAndDebtsPanel
          cheques={cheques}
          overdueItems={overdueItems}
          onUpdateCheques={onUpdateCheques}
          onUpdateOverdueItems={onUpdateOverdueItems}
          onPostSettlementToLedger={(partyName, amountToman, direction, desc) => {
            const matchedCp = counterparties.find((c) => c.name.includes(partyName) || partyName.includes(c.name));
            const targetCpId = matchedCp?.id ?? counterparties[0]?.id ?? '';
            if (!targetCpId) return;
            onAddLedgerEntry({
              id: `led_chk_${Date.now()}`,
              date: new Date().toLocaleDateString('fa-IR'),
              counterpartyId: targetCpId,
              entryType: direction === 'receivable' ? 'دریافت وجه' : 'پرداخت وجه',
              weightDeltaGram18: 0,
              cashDeltaToman: direction === 'receivable' ? -Math.round(amountToman) : Math.round(amountToman),
              description: `${partyName} — ${desc}`,
            });
          }}
        />
      )}

      {/* TAB 3: INVENTORY */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
              {(['all', 'آبشده', 'طلای نو', 'طلای دست‌دوم', 'سکه', 'شمش', 'صندوق طلا'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setInvFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    invFilter === cat
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {cat === 'all' ? 'همه اقلام' : cat}
                </button>
              ))}
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-300">
              مجموع موجودی معادل ۱۸ عیار:{' '}
              <span className="font-numeric font-semibold text-amber-700 dark:text-amber-400">
                {formatNumericLtr(totalInventoryGram18, 2)} g
              </span>
            </div>
          </div>

          <form
            onSubmit={handleAddInventorySubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <label className="block space-y-1 lg:col-span-2">
              <span className="text-xs text-slate-500">عنوان قلم طلا</span>
              <input
                required
                value={invTitle}
                onChange={(e) => setInvTitle(e.target.value)}
                placeholder="مثلاً: قطعه آبشده ۱۰۰ گرمی"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">دسته</span>
              <select
                value={invCategory}
                onChange={(e) => setInvCategory(e.target.value as InventoryItem['category'])}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="آبشده">آبشده</option>
                <option value="طلای نو">طلای نو</option>
                <option value="طلای دست‌دوم">طلای دست‌دوم</option>
                <option value="سکه">سکه</option>
                <option value="شمش">شمش</option>
                <option value="صندوق طلا">صندوق طلا</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">وزن هر واحد (گرم)</span>
              <input
                required
                type="number"
                step="0.01"
                value={invWeight}
                onChange={(e) => setInvWeight(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm font-numeric"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">عیار / تعداد</span>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={invPurity}
                  onChange={(e) => setInvPurity(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-sm font-numeric"
                />
                <input
                  type="number"
                  min={1}
                  value={invQty}
                  onChange={(e) => setInvQty(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-sm font-numeric"
                />
              </div>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-500">محل نگهداری (انبارگردانی)</span>
              <select
                value={invCustody}
                onChange={(e) => {
                  const val = e.target.value as InventoryItem['custodyLocation'];
                  setInvCustody(val);
                  setInvLocation(
                    val === 'vault'
                      ? 'گاوصندوق اصلی'
                      : val === 'showcase'
                        ? 'ویترین فروش'
                        : val === 'workshop'
                          ? 'کارگاه سازنده'
                          : 'امانی نزد مشتری'
                  );
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="vault">گنجینه / گاوصندوق</option>
                <option value="showcase">ویترین</option>
                <option value="workshop">کارگاه / بنکدار</option>
                <option value="customer">امانی نزد مشتری</option>
              </select>
            </label>
            <button
              type="submit"
              className="rounded-lg bg-amber-600 hover:bg-amber-500 px-4 py-2 text-sm font-medium text-white whitespace-nowrap"
            >
              افزودن به انبار
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <th className="text-right font-medium px-5 py-3">کد و عنوان</th>
                    <th className="text-right font-medium px-4 py-3">دسته / محل نگهداری</th>
                    <th className="text-left font-medium px-4 py-3">وزن × تعداد</th>
                    <th className="text-left font-medium px-4 py-3">عیار</th>
                    <th className="text-left font-medium px-4 py-3">معادل ۱۸ عیار</th>
                    <th className="text-left font-medium px-5 py-3">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredInventory.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{item.title}</div>
                        <div className="text-xs text-slate-500">
                          {item.code}
                          {item.angCode ? ` · انگ ${item.angCode}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                        {item.category} · {item.location}
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric text-slate-800 dark:text-slate-200">
                        {item.weightGrams} × {item.quantity}
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric text-slate-600 dark:text-slate-300">
                        {item.purity}
                      </td>
                      <td className="px-4 py-3.5 text-left font-numeric font-semibold text-amber-700 dark:text-amber-400">
                        {formatNumericLtr(equivalent750(item.weightGrams * item.quantity, item.purity), 2)} g
                      </td>
                      <td className="px-5 py-3.5 text-left">
                        <button
                          type="button"
                          onClick={() => onDeleteInventoryItem(item.id)}
                          aria-label={`حذف ${item.title}`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WRITTEN REQUESTS (VOICE & MANUAL) */}
      {activeTab === 'requests' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddRequestSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                ثبت درخواست مکتوب طلافروشان
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                تمام درخواست‌هایی که با دستیار صوتی فارسی یا به‌صورت دستی ثبت شوند در بخش مربوطه (حسابداری، انبارداری، بنکداری، مشتریان و انبارگردانی) آرشیو می‌گردند.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={reqCategory}
                onChange={(e) => setReqCategory(e.target.value as WrittenRequest['category'])}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="بنکداری">بنکداری</option>
                <option value="حسابداری">حسابداری</option>
                <option value="انبارداری">انبارداری</option>
                <option value="مشتریان و قسطی">مشتریان و قسطی</option>
                <option value="انبارگردانی">انبارگردانی</option>
              </select>
              <input
                required
                value={reqText}
                onChange={(e) => setReqText(e.target.value)}
                placeholder="متن درخواست مکتوب، حواله یا پیگیری..."
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-600 hover:bg-amber-500 px-5 py-2 text-sm font-medium text-white whitespace-nowrap"
              >
                ثبت درخواست
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {writtenRequests.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">درخواستی ثبت نشده است.</div>
              ) : (
                writtenRequests.map((req) => (
                  <div key={req.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {req.text}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        بخش: {req.category} · مبدا: {req.source} · {req.createdAt}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={req.status}
                        onChange={(e) =>
                          onUpdateWrittenRequestStatus(req.id, e.target.value as WrittenRequest['status'])
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      >
                        <option value="ثبت‌شده">ثبت‌شده</option>
                        <option value="در حال بررسی">در حال بررسی</option>
                        <option value="انجام‌شده">انجام‌شده</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onDeleteWrittenRequest(req.id)}
                        aria-label="حذف درخواست"
                        className="p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
