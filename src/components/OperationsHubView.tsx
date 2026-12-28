import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Hammer,
  Handshake,
  Plus,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  DrawerReconciliation,
  GoldCategoryClass,
  MarketRates,
  SerializedPiece,
  WholesaleContract,
  WorkshopOrder,
  WorkshopStage,
} from '../types/gold';
import { formatNumericLtr, formatToman, mazanehToGram18 } from '../utils/goldMath';
import {
  buildBarcodeBars,
  buildQrMatrix,
  computeOrderEconomics,
  generatePieceSerial,
} from '../utils/goldEnterprise';

type OpsTab = 'workshop' | 'serials' | 'wholesale' | 'drawer';

interface OperationsHubViewProps {
  rates: MarketRates;
  operatorName: string;
  workshopOrders: WorkshopOrder[];
  onUpdateWorkshopOrders: (items: WorkshopOrder[]) => void;
  serializedPieces: SerializedPiece[];
  onUpdateSerializedPieces: (items: SerializedPiece[]) => void;
  wholesaleContracts: WholesaleContract[];
  onUpdateWholesaleContracts: (items: WholesaleContract[]) => void;
  drawerRecords: DrawerReconciliation[];
  onAddDrawerRecord: (rec: DrawerReconciliation) => void;
  onLogAudit: (module: 'کارگاه و سریال' | 'فاکتور و حسابداری', summary: string) => void;
}

const STAGES: WorkshopStage[] = [
  'ثبت‌شده',
  'در حال ساخت',
  'مخراج‌کاری / پرداخت',
  'کنترل عیار و تحویل',
  'تحویل‌شده',
];

const GOLD_CLASSES: GoldCategoryClass[] = [
  'سرویس و گردنبند',
  'النگو و دستبند',
  'طلای آبشده',
  'طلای کم‌اجرت / دست‌دوم',
  'سکه بانکی',
  'شمش و پلمپ',
];

function PieceBarcode({ code }: { code: string }) {
  const bars = useMemo(() => buildBarcodeBars(code), [code]);
  const totalWidth = bars.reduce((s, w) => s + w * 2, 0);
  let cursor = 0;
  return (
    <svg viewBox={`0 0 ${totalWidth} 32`} className="h-7 w-full max-w-[160px]" aria-label={`بارکد ${code}`}>
      {bars.map((w, idx) => {
        const x = cursor;
        const barW = w * 2;
        cursor += barW;
        return idx % 2 === 0 ? (
          <rect key={idx} x={x} y={0} width={barW} height={32} className="fill-slate-900 dark:fill-slate-100" />
        ) : null;
      })}
    </svg>
  );
}

function PieceQr({ code }: { code: string }) {
  const matrix = useMemo(() => buildQrMatrix(code, 11), [code]);
  return (
    <svg viewBox="0 0 11 11" className="w-16 h-16 shrink-0 rounded border border-slate-200 dark:border-slate-700 bg-white p-1" aria-label={`کد QR ${code}`}>
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" /> : null
        )
      )}
    </svg>
  );
}

export function OperationsHubView({
  rates,
  operatorName,
  workshopOrders,
  onUpdateWorkshopOrders,
  serializedPieces,
  onUpdateSerializedPieces,
  wholesaleContracts,
  onUpdateWholesaleContracts,
  drawerRecords,
  onAddDrawerRecord,
  onLogAudit,
}: OperationsHubViewProps) {
  const [tab, setTab] = useState<OpsTab>('workshop');
  const gram18 = Math.round(mazanehToGram18(rates.mazanehToman));

  // Workshop form state
  const [woCustomer, setWoCustomer] = useState('');
  const [woTitle, setWoTitle] = useState('');
  const [woKind, setWoKind] = useState<WorkshopOrder['kind']>('ساخت سفارشی (BOM)');
  const [woGoldsmith, setWoGoldsmith] = useState('استاد مرادی');
  const [woInW, setWoInW] = useState('12');
  const [woOutW, setWoOutW] = useState('11.7');
  const [woWage, setWoWage] = useState('6500000');
  const [woQuoted, setWoQuoted] = useState('320000000');

  // Serial state
  const [serialQuery, setSerialQuery] = useState('');
  const [spTitle, setSpTitle] = useState('');
  const [spWeight, setSpWeight] = useState('15');
  const [spPurity, setSpPurity] = useState('750');
  const [spFee, setSpFee] = useState('12');
  const [spLocation, setSpLocation] = useState('ویترین A');
  const [spClass, setSpClass] = useState<GoldCategoryClass>('سرویس و گردنبند');

  // Wholesale state
  const [wcParty, setWcParty] = useState('');
  const [wcDir, setWcDir] = useState<WholesaleContract['direction']>('خرید عمده (بیعانه)');
  const [wcType, setWcType] = useState<WholesaleContract['goldType']>('آبشده');
  const [wcWeight, setWcWeight] = useState('100');
  const [wcFee, setWcFee] = useState(String(gram18));
  const [wcDeposit, setWcDeposit] = useState('500000000');

  // Drawer reconciliation state
  const [expCash, setExpCash] = useState('45000000');
  const [cntCash, setCntCash] = useState('45000000');
  const [expPos, setExpPos] = useState('520000000');
  const [cntPos, setCntPos] = useState('520000000');
  const [expTrf, setExpTrf] = useState('210000000');
  const [cntTrf, setCntTrf] = useState('210000000');
  const [expGold, setExpGold] = useState('28.5');
  const [cntGold, setCntGold] = useState('28.5');
  const [drawerNote, setDrawerNote] = useState('');

  const handleAddOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!woCustomer.trim() || !woTitle.trim()) return;
    const code = `ORD-1405-${String(workshopOrders.length + 44).padStart(3, '0')}`;
    const created: WorkshopOrder = {
      id: `wo_${Date.now()}`,
      orderCode: code,
      kind: woKind,
      customerName: woCustomer.trim(),
      goldsmithName: woGoldsmith.trim() || 'کارگاه داخلی',
      itemTitle: woTitle.trim(),
      goldClass: 'سرویس و گردنبند',
      purity: 750,
      inputWeightGrams: Math.max(0.1, Number(woInW) || 0),
      outputWeightGrams: Math.max(0, Number(woOutW) || 0),
      allowedWastagePct: 3,
      laborWageToman: Math.max(0, Number(woWage) || 0),
      stoneAndPartsToman: 0,
      quotedPriceToman: Math.max(0, Number(woQuoted) || 0),
      dueDate: '۱۴۰۵/۱۰/۲۰',
      stage: 'ثبت‌شده',
    };
    onUpdateWorkshopOrders([created, ...workshopOrders]);
    onLogAudit('کارگاه و سریال', `ثبت دستور کار ${code} (${created.itemTitle})`);
    setWoCustomer('');
    setWoTitle('');
  };

  const handleStageChange = (id: string, stage: WorkshopStage) => {
    onUpdateWorkshopOrders(workshopOrders.map((o) => (o.id === id ? { ...o, stage } : o)));
    onLogAudit('کارگاه و سریال', `تغییر مرحله سفارش کارگاهی به «${stage}»`);
  };

  const handleAddPiece = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spTitle.trim()) return;
    const purity = Math.max(500, Math.min(999, Number(spPurity) || 750));
    const serialCode = generatePieceSerial(purity, serializedPieces.length + 41);
    const created: SerializedPiece = {
      id: `sp_${Date.now()}`,
      serialCode,
      title: spTitle.trim(),
      goldClass: spClass,
      weightGrams: Math.max(0.1, Number(spWeight) || 0),
      purity,
      makingFeePct: Math.max(0, Number(spFee) || 0),
      location: spLocation.trim() || 'گاوصندوق اصلی',
      status: 'موجود در گالری',
      sealedAt: new Date().toLocaleDateString('fa-IR'),
      verifiedCount: 1,
    };
    onUpdateSerializedPieces([created, ...serializedPieces]);
    onLogAudit('کارگاه و سریال', `پلمپ و صدور برچسب سریال ${serialCode}`);
    setSpTitle('');
  };

  const handleVerifyPiece = (id: string, code: string) => {
    onUpdateSerializedPieces(
      serializedPieces.map((p) => (p.id === id ? { ...p, verifiedCount: p.verifiedCount + 1 } : p))
    );
    onLogAudit('کارگاه و سریال', `تایید اصالت و اسکن سریال ${code}`);
  };

  const handleAddContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wcParty.trim()) return;
    const code = `B2B-1405-${120 + wholesaleContracts.length}`;
    const created: WholesaleContract = {
      id: `wc_${Date.now()}`,
      contractCode: code,
      counterpartyName: wcParty.trim(),
      direction: wcDir,
      goldType: wcType,
      lockedWeightGrams18: Math.max(0.1, Number(wcWeight) || 0),
      lockedFeePerGram18: Math.max(1, Number(wcFee) || gram18),
      depositToman: Math.max(0, Number(wcDeposit) || 0),
      settlementDueDate: '۱۴۰۵/۱۰/۲۴',
      status: 'فعال / باز',
    };
    onUpdateWholesaleContracts([created, ...wholesaleContracts]);
    onLogAudit('فاکتور و حسابداری', `ثبت حواله/بیعانه بنکداری ${code} با ${created.counterpartyName}`);
    setWcParty('');
  };

  const handleDrawerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ec = Number(expCash) || 0;
    const cc = Number(cntCash) || 0;
    const ep = Number(expPos) || 0;
    const cp = Number(cntPos) || 0;
    const et = Number(expTrf) || 0;
    const ct = Number(cntTrf) || 0;
    const eg = Number(expGold) || 0;
    const cg = Number(cntGold) || 0;

    const totalVarianceToman = cc - ec + (cp - ep) + (ct - et);
    const goldVarianceGrams18 = Number((cg - eg).toFixed(3));
    const isBalanced = Math.abs(totalVarianceToman) === 0 && Math.abs(goldVarianceGrams18) < 0.005;

    const rec: DrawerReconciliation = {
      id: `dr_${Date.now()}`,
      date: new Date().toLocaleDateString('fa-IR'),
      shiftLabel: 'بستن صندوق روزانه',
      operatorName,
      expectedCashToman: ec,
      countedCashToman: cc,
      expectedPosToman: ep,
      countedPosToman: cp,
      expectedTransferToman: et,
      countedTransferToman: ct,
      expectedGoldDeltaGrams18: eg,
      countedGoldDeltaGrams18: cg,
      totalVarianceToman,
      goldVarianceGrams18,
      status: isBalanced ? 'تراز دقیق' : 'دارای مغایرت',
      notes: drawerNote.trim() || undefined,
    };
    onAddDrawerRecord(rec);
    onLogAudit(
      'فاکتور و حسابداری',
      `مغایرت‌گیری صندوق ثبت شد — وضعیت: ${rec.status} (اختلاف ریالی: ${totalVarianceToman.toLocaleString('fa-IR')})`
    );
    setDrawerNote('');
  };

  const filteredPieces = useMemo(() => {
    const q = serialQuery.trim().toLowerCase();
    if (!q) return serializedPieces;
    return serializedPieces.filter(
      (p) =>
        p.serialCode.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q)
    );
  }, [serializedPieces, serialQuery]);

  const totalOpenWholesaleGrams = wholesaleContracts
    .filter((c) => c.status === 'فعال / باز')
    .reduce((s, c) => s + c.lockedWeightGrams18, 0);

  return (
    <div className="space-y-6 panel-enter">
      {/* Header + 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card-3d zarban-kpi-emerald rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-teal-700 dark:text-teal-400">سفارش‌های فعال کارگاه</div>
          <div className="mt-1.5 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {workshopOrders.filter((o) => o.stage !== 'تحویل‌شده').length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">ساخت سفارشی BOM و تعمیرات</div>
        </div>
        <div className="card-3d zarban-kpi-amber rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-amber-700 dark:text-amber-400">قطعات پلمپ‌شده با سریال</div>
          <div className="mt-1.5 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {serializedPieces.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">ردیابی ضدسرقت QR و بارکد</div>
        </div>
        <div className="card-3d zarban-kpi-indigo rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-indigo-700 dark:text-indigo-400">تعهد باز بنکداری (گرم ۱۸)</div>
          <div className="mt-1.5 font-numeric text-2xl font-semibold text-slate-900 dark:text-white">
            {formatNumericLtr(totalOpenWholesaleGrams, 2)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            معادل ریالی: <span className="font-numeric">{formatToman(totalOpenWholesaleGrams * gram18)}</span> تومان
          </div>
        </div>
        <div className="card-3d zarban-kpi-rose rounded-xl border border-slate-200/80 dark:border-slate-800/80 zarban-card p-4">
          <div className="text-xs font-medium text-rose-700 dark:text-rose-400">آخرین مغایرت صندوق</div>
          <div className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
            {drawerRecords[0]?.status || 'ثبت نشده'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {drawerRecords[0] ? drawerRecords[0].date : 'آماده ثبت شیفت جدید'}
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'workshop' as OpsTab, label: 'کارگاه ساخت و تعمیرات (BOM)', icon: Hammer },
          { id: 'serials' as OpsTab, label: 'سریال‌گذاری QR و بارکد', icon: QrCode },
          { id: 'wholesale' as OpsTab, label: 'حواله و بیعانه بنکداری', icon: Handshake },
          { id: 'drawer' as OpsTab, label: 'مغایرت‌گیری صندوق روزانه', icon: Banknote },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors ${
                active
                  ? 'zarban-btn-primary'
                  : 'border border-slate-200 dark:border-slate-700 zarban-card text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Workshop BOM & Repairs */}
      {tab === 'workshop' && (
        <div className="space-y-5">
          <form onSubmit={handleAddOrder} className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4" />
              ثبت دستور ساخت یا تعمیر جدید (محاسبه خودکار پرت ذوب و سود خالص)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input value={woCustomer} onChange={(e) => setWoCustomer(e.target.value)} placeholder="نام مشتری" required className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm" />
              <input value={woTitle} onChange={(e) => setWoTitle(e.target.value)} placeholder="شرح قطعه یا تعمیر" required className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm" />
              <select value={woKind} onChange={(e) => setWoKind(e.target.value as WorkshopOrder['kind'])} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm">
                <option value="ساخت سفارشی (BOM)">ساخت سفارشی (BOM)</option>
                <option value="تعمیرات تخصصی">تعمیرات تخصصی</option>
                <option value="تغییر سایز و آبکاری">تغییر سایز و آبکاری</option>
              </select>
              <input value={woGoldsmith} onChange={(e) => setWoGoldsmith(e.target.value)} placeholder="نام استادکار / کارگاه" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm" />
              <label className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <span>وزن تحویلی خام (گرم)</span>
                <input type="number" step="0.01" value={woInW} onChange={(e) => setWoInW(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <span>وزن خروجی نهایی (گرم)</span>
                <input type="number" step="0.01" value={woOutW} onChange={(e) => setWoOutW(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <span>اجرت کارگاه (تومان)</span>
                <input type="number" value={woWage} onChange={(e) => setWoWage(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                <span>مبلغ توافقی مشتری (تومان)</span>
                <input type="number" value={woQuoted} onChange={(e) => setWoQuoted(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
            </div>
            <button type="submit" className="zarban-btn-primary rounded-lg px-4 py-2 text-xs sm:text-sm font-medium">
              ثبت سفارش در کارگاه
            </button>
          </form>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-right">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3">کد و قطعه</th>
                  <th className="p-3">مشتری / استادکار</th>
                  <th className="p-3">وزن ورود → خروج</th>
                  <th className="p-3">پرت / کسر ذوب</th>
                  <th className="p-3">سود واقعی تخمینی</th>
                  <th className="p-3">مرحله اجرا</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {workshopOrders.map((o) => {
                  const econ = computeOrderEconomics(o, gram18);
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{o.itemTitle}</div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-numeric">{o.orderCode}</span> · {o.kind}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="text-slate-800 dark:text-slate-200">{o.customerName}</div>
                        <div className="text-[11px] text-slate-500">{o.goldsmithName}</div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span className="font-numeric">{formatNumericLtr(o.inputWeightGrams, 2)}</span> →{' '}
                        <span className="font-numeric">{formatNumericLtr(o.outputWeightGrams, 2)}</span> گرم
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span className={`font-numeric font-medium ${econ.withinAllowance ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                          {formatNumericLtr(econ.burnLossGrams, 2)}g ({formatNumericLtr(econ.actualWastagePct, 1)}%)
                        </span>
                        <div className="text-[11px] text-slate-500">
                          {econ.withinAllowance ? 'در بازه مجاز' : 'بالاتر از سقف مجاز'}
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className={`font-numeric font-semibold ${econ.netMarginToman >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                          {formatToman(econ.netMarginToman)}
                        </div>
                        <div className="text-[11px] text-slate-500">حاشیه <span className="font-numeric">{formatNumericLtr(econ.netMarginPct, 1)}%</span></div>
                      </td>
                      <td className="p-3">
                        <select
                          value={o.stage}
                          onChange={(e) => handleStageChange(o.id, e.target.value as WorkshopStage)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Serialized QR/Barcode Registry */}
      {tab === 'serials' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                value={serialQuery}
                onChange={(e) => setSerialQuery(e.target.value)}
                placeholder="جستجوی سریال، عنوان یا محل نگهداری (مثلاً ZRB-750)..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 zarban-card pr-9 pl-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 zarban-card px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 no-print"
            >
              <Printer className="w-4 h-4" />
              چاپ برچسب‌ها
            </button>
          </div>

          <form onSubmit={handleAddPiece} className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-5 space-y-3 no-print">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">صدور سریال و برچسب QR ضدسرقت جدید</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
              <input value={spTitle} onChange={(e) => setSpTitle(e.target.value)} placeholder="عنوان قطعه" required className="lg:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs" />
              <select value={spClass} onChange={(e) => setSpClass(e.target.value as GoldCategoryClass)} className="lg:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-xs">
                {GOLD_CLASSES.map((gc) => <option key={gc} value={gc}>{gc}</option>)}
              </select>
              <input type="number" step="0.01" value={spWeight} onChange={(e) => setSpWeight(e.target.value)} placeholder="وزن (گرم)" title="وزن (گرم)" className="lg:col-span-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 font-numeric text-xs" />
              <input type="number" value={spPurity} onChange={(e) => setSpPurity(e.target.value)} placeholder="عیار" title="عیار" className="lg:col-span-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 font-numeric text-xs" />
              <input type="number" step="0.1" value={spFee} onChange={(e) => setSpFee(e.target.value)} placeholder="اجرت %" title="اجرت %" className="lg:col-span-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-2 font-numeric text-xs" />
              <input value={spLocation} onChange={(e) => setSpLocation(e.target.value)} placeholder="ویترین / گنجینه" className="lg:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs" />
              <button type="submit" className="lg:col-span-2 zarban-btn-primary rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap">صدور پلمپ و QR</button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPieces.map((piece) => (
              <div key={piece.id} className="card-3d rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-4 flex items-start gap-4 print-surface">
                <PieceQr code={piece.serialCode} />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{piece.title}</div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
                      {piece.status}
                    </span>
                  </div>
                  <div className="font-numeric text-xs font-semibold zarban-text-brand">{piece.serialCode}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    وزن: <span className="font-numeric font-medium">{formatNumericLtr(piece.weightGrams, 2)}</span> گرم · عیار:{' '}
                    <span className="font-numeric font-medium">{piece.purity}</span> · اجرت:{' '}
                    <span className="font-numeric">{piece.makingFeePct}%</span>
                  </div>
                  <div className="text-[11px] text-slate-500">محل: {piece.location} · پلمپ: {piece.sealedAt}</div>
                  <div className="pt-1 flex items-center justify-between gap-3">
                    <PieceBarcode code={piece.serialCode} />
                    <button
                      type="button"
                      onClick={() => handleVerifyPiece(piece.id, piece.serialCode)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0 no-print"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      استعلام ({piece.verifiedCount.toLocaleString('fa-IR')})
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Wholesale B2B Deposits & Forward Contracts */}
      {tab === 'wholesale' && (
        <div className="space-y-5">
          <form onSubmit={handleAddContract} className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">ثبت حواله یا بیعانه عمده‌فروشی بنکداری (قفل فی چندارزی)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <input value={wcParty} onChange={(e) => setWcParty(e.target.value)} placeholder="نام بنکدار / همکار" required className="lg:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs" />
              <select value={wcDir} onChange={(e) => setWcDir(e.target.value as WholesaleContract['direction'])} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-xs">
                <option value="خرید عمده (بیعانه)">خرید عمده (بیعانه)</option>
                <option value="فروش عمده (حواله)">فروش عمده (حواله)</option>
              </select>
              <select value={wcType} onChange={(e) => setWcType(e.target.value as WholesaleContract['goldType'])} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-2 text-xs">
                <option value="آبشده">آبشده</option>
                <option value="سکه بانکی">سکه بانکی</option>
                <option value="شمش ۲۴ عیار">شمش ۲۴ عیار</option>
              </select>
              <input type="number" step="0.1" value={wcWeight} onChange={(e) => setWcWeight(e.target.value)} placeholder="وزن معادل ۱۸" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-xs" />
              <input type="number" value={wcDeposit} onChange={(e) => setWcDeposit(e.target.value)} placeholder="بیعانه (تومان)" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-xs" />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs text-slate-600 dark:text-slate-400 inline-flex items-center gap-2">
                <span>فی قفل‌شده هر گرم ۱۸:</span>
                <input type="number" value={wcFee} onChange={(e) => setWcFee(e.target.value)} className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-numeric text-xs" />
              </label>
              <button type="submit" className="zarban-btn-primary rounded-lg px-4 py-2 text-xs font-medium">ثبت قرارداد بنکداری</button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-right">
              <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="p-3">شماره قرارداد / همکار</th>
                  <th className="p-3">نوع معامله</th>
                  <th className="p-3">وزن و فی قفل‌شده</th>
                  <th className="p-3">ارزش دلاری معادل</th>
                  <th className="p-3">بیعانه / مانده</th>
                  <th className="p-3">وضعیت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {wholesaleContracts.map((c) => {
                  const total = Math.round(c.lockedWeightGrams18 * c.lockedFeePerGram18);
                  const remaining = Math.max(0, total - c.depositToman);
                  const usdEq = rates.usdToman > 0 ? total / rates.usdToman : 0;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{c.counterpartyName}</div>
                        <div className="text-[11px] font-numeric text-slate-500">{c.contractCode}</div>
                      </td>
                      <td className="p-3">
                        <div>{c.direction}</div>
                        <div className="text-[11px] text-slate-500">{c.goldType} · سررسید {c.settlementDueDate}</div>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="font-numeric font-medium">{formatNumericLtr(c.lockedWeightGrams18, 2)} گرم</div>
                        <div className="text-[11px] text-slate-500">فی: <span className="font-numeric">{formatToman(c.lockedFeePerGram18)}</span></div>
                      </td>
                      <td className="p-3 font-numeric whitespace-nowrap text-slate-700 dark:text-slate-300">
                        ${formatNumericLtr(usdEq, 0)}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <div className="text-emerald-700 dark:text-emerald-400 text-[11px]">بیعانه: <span className="font-numeric">{formatToman(c.depositToman)}</span></div>
                        <div className="font-numeric font-semibold text-slate-900 dark:text-white">{formatToman(remaining)}</div>
                      </td>
                      <td className="p-3">
                        <select
                          value={c.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as WholesaleContract['status'];
                            onUpdateWholesaleContracts(
                              wholesaleContracts.map((item) => (item.id === c.id ? { ...item, status: nextStatus } : item))
                            );
                            onLogAudit('فاکتور و حسابداری', `تغییر وضعیت قرارداد ${c.contractCode} به ${nextStatus}`);
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs"
                        >
                          <option value="فعال / باز">فعال / باز</option>
                          <option value="تسویه‌شده">تسویه‌شده</option>
                          <option value="لغو‌شده">لغو‌شده</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Daily Shift Cash/POS/Gold Drawer Reconciliation */}
      {tab === 'drawer' && (
        <div className="space-y-5">
          <form onSubmit={handleDrawerSubmit} className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">ثبت مغایرت‌گیری و بستن صندوق پایان شیفت</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span>نقد سیستمی (تومان)</span>
                <input type="number" value={expCash} onChange={(e) => setExpCash(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>نقد شمارش‌شده (تومان)</span>
                <input type="number" value={cntCash} onChange={(e) => setCntCash(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>کارت‌خوان POS سیستمی</span>
                <input type="number" value={expPos} onChange={(e) => setExpPos(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>گزارش دستگاه POS شاپرک</span>
                <input type="number" value={cntPos} onChange={(e) => setCntPos(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>واریز پایا/کارت‌به‌کارت سیستمی</span>
                <input type="number" value={expTrf} onChange={(e) => setExpTrf(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>واریز واقعی صورتحساب بانکی</span>
                <input type="number" value={cntTrf} onChange={(e) => setCntTrf(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>تراز طلای سیستمی (گرم ۱۸)</span>
                <input type="number" step="0.01" value={expGold} onChange={(e) => setExpGold(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
              <label className="space-y-1">
                <span>تراز طلای واقعی باسکول (گرم ۱۸)</span>
                <input type="number" step="0.01" value={cntGold} onChange={(e) => setCntGold(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-numeric text-sm" />
              </label>
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              <input value={drawerNote} onChange={(e) => setDrawerNote(e.target.value)} placeholder="یادداشت حسابرس / صندوقدار..." className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs" />
              <button type="submit" className="zarban-btn-primary rounded-lg px-4 py-2 text-xs sm:text-sm font-medium">ثبت و تایید تراز صندوق</button>
            </div>
          </form>

          <div className="space-y-3">
            {drawerRecords.map((rec) => (
              <div key={rec.id} className="rounded-xl border border-slate-200/80 dark:border-slate-800 zarban-card p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                    {rec.status === 'تراز دقیق' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                    )}
                    {rec.shiftLabel} — {rec.date}
                  </div>
                  <div className="text-xs text-slate-500">متصدی: {rec.operatorName}{rec.notes ? ` · ${rec.notes}` : ''}</div>
                </div>
                <div className="flex items-center gap-5 text-xs">
                  <div>
                    <div className="text-slate-500">اختلاف ریالی</div>
                    <div className={`font-numeric font-bold ${rec.totalVarianceToman === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                      {formatToman(rec.totalVarianceToman)} تومان
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">اختلاف وزنی</div>
                    <div className={`font-numeric font-bold ${rec.goldVarianceGrams18 === 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                      {formatNumericLtr(rec.goldVarianceGrams18, 3)} گرم
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
