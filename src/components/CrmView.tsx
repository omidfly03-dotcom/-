import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  MessageSquare,
  Send,
  X,
  CheckCircle2,
  Copy,
  CreditCard,
  ShieldCheck,
  Search,
} from 'lucide-react';
import type {
  CustomerProfile,
  CustomerTier,
  GoldCategoryClass,
  InstallmentContract,
} from '../types/gold';
import { generateInstallmentSchedule } from '../utils/goldOps';

interface CrmViewProps {
  customers: CustomerProfile[];
  gram18Price: number;
  onUpdateCustomers: (next: CustomerProfile[]) => void;
}

const GOLD_CLASSES: GoldCategoryClass[] = [
  'طلای آبشده',
  'سرویس و گردنبند',
  'النگو و دستبند',
  'طلای کم‌اجرت / دست‌دوم',
  'سکه بانکی',
  'شمش و پلمپ',
];

const CUSTOMER_TIERS: CustomerTier[] = [
  'خریدار قسطی',
  'مشتری نقدی ویژه',
  'سفارشی‌ساز',
  'سرمایه‌گذار خرد',
  'همکار',
];

export const CrmView: React.FC<CrmViewProps> = ({
  customers,
  gram18Price,
  onUpdateCustomers,
}) => {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | CustomerTier>('all');
  const [classFilter, setClassFilter] = useState<'all' | GoldCategoryClass>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [portalMode, setPortalMode] = useState<'seller' | 'customer'>('seller');
  const [msgText, setMsgText] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newNationalId, setNewNationalId] = useState('');
  const [newCity, setNewCity] = useState('تهران');
  const [newTier, setNewTier] = useState<CustomerTier>('خریدار قسطی');
  const [newGoldClass, setNewGoldClass] = useState<GoldCategoryClass>('طلای آبشده');
  const [newCreditLimit, setNewCreditLimit] = useState(300_000_000);

  const [showContractForm, setShowContractForm] = useState(false);
  const [ctrTitle, setCtrTitle] = useState('');
  const [ctrClass, setCtrClass] = useState<GoldCategoryClass>('النگو و دستبند');
  const [ctrWeight, setCtrWeight] = useState(10);
  const [ctrDownPayment, setCtrDownPayment] = useState(60_000_000);
  const [ctrMonths, setCtrMonths] = useState(6);
  const [ctrFeePct, setCtrFeePct] = useState(2);
  const [ctrCollateral, setCtrCollateral] = useState('چک صیادی + سفته الکترونیک');
  const [ctrCustody, setCtrCustody] = useState<InstallmentContract['custodyStatus']>('نزد مشتری (اقساطی)');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (classFilter !== 'all' && c.preferredGoldClass !== classFilter) return false;
      if (q) {
        const hit =
          c.fullName.toLowerCase().includes(q) ||
          c.portalCode.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.city.includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [customers, search, tierFilter, classFilter]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedId) ?? null,
    [customers, selectedId]
  );

  const totals = useMemo(() => {
    let installmentContracts = 0;
    let totalGramsHeldByCustomers = 0;
    let totalRemainingToman = 0;
    for (const c of customers) {
      for (const ctr of c.contracts) {
        installmentContracts += 1;
        if (ctr.custodyStatus === 'نزد مشتری (اقساطی)') {
          totalGramsHeldByCustomers += ctr.weightGrams18;
        }
        for (const item of ctr.schedule) {
          if (!item.paid) totalRemainingToman += item.amountToman;
        }
      }
    }
    return {
      totalCustomers: customers.length,
      installmentContracts,
      totalGramsHeldByCustomers: Number(totalGramsHeldByCustomers.toFixed(2)),
      totalRemainingToman,
    };
  }, [customers]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const codeNum = 4030 + customers.length * 3;
    const created: CustomerProfile = {
      id: `cust_${Date.now()}`,
      portalCode: `CUST-${codeNum}`,
      fullName: newName.trim(),
      phone: newPhone.trim() || '—',
      nationalId: newNationalId.trim() || '—',
      city: newCity.trim() || 'تهران',
      tier: newTier,
      preferredGoldClass: newGoldClass,
      creditLimitToman: Math.max(0, newCreditLimit),
      kycVerified: Boolean(newNationalId.trim().length >= 8),
      contracts: [],
      messages: [
        {
          id: `msg_${Date.now()}`,
          sender: 'seller',
          text: `خوش آمدید ${newName.trim()}؛ کارتابل اختصاصی شما با کد CUST-${codeNum} در زربان فعال شد.`,
          createdAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
        },
      ],
    };
    onUpdateCustomers([created, ...customers]);
    setNewName('');
    setNewPhone('');
    setNewNationalId('');
    setShowAddCustomer(false);
    setSelectedId(created.id);
  };

  const handleCreateContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !ctrTitle.trim()) return;
    const totalPrice = Math.round(ctrWeight * gram18Price);
    const plan = generateInstallmentSchedule({
      totalPriceToman: totalPrice,
      downPaymentToman: ctrDownPayment,
      months: ctrMonths,
      monthlyFeePct: ctrFeePct,
    });
    const contract: InstallmentContract = {
      id: `ctr_${Date.now()}`,
      title: ctrTitle.trim(),
      goldClass: ctrClass,
      weightGrams18: ctrWeight,
      totalPriceToman: totalPrice,
      downPaymentToman: Math.min(totalPrice, ctrDownPayment),
      monthlyFeePct: ctrFeePct,
      collateralNote: ctrCollateral,
      custodyStatus: ctrCustody,
      createdAt: new Date().toLocaleDateString('fa-IR'),
      schedule: plan.schedule,
    };

    const next = customers.map((c) =>
      c.id === selectedCustomer.id
        ? {
            ...c,
            tier: 'خریدار قسطی' as CustomerTier,
            contracts: [contract, ...c.contracts],
            messages: [
              ...c.messages,
              {
                id: `msg_${Date.now()}`,
                sender: 'seller' as const,
                text: `قرارداد اقساطی «${contract.title}» (${contract.weightGrams18} گرم ۱۸ عیار · ${ctrMonths} قسط) در کارتابل شما ثبت شد.`,
                createdAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
              },
            ],
          }
        : c
    );
    onUpdateCustomers(next);
    setCtrTitle('');
    setShowContractForm(false);
  };

  const handleMarkPaid = (customerId: string, contractId: string, num: number) => {
    const next = customers.map((c) => {
      if (c.id !== customerId) return c;
      return {
        ...c,
        contracts: c.contracts.map((ctr) => {
          if (ctr.id !== contractId) return ctr;
          const schedule = ctr.schedule.map((it) =>
            it.number === num
              ? { ...it, paid: !it.paid, paidAt: !it.paid ? new Date().toLocaleDateString('fa-IR') : undefined }
              : it
          );
          const allPaid = schedule.every((it) => it.paid);
          return {
            ...ctr,
            schedule,
            custodyStatus: allPaid ? 'تحویل‌شده / تسویه' : ctr.custodyStatus,
          };
        }),
      };
    });
    onUpdateCustomers(next);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !msgText.trim()) return;
    const next = customers.map((c) =>
      c.id === selectedCustomer.id
        ? {
            ...c,
            messages: [
              ...c.messages,
              {
                id: `msg_${Date.now()}`,
                sender: portalMode,
                text: msgText.trim(),
                createdAt: new Date().toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }),
              },
            ],
          }
        : c
    );
    onUpdateCustomers(next);
    setMsgText('');
  };

  const copyPortalCode = (code: string) => {
    try {
      void navigator.clipboard?.writeText(code);
    } catch {
      // ignore clipboard errors
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">باشگاه مشتریان (CRM)، طلای قسطی و کارتابل اختصاصی</h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            طبقه‌بندی رسته طلای هر مشتری، قراردادهای اقساطی با جدول سررسید و پیام‌رسانی دوطرفه فروشنده و مشتری
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddCustomer((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          افزودن مشتری جدید
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">کل مشتریان ثبت‌شده</div>
          <div className="text-xl font-bold font-numeric mt-1">{totals.totalCustomers.toLocaleString('fa-IR')}</div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">قراردادهای اقساطی</div>
          <div className="text-xl font-bold font-numeric mt-1">{totals.installmentContracts.toLocaleString('fa-IR')}</div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">طلای اقساطی نزد مشتریان</div>
          <div className="text-xl font-bold font-numeric mt-1 text-amber-800 dark:text-amber-400">
            {totals.totalGramsHeldByCustomers} g
          </div>
        </div>
        <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
          <div className="text-xs text-stone-500 dark:text-stone-400">مانده مطالبات اقساطی</div>
          <div className="text-xl font-bold mt-1">
            <span className="font-numeric">{Math.round(totals.totalRemainingToman / 1_000_000).toLocaleString('fa-IR')}</span> م.ت
          </div>
        </div>
      </div>

      {showAddCustomer && (
        <form
          onSubmit={handleAddCustomer}
          className="p-5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-4"
        >
          <div className="text-sm font-bold">ثبت پرونده مشتری و صدور کد کارتابل اختصاصی</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="نام و نام خانوادگی مشتری"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="شماره موبایل"
              className="px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              value={newNationalId}
              onChange={(e) => setNewNationalId(e.target.value)}
              placeholder="کد ملی (جهت احراز هویت)"
              className="px-3 py-2 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="شهر"
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <select
              value={newTier}
              onChange={(e) => setNewTier(e.target.value as CustomerTier)}
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            >
              {CUSTOMER_TIERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={newGoldClass}
              onChange={(e) => setNewGoldClass(e.target.value as GoldCategoryClass)}
              className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            >
              {GOLD_CLASSES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-stone-500">سقف اعتبار اقساطی (تومان):</span>
            <input
              type="number"
              value={newCreditLimit}
              onChange={(e) => setNewCreditLimit(Number(e.target.value))}
              dir="ltr"
              className="w-40 px-3 py-1.5 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold"
            >
              ایجاد کارتابل مشتری
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو بر اساس نام، کد کارتابل، موبایل یا شهر..."
            className="w-full pr-9 pl-3 py-2 rounded-lg bg-white dark:bg-[#141210] border border-stone-300 dark:border-stone-700"
          />
        </div>
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as 'all' | CustomerTier)}
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#141210] border border-stone-300 dark:border-stone-700"
        >
          <option value="all">همه رده‌های مشتری</option>
          {CUSTOMER_TIERS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value as 'all' | GoldCategoryClass)}
          className="px-3 py-2 rounded-lg bg-white dark:bg-[#141210] border border-stone-300 dark:border-stone-700"
        >
          <option value="all">همه رسته‌های طلا</option>
          {GOLD_CLASSES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      {/* Customer Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((c) => {
          const unpaidCount = c.contracts.reduce(
            (sum, ctr) => sum + ctr.schedule.filter((s) => !s.paid).length,
            0
          );
          const totalRemaining = c.contracts.reduce(
            (sum, ctr) => sum + ctr.schedule.filter((s) => !s.paid).reduce((a, b) => a + b.amountToman, 0),
            0
          );

          return (
            <div
              key={c.id}
              className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
                      {c.fullName}
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      {c.tier} · رسته: <span className="text-stone-800 dark:text-stone-200 font-medium">{c.preferredGoldClass}</span>
                    </div>
                  </div>
                  <span className="font-numeric text-[11px] text-stone-500">{c.portalCode}</span>
                </div>

                <div className="text-xs text-stone-600 dark:text-stone-400 flex items-center gap-2">
                  <span>{c.city}</span>
                  <span>·</span>
                  <span className="font-numeric">{c.phone}</span>
                  <span>·</span>
                  <span className={c.kycVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700'}>
                    {c.kycVerified ? 'احراز‌شده' : 'نیاز به KYC'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-stone-100 dark:border-stone-800 text-[11px]">
                  <div>
                    <div className="text-stone-500">اقساط باقی‌مانده</div>
                    <div className="font-semibold mt-0.5">
                      {unpaidCount > 0 ? (
                        <>
                          <span className="font-numeric">{unpaidCount}</span> قسط (<span className="font-numeric">{Math.round(totalRemaining / 1_000_000).toLocaleString('fa-IR')}</span> م.ت)
                        </>
                      ) : (
                        'تسویه / نقدی'
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-500">تعاملات ثبت‌شده</div>
                    <div className="font-semibold mt-0.5"><span className="font-numeric">{c.messages.length}</span> پیام</div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedId(c.id);
                  setPortalMode('seller');
                  setShowContractForm(false);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold border border-amber-600/50 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/35"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                باز کردن کارتابل اختصاصی مشتری
              </button>
            </div>
          );
        })}
      </div>

      {/* Dedicated Per-Customer Portal Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/45 flex justify-start" onClick={() => setSelectedId(null)}>
          <div
            className="w-full max-w-2xl h-full bg-[#FAF9F6] dark:bg-[#11100E] border-l border-stone-200 dark:border-stone-800 overflow-y-auto p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold">{selectedCustomer.fullName}</h3>
                  <button
                    type="button"
                    onClick={() => copyPortalCode(selectedCustomer.portalCode)}
                    className="inline-flex items-center gap-1 text-[11px] font-numeric text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedCode === selectedCustomer.portalCode ? 'کپی شد' : selectedCustomer.portalCode}
                  </button>
                </div>
                <div className="text-xs text-stone-500 mt-1">
                  {selectedCustomer.tier} · رسته اصلی: {selectedCustomer.preferredGoldClass} · سقف اعتبار:{' '}
                  <span className="font-numeric">{selectedCustomer.creditLimitToman.toLocaleString('fa-IR')}</span> تومان
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-1.5 rounded-md border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Seller vs Customer Portal View Switch */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-stone-300 dark:border-stone-700 p-0.5 bg-white dark:bg-stone-900">
                <button
                  type="button"
                  onClick={() => setPortalMode('seller')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                    portalMode === 'seller'
                      ? 'bg-amber-700 text-white'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  نمای فروشنده
                </button>
                <button
                  type="button"
                  onClick={() => setPortalMode('customer')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                    portalMode === 'customer'
                      ? 'bg-emerald-700 text-white'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  پیش‌نمایش نمای مشتری
                </button>
              </div>
              {portalMode === 'seller' && (
                <button
                  type="button"
                  onClick={() => setShowContractForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  ثبت قرارداد طلای قسطی
                </button>
              )}
            </div>

            {/* New Installment Contract Form */}
            {showContractForm && portalMode === 'seller' && (
              <form
                onSubmit={handleCreateContract}
                className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#141210] space-y-3 text-xs"
              >
                <div className="font-bold">صدور قرارداد طلای قسطی (محاسبه بر مبنای مظنه لحظه‌ای)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    required
                    value={ctrTitle}
                    onChange={(e) => setCtrTitle(e.target.value)}
                    placeholder="عنوان کالا (مثلاً نیم‌ست تراش)"
                    className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                  />
                  <select
                    value={ctrClass}
                    onChange={(e) => setCtrClass(e.target.value as GoldCategoryClass)}
                    className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                  >
                    {GOLD_CLASSES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <label className="space-y-1">
                    <span className="text-stone-500">وزن ۱۸ عیار (گرم)</span>
                    <input
                      type="number"
                      step="0.01"
                      value={ctrWeight}
                      onChange={(e) => setCtrWeight(Number(e.target.value))}
                      dir="ltr"
                      className="w-full px-3 py-1.5 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-500">پیش‌پرداخت (تومان)</span>
                    <input
                      type="number"
                      value={ctrDownPayment}
                      onChange={(e) => setCtrDownPayment(Number(e.target.value))}
                      dir="ltr"
                      className="w-full px-3 py-1.5 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-500">تعداد ماه</span>
                    <input
                      type="number"
                      min={1}
                      max={36}
                      value={ctrMonths}
                      onChange={(e) => setCtrMonths(Number(e.target.value))}
                      dir="ltr"
                      className="w-full px-3 py-1.5 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-stone-500">کارمزد ماهانه (%)</span>
                    <input
                      type="number"
                      step="0.1"
                      value={ctrFeePct}
                      onChange={(e) => setCtrFeePct(Number(e.target.value))}
                      dir="ltr"
                      className="w-full px-3 py-1.5 rounded-lg font-numeric bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={ctrCollateral}
                    onChange={(e) => setCtrCollateral(e.target.value)}
                    placeholder="ضمانت (چک صیادی / سفته)"
                    className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                  />
                  <select
                    value={ctrCustody}
                    onChange={(e) => setCtrCustody(e.target.value as InstallmentContract['custodyStatus'])}
                    className="px-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-stone-700"
                  >
                    <option value="نزد مشتری (اقساطی)">نزد مشتری (اقساطی)</option>
                    <option value="امانی در گنجینه">امانی در گنجینه</option>
                  </select>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-stone-500">
                    ارزش کل روز: <strong className="font-numeric text-stone-900 dark:text-stone-100">{Math.round(ctrWeight * gram18Price).toLocaleString('fa-IR')} تومان</strong>
                  </span>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold"
                  >
                    صدور قرارداد و جدول اقساط
                  </button>
                </div>
              </form>
            )}

            {/* Contracts & Repayment Schedules */}
            <div className="space-y-3">
              <div className="text-sm font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                قراردادهای طلای قسطی و وضعیت امانت
              </div>
              {selectedCustomer.contracts.length === 0 ? (
                <div className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] text-xs text-stone-500">
                  هنوز قرارداد اقساطی برای این مشتری ثبت نشده است.
                </div>
              ) : (
                selectedCustomer.contracts.map((ctr) => (
                  <div
                    key={ctr.id}
                    className="p-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold text-sm">{ctr.title}</div>
                        <div className="text-stone-500 mt-0.5">
                          رسته: {ctr.goldClass} · وزن: <span className="font-numeric">{ctr.weightGrams18}g</span> · وضعیت: {ctr.custodyStatus}
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5">وثیقه: {ctr.collateralNote}</div>
                      </div>
                      <div className="text-left">
                        <div className="font-bold"><span className="font-numeric">{ctr.totalPriceToman.toLocaleString('fa-IR')}</span> ت</div>
                        <div className="text-[11px] text-stone-500">پیش‌پرداخت: <span className="font-numeric">{ctr.downPaymentToman.toLocaleString('fa-IR')}</span></div>
                      </div>
                    </div>

                    <div className="divide-y divide-stone-100 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-lg overflow-hidden text-xs">
                      {ctr.schedule.map((item) => (
                        <div key={item.number} className="flex items-center justify-between px-3 py-2 bg-stone-50/40 dark:bg-stone-900/30">
                          <div className="flex items-center gap-3">
                            <span className="font-bold w-14">قسط <span className="font-numeric">{item.number}</span></span>
                            <span className="font-numeric text-stone-500">{item.dueDate}</span>
                            <span className="font-semibold">
                              <span className="font-numeric">{item.amountToman.toLocaleString('fa-IR')}</span> ت
                            </span>
                          </div>
                          {portalMode === 'seller' ? (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(selectedCustomer.id, ctr.id, item.number)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium ${
                                item.paid
                                  ? 'text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800'
                                  : 'text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {item.paid ? 'پرداخت‌شده' : 'ثبت پرداخت'}
                            </button>
                          ) : (
                            <span className={item.paid ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-amber-700 dark:text-amber-400'}>
                              {item.paid ? 'تسویه‌شده' : 'در انتظار پرداخت'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Two-Way Messaging Thread */}
            <div className="space-y-3 pt-2 border-t border-stone-200 dark:border-stone-800">
              <div className="text-sm font-bold flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                گفتگو و تعامل دوطرفه ({portalMode === 'seller' ? 'در نقش فروشنده' : 'در نقش مشتری'})
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#141210]">
                {selectedCustomer.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-lg text-xs max-w-[85%] ${
                      m.sender === 'seller'
                        ? 'bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 mr-0 ml-auto'
                        : 'bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900 ml-0 mr-auto'
                    }`}
                  >
                    <div className="text-[10px] text-stone-500 mb-1">
                      {m.sender === 'seller' ? 'فروشنده / گالری' : selectedCustomer.fullName} · {m.createdAt}
                    </div>
                    <div className="leading-relaxed">{m.text}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <input
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={
                    portalMode === 'seller'
                      ? 'ارسال پیام، یادآوری قسط یا پیشنهاد قیمت به مشتری...'
                      : 'پاسخ مشتری به فروشنده از طریق کارتابل...'
                  }
                  className="flex-1 px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#141210] border border-stone-300 dark:border-stone-700"
                />
                <button
                  type="submit"
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap ${
                    portalMode === 'seller'
                      ? 'bg-amber-700 hover:bg-amber-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  ارسال
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
