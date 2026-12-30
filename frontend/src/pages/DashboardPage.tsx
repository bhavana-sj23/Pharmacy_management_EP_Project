import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auditApi, orgApi, inventoryApi, batchApi, posApi, analyticsApi } from '../services/api';
import type { AuditLogItem, ExpirySummary, CashRegisterSession, DemandAlert, SeasonalSurgeItem } from '../types';
import { 
  ShoppingCart, 
  Package, 
  Store, 
  ShieldCheck, 
  ArrowRight,
  Activity,
  Clock,
  Layers,
  Brain,
  TrendingDown,
  TrendingUp,
  CloudRain,
  Snowflake,
  Zap,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  FileText,
  Cross
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user, activeBranch, branches, hasPermission } = useAuth();
  const navigate = useNavigate();

  const [recentLogs, setRecentLogs] = useState<AuditLogItem[]>([]);
  const [storeInfo, setStoreInfo] = useState<any>(null);
  const [totalProducts, setTotalProducts] = useState<number>(0);
  const [expirySummary, setExpirySummary] = useState<ExpirySummary | null>(null);
  const [registerSession, setRegisterSession] = useState<CashRegisterSession | null>(null);
  const [todayBillsCount, setTodayBillsCount] = useState<number>(0);

  // AI demand alerts & seasonal surge
  const [aiTab, setAiTab] = useState<'alerts' | 'seasonal'>('alerts');
  const [demandAlerts, setDemandAlerts] = useState<DemandAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [season, setSeason] = useState<'monsoon' | 'winter'>('monsoon');
  const [seasonalItems, setSeasonalItems] = useState<SeasonalSurgeItem[]>([]);
  const [seasonalLoading, setSeasonalLoading] = useState(false);
  const [poToast, setPoToast] = useState<{ success: boolean; msg: string } | null>(null);
  const [generatingPO, setGeneratingPO] = useState<string | null>(null); // product_id being processed

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [orgRes, prodRes, expRes, regRes, invRes, logsRes] = await Promise.allSettled([
          orgApi.getOrganization(),
          inventoryApi.listProducts({ per_page: 1 }),
          batchApi.getExpirySummary(),
          posApi.getCurrentRegister(),
          posApi.listInvoices({ per_page: 1 }),
          hasPermission('audit:read') ? auditApi.listLogs(1, 6) : Promise.resolve(null),
        ]);

        if (orgRes.status === 'fulfilled' && orgRes.value) setStoreInfo(orgRes.value.organization);
        if (prodRes.status === 'fulfilled' && prodRes.value) setTotalProducts(prodRes.value.total);
        if (expRes.status === 'fulfilled' && expRes.value) setExpirySummary(expRes.value);
        if (regRes.status === 'fulfilled' && regRes.value) setRegisterSession(regRes.value.session);
        if (invRes.status === 'fulfilled' && invRes.value) setTodayBillsCount(invRes.value.total);
        if (logsRes.status === 'fulfilled' && logsRes.value) setRecentLogs(logsRes.value.items);
      } catch (err) {
        console.error('Failed to load dashboard data', err);
      }
    };
    loadDashboardData();
  }, [hasPermission]);

  // Load AI demand alerts
  useEffect(() => {
    const loadAlerts = async () => {
      setAlertsLoading(true);
      try {
        const res = await analyticsApi.getDemandForecast(activeBranch?.id, 7);
        setDemandAlerts(res.alerts || []);
      } catch {
        setDemandAlerts([]);
      } finally {
        setAlertsLoading(false);
      }
    };
    loadAlerts();
  }, [activeBranch?.id]);

  // Load AI seasonal surge simulation
  useEffect(() => {
    const loadSeasonal = async () => {
      setSeasonalLoading(true);
      try {
        const res = await analyticsApi.getSeasonalSurge(activeBranch?.id, season, 6);
        setSeasonalItems(res.items || []);
      } catch {
        setSeasonalItems([]);
      } finally {
        setSeasonalLoading(false);
      }
    };
    loadSeasonal();
  }, [activeBranch?.id, season]);

  const handleAutoPO = async (productId: string, productName: string, supplierId: string | undefined, qty: number) => {
    if (!supplierId) {
      setPoToast({ success: false, msg: `No supplier linked to ${productName}. Please link one first.` });
      setTimeout(() => setPoToast(null), 4000);
      return;
    }
    setGeneratingPO(productId);
    try {
      await analyticsApi.autoGeneratePO({
        product_id: productId,
        supplier_id: supplierId,
        qty: Math.max(1, qty),
        branch_id: activeBranch?.id,
      });
      setPoToast({ success: true, msg: `Draft PO created for ${productName} (${Math.max(1, qty)} units)` });
      setTimeout(() => setPoToast(null), 4000);
    } catch (err: any) {
      setPoToast({ success: false, msg: err?.error?.message || `Failed to create PO for ${productName}` });
      setTimeout(() => setPoToast(null), 4000);
    } finally {
      setGeneratingPO(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Top Light-Mint Pharmacy Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/70 rounded-2xl sm:rounded-3xl p-4 sm:p-7 lg:p-8 text-slate-900 shadow-sm border border-emerald-200/80">
        {/* Soft mint decorative wave & glow */}
        <div className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 bg-emerald-200/35 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-1/4 w-72 h-72 bg-teal-200/30 rounded-full blur-3xl" />
        <svg
          className="pointer-events-none hidden lg:block absolute right-0 bottom-0 h-full w-1/2 text-emerald-100/70"
          viewBox="0 0 400 300"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M120,0 C180,90 80,200 180,300 L400,300 L400,0 Z"
            fill="currentColor"
          />
        </svg>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
          {/* Left Column: Branding, KPI Cards & Quick Launch */}
          <div className="lg:col-span-7 space-y-3.5 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-wider bg-emerald-100/90 text-emerald-800 px-3 py-1 rounded-full border border-emerald-300/80">
                <Store className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="truncate max-w-[200px] sm:max-w-none">
                  {activeBranch?.name || 'Main Store Counter'} ({activeBranch?.code || 'MAIN'})
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-slate-700 bg-white/90 px-3 py-1 rounded-full border border-slate-200/90 shadow-2xs">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                GST &amp; Drug Law Compliant
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-sm shrink-0">
                  <Cross className="w-5 h-5 sm:w-6 sm:h-6 fill-white" />
                </div>
                <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">
                  AI-Powered Multi-Branch Pharmacy Management System
                </h1>
              </div>
              <p className="text-slate-600 text-xs sm:text-sm mt-2 max-w-2xl leading-relaxed">
                Welcome back, <strong className="text-emerald-700 font-semibold">{user?.full_name}</strong> ({user?.role?.display_name}).
                <span className="block sm:inline"> Live inventory, smart batch allocation, and sales tax invoicing are active for this counter.</span>
              </p>
            </div>

            {/* 4 Pastel Live KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
              <div className="bg-emerald-50/90 backdrop-blur-xs p-2.5 sm:p-3 rounded-xl border border-emerald-200/80 shadow-2xs flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                  <Package className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-slate-500 block font-medium truncate">Total Catalog</span>
                  <span className="text-sm sm:text-base font-extrabold text-slate-900 block truncate">{totalProducts} Products</span>
                </div>
              </div>

              <div className="bg-amber-50/90 backdrop-blur-xs p-2.5 sm:p-3 rounded-xl border border-amber-200/80 shadow-2xs flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-white border border-amber-200 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4 text-amber-600" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-slate-500 block font-medium truncate">Near Expiry (≤30D)</span>
                  <span className="text-sm sm:text-base font-extrabold text-amber-700 block truncate">
                    {expirySummary ? expirySummary.expiring_30.count : '0'} Batches
                  </span>
                </div>
              </div>

              <div className="bg-sky-50/90 backdrop-blur-xs p-2.5 sm:p-3 rounded-xl border border-sky-200/80 shadow-2xs flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-white border border-sky-200 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-sky-600" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-slate-500 block font-medium truncate">Bills Issued</span>
                  <span className="text-sm sm:text-base font-extrabold text-sky-900 block truncate">{todayBillsCount} Invoices</span>
                </div>
              </div>

              <div className="bg-purple-50/90 backdrop-blur-xs p-2.5 sm:p-3 rounded-xl border border-purple-200/80 shadow-2xs flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-white border border-purple-200 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-purple-600" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] sm:text-[11px] text-slate-500 block font-medium truncate">Till Status</span>
                  <span className="text-sm sm:text-base font-extrabold text-purple-800 block truncate">
                    {registerSession && registerSession.status === 'open' ? 'Shift Active' : 'Till Closed'}
                  </span>
                </div>
              </div>
            </div>

            {hasPermission('pos:read') && (
              <div className="pt-1">
                <button
                  onClick={() => navigate('/pos')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 font-bold text-white shadow-md shadow-emerald-900/15 hover:shadow-lg transition-all text-xs sm:text-sm group cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4 group-hover:scale-110 transition-transform" />
                  <span>Launch POS Counter Terminal</span>
                  <kbd className="bg-emerald-950/50 border border-emerald-400/30 px-2 py-0.5 rounded-md text-xs font-mono font-semibold ml-1">
                    F2
                  </kbd>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Clean Responsive Pharmacy Counter Illustration */}
          <div className="lg:col-span-5 flex items-center justify-center relative">
            <div className="w-full max-w-[380px] sm:max-w-[420px] lg:max-w-full rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-600/10 via-teal-50/70 to-white border border-emerald-200/60 p-3 sm:p-4 shadow-inner">
              <svg
                viewBox="0 0 420 250"
                className="w-full h-auto drop-shadow-sm"
                role="img"
                aria-label="Modern pharmacy counter with POS terminal, receipt printer, barcode scanner, and medicine shelves"
              >
                <defs>
                  <linearGradient id="wallGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#059669" />
                    <stop offset="100%" stopColor="#0f766e" />
                  </linearGradient>
                  <linearGradient id="deskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#047857" />
                  </linearGradient>
                </defs>

                {/* Background pharmacy wall & shelves */}
                <rect x="130" y="10" width="280" height="175" rx="18" fill="url(#wallGrad)" opacity="0.92" />
                {/* Glowing Medical Cross on Wall */}
                <rect x="155" y="34" width="46" height="46" rx="10" fill="#ecfdf5" opacity="0.22" />
                <path d="M174 42 h8 v11 h11 v8 h-11 v11 h-8 v-11 h-11 v-8 h11 z" fill="#ffffff" />

                {/* Medicine Shelves */}
                <rect x="220" y="28" width="172" height="8" rx="3" fill="#ecfdf5" opacity="0.85" />
                <rect x="220" y="72" width="172" height="8" rx="3" fill="#ecfdf5" opacity="0.85" />
                <rect x="220" y="116" width="172" height="8" rx="3" fill="#ecfdf5" opacity="0.85" />

                {/* Shelf Boxes */}
                <rect x="228" y="12" width="22" height="16" rx="2" fill="#bfdbfe" />
                <rect x="256" y="14" width="18" height="14" rx="2" fill="#fde68a" />
                <rect x="282" y="12" width="26" height="16" rx="2" fill="#ffffff" />
                <rect x="316" y="13" width="20" height="15" rx="2" fill="#a7f3d0" />
                <rect x="344" y="12" width="32" height="16" rx="2" fill="#e0f2fe" />

                <rect x="230" y="54" width="26" height="18" rx="2" fill="#ffffff" />
                <rect x="262" y="56" width="22" height="16" rx="2" fill="#93c5fd" />
                <rect x="292" y="54" width="24" height="18" rx="2" fill="#d1fae5" />
                <rect x="324" y="55" width="20" height="17" rx="2" fill="#fef3c7" />
                <rect x="352" y="54" width="28" height="18" rx="2" fill="#ffffff" />

                <rect x="228" y="98" width="28" height="18" rx="2" fill="#a7f3d0" />
                <rect x="264" y="100" width="22" height="16" rx="2" fill="#ffffff" />
                <rect x="294" y="98" width="26" height="18" rx="2" fill="#bae6fd" />
                <rect x="328" y="99" width="24" height="17" rx="2" fill="#ffffff" />

                {/* Decorative potted plant on left */}
                <ellipse cx="46" cy="176" rx="18" ry="6" fill="#cbd5e1" opacity="0.5" />
                <rect x="36" y="150" width="20" height="24" rx="4" fill="#e2e8f0" />
                <circle cx="46" cy="134" r="14" fill="#34d399" opacity="0.7" />
                <circle cx="36" cy="142" r="10" fill="#10b981" opacity="0.75" />
                <circle cx="56" cy="142" r="10" fill="#6ee7b7" opacity="0.75" />

                {/* White Countertop & Emerald Desk */}
                <rect x="16" y="176" width="388" height="14" rx="6" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
                <path d="M24 190 h372 v50 a12 12 0 0 1 -12 12 h-348 a12 12 0 0 1 -12 -12 z" fill="url(#deskGrad)" />

                {/* Medicine Box, Syrup Bottle & Blister Pack on Counter */}
                <rect x="44" y="148" width="48" height="28" rx="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
                <rect x="44" y="167" width="48" height="9" fill="#10b981" />
                <path d="M65 153 h5 v4 h4 v5 h-4 v4 h-5 v-4 h-4 v-5 h4 z" fill="#059669" />

                {/* Syrup Bottle */}
                <rect x="102" y="138" width="22" height="38" rx="4" fill="#78350f" />
                <rect x="106" y="130" width="14" height="8" rx="2" fill="#cbd5e1" />
                <rect x="104" y="150" width="18" height="14" rx="1" fill="#fef3c7" />

                {/* Blister Pack */}
                <rect x="92" y="164" width="42" height="12" rx="4" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="1" />
                <circle cx="101" cy="170" r="3" fill="#0284c7" />
                <circle cx="113" cy="170" r="3" fill="#0284c7" />
                <circle cx="125" cy="170" r="3" fill="#0284c7" />

                {/* POS Touchscreen Terminal */}
                <path d="M188 176 l10 -34 h22 l10 34 z" fill="#334155" />
                <rect x="156" y="90" width="106" height="68" rx="8" fill="#0f172a" stroke="#334155" strokeWidth="2" />
                <rect x="163" y="97" width="92" height="52" rx="4" fill="#ecfdf5" />
                <rect x="168" y="102" width="52" height="8" rx="2" fill="#10b981" />
                <rect x="168" y="114" width="82" height="6" rx="2" fill="#cbd5e1" />
                <rect x="168" y="124" width="64" height="6" rx="2" fill="#cbd5e1" />
                <rect x="218" y="135" width="32" height="10" rx="3" fill="#059669" />

                {/* Thermal Receipt Printer */}
                <rect x="278" y="148" width="56" height="28" rx="6" fill="#1e293b" />
                <polygon points="292,148 320,148 324,126 296,126" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
                <line x1="298" y1="133" x2="318" y2="133" stroke="#94a3b8" strokeWidth="1.5" />
                <line x1="296" y1="139" x2="314" y2="139" stroke="#cbd5e1" strokeWidth="1.5" />

                {/* Handheld Barcode Scanner */}
                <path d="M356 176 l8 -32 l18 -6 l4 12 l-16 6 l-4 20 z" fill="#1e293b" />
                <rect x="346" y="170" width="26" height="6" rx="3" fill="#334155" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* ── AI Co-Pilot: Demand Forecast & Stockout Alerts ─────────────────── */}
      <div className="bg-gradient-to-br from-amber-950/90 via-orange-950/80 to-rose-950/80 rounded-2xl sm:rounded-3xl p-5 sm:p-7 text-white shadow-xl border border-amber-500/30 relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute -top-16 -right-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 rounded-xl border border-amber-400/30">
              <Brain className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                AI Co-Pilot
                <span className="text-[10px] font-mono bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-400/30 uppercase tracking-wider">AI</span>
              </h2>
              <p className="text-xs text-amber-200/70">Demand Forecast · Stockout Prevention · Auto-PO</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Tab Switcher */}
            <div className="flex items-center bg-black/25 p-1 rounded-xl border border-amber-500/20">
              <button
                onClick={() => setAiTab('alerts')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                  aiTab === 'alerts'
                    ? 'bg-amber-500 text-amber-950 shadow-xs'
                    : 'text-amber-200/80 hover:text-white'
                }`}
              >
                Stockout Alerts ({demandAlerts.length})
              </button>
              <button
                onClick={() => setAiTab('seasonal')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${
                  aiTab === 'seasonal'
                    ? 'bg-amber-500 text-amber-950 shadow-xs'
                    : 'text-amber-200/80 hover:text-white'
                }`}
              >
                {season === 'monsoon' ? <CloudRain className="w-3.5 h-3.5" /> : <Snowflake className="w-3.5 h-3.5" />}
                Seasonal Surge
              </button>
            </div>
            {aiTab === 'alerts' && demandAlerts.length > 0 && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-rose-500/20 text-rose-300 px-3 py-1.5 rounded-full border border-rose-400/30">
                <AlertTriangle className="w-3.5 h-3.5" />
                {demandAlerts.filter(a => a.urgency === 'CRITICAL').length} Critical
              </span>
            )}
          </div>
        </div>

        {/* PO Toast */}
        {poToast && (
          <div className={`relative z-20 mb-4 flex items-center gap-2 text-sm font-medium px-4 py-3 rounded-xl border ${
            poToast.success
              ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200'
              : 'bg-rose-500/20 border-rose-400/30 text-rose-200'
          }`}>
            {poToast.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            {poToast.msg}
          </div>
        )}

        {/* Alerts / Seasonal Surge Body */}
        <div className="relative z-10">
          {aiTab === 'alerts' ? (
            alertsLoading ? (
              <div className="flex items-center justify-center py-10 text-amber-300/60 text-sm gap-2">
                <Activity className="w-4 h-4 animate-pulse" />
                Analyzing sales velocity…
              </div>
            ) : demandAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-amber-200/50 text-sm gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400/60" />
                <span>All stock levels healthy — no alerts for the next 7 days 🎉</span>
              </div>
            ) : (
              <div className="space-y-3">
                {demandAlerts.map(alert => (
                  <div
                    key={alert.product_id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border transition ${
                      alert.urgency === 'CRITICAL'
                        ? 'bg-rose-900/40 border-rose-500/40 hover:border-rose-400/60'
                        : 'bg-amber-900/30 border-amber-500/30 hover:border-amber-400/50'
                    }`}
                  >
                    {/* Info */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`mt-0.5 p-1.5 rounded-lg shrink-0 ${alert.urgency === 'CRITICAL' ? 'bg-rose-500/20' : 'bg-amber-500/20'}`}>
                        <TrendingDown className={`w-4 h-4 ${alert.urgency === 'CRITICAL' ? 'text-rose-300' : 'text-amber-300'}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{alert.product_name}</p>
                        <p className="text-xs text-amber-200/70 mt-0.5">
                          Stock: <span className="font-bold text-white">{alert.current_stock}</span> units ·
                          Velocity: <span className="font-bold text-white">{alert.daily_velocity}</span>/day ·
                          Runs out in: <span className={`font-bold ${alert.urgency === 'CRITICAL' ? 'text-rose-300' : 'text-amber-300'}`}>{alert.days_left}d</span>
                        </p>
                        <p className="text-xs text-amber-200/50 mt-0.5">
                          Supplier: {alert.supplier_name} · Risk: <span className={`font-medium ${alert.risk_label === 'Critical' ? 'text-rose-300' : 'text-amber-300'}`}>{alert.risk_label}</span>
                        </p>
                      </div>
                    </div>

                    {/* Badges + CTA */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                        alert.urgency === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                      }`}>
                        {alert.urgency}
                      </span>
                      <button
                        onClick={() => handleAutoPO(alert.product_id, alert.product_name, alert.supplier_id, alert.recommended_order_qty)}
                        disabled={generatingPO === alert.product_id}
                        className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-amber-700 text-amber-950 px-3 py-1.5 rounded-lg transition shrink-0"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        {generatingPO === alert.product_id ? 'Creating…' : `Auto-PO (${alert.recommended_order_qty})`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-3">
              {/* Season Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <p className="text-xs text-amber-200/80">
                  Simulates upcoming <strong className="text-white capitalize">{season}</strong> demand using seasonal demand signals.
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setSeason('monsoon')}
                    className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-lg border transition ${
                      season === 'monsoon'
                        ? 'bg-sky-500/25 text-sky-200 border-sky-400/50'
                        : 'bg-black/20 text-amber-200/70 border-amber-500/20 hover:text-white'
                    }`}
                  >
                    <CloudRain className="w-3.5 h-3.5" />
                    Monsoon
                  </button>
                  <button
                    onClick={() => setSeason('winter')}
                    className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-lg border transition ${
                      season === 'winter'
                        ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/50'
                        : 'bg-black/20 text-amber-200/70 border-amber-500/20 hover:text-white'
                    }`}
                  >
                    <Snowflake className="w-3.5 h-3.5" />
                    Winter
                  </button>
                </div>
              </div>

              {seasonalLoading ? (
                <div className="flex items-center justify-center py-10 text-amber-300/60 text-sm gap-2">
                  <Activity className="w-4 h-4 animate-pulse" />
                  Simulating {season} demand…
                </div>
              ) : seasonalItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-amber-200/50 text-sm">
                  No active stock found for seasonal simulation.
                </div>
              ) : (
                seasonalItems.map(item => (
                  <div
                    key={item.product_id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border bg-amber-900/25 border-amber-500/30 hover:border-amber-400/50 transition"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 p-1.5 rounded-lg shrink-0 bg-sky-500/20">
                        <TrendingUp className="w-4 h-4 text-sky-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{item.product_name}</p>
                        <p className="text-xs text-amber-200/70 mt-0.5">
                          Stock: <span className="font-bold text-white">{item.current_stock}</span> ·
                          Now: <span className="font-bold text-white">{item.baseline_velocity}</span>/day →
                          <span className="capitalize"> {item.target_season}</span>: <span className="font-bold text-sky-300">{item.seasonal_velocity}</span>/day
                        </p>
                        <p className="text-xs text-amber-200/50 mt-0.5">Supplier: {item.supplier_name}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                        item.surge_pct > 0
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                          : 'bg-slate-500/20 text-slate-300 border-slate-400/30'
                      }`}>
                        {item.surge_pct >= 0 ? `+${item.surge_pct}%` : `${item.surge_pct}%`}
                      </span>
                      {item.pre_season_order_qty > 0 && (
                        <button
                          onClick={() => handleAutoPO(item.product_id, item.product_name, item.supplier_id, item.pre_season_order_qty)}
                          disabled={generatingPO === item.product_id}
                          className="inline-flex items-center gap-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 disabled:bg-amber-700 text-amber-950 px-3 py-1.5 rounded-lg transition shrink-0"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          {generatingPO === item.product_id ? 'Creating…' : `Pre-Order (${item.pre_season_order_qty})`}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Quick Action Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div 
          onClick={() => hasPermission('pos:read') && navigate('/pos')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <ShoppingCart className="w-6 h-6" />
            </div>
            <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">
              F2
            </span>
          </div>
          <h3 className="mt-4 font-bold text-slate-900 text-base">Smart POS Billing</h3>
          <p className="text-xs text-slate-500 mt-1">Barcode scanner, Smart batch allocation, thermal receipt print.</p>
        </div>

        <div 
          onClick={() => hasPermission('inventory:read') && navigate('/inventory')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 bg-sky-50 text-sky-600 rounded-xl group-hover:bg-sky-600 group-hover:text-white transition-colors">
              <Package className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full border border-sky-100">
              {totalProducts} Items
            </span>
          </div>
          <h3 className="mt-4 font-bold text-slate-900 text-base">Inventory &amp; Batches</h3>
          <p className="text-xs text-slate-500 mt-1">Medicines, general store goods, MRP &amp; pricing rules, low-stock threshold.</p>
        </div>

        <div 
          onClick={() => hasPermission('inventory:read') && navigate('/batches')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-amber-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Clock className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full">Expiry Batches</span>
          </div>
          <h3 className="mt-4 font-bold text-slate-900 text-base">Expiry Tracking</h3>
          <p className="text-xs text-slate-500 mt-1">30/60/90-day expiry buckets, quarantine expired drugs, adjust stock.</p>
        </div>

        <div 
          onClick={() => hasPermission('purchases:read') && navigate('/purchases')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Layers className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-100">
              Inward Stock
            </span>
          </div>
          <h3 className="mt-4 font-bold text-slate-900 text-base">Purchases &amp; Receiving</h3>
          <p className="text-xs text-slate-500 mt-1">Wholesale pharma distributors, invoice capture, batch allocation.</p>
        </div>
      </div>

      {/* Compliance & Audit Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Compliance Details */}
        <div className="lg:col-span-1 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-bold text-base border-b border-slate-100 pb-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            <span>Store Compliance &amp; Licences</span>
          </div>

          <div className="space-y-3.5 text-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Store Legal Name</div>
              <div className="font-semibold text-slate-800 mt-0.5">{storeInfo?.legal_name || 'AI-Powered Multi-Branch Pharmacy Management System'}</div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">GSTIN</div>
              <div className="font-mono font-bold text-slate-800 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200 inline-block mt-0.5">
                {storeInfo?.gstin || '29ABCDE1234F1Z5'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <div className="text-[10px] font-bold uppercase text-slate-400">Form 20B Licence</div>
                <div className="font-mono text-xs font-bold text-slate-800 mt-1">
                  {storeInfo?.dl_number_20b || 'KA-B1-20B-128456'}
                </div>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <div className="text-[10px] font-bold uppercase text-slate-400">Form 21B Licence</div>
                <div className="font-mono text-xs font-bold text-slate-800 mt-1">
                  {storeInfo?.dl_number_21b || 'KA-B1-21B-128457'}
                </div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                Configured Branches ({branches.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {branches.map(b => (
                  <span key={b.id} className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-medium border border-slate-200">
                    {b.name} ({b.code})
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Immutable Audit Feed */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div className="flex items-center space-x-2 text-slate-900 font-bold text-base">
                <Activity className="w-5 h-5 text-emerald-600" />
                <span>Live Security &amp; Activity Trail</span>
              </div>
              {hasPermission('audit:read') && (
                <button
                  onClick={() => navigate('/audit-logs')}
                  className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
                >
                  <span>View Full Audit Log</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {recentLogs.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-400">
                No recent activity recorded or audit permission not granted.
              </div>
            ) : (
              <div className="space-y-2">
                {recentLogs.map((log) => (
                  <div 
                    key={log.id} 
                    className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs hover:bg-slate-100/60 transition"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-white text-slate-800 border border-slate-200 font-bold shrink-0">
                        {log.action}
                      </span>
                      <span className="text-slate-700 font-medium truncate">{log.details || log.resource_type}</span>
                    </div>
                    <div className="flex items-center space-x-3 text-slate-400 shrink-0">
                      <span className="font-semibold text-slate-600">{log.user_name || 'System'}</span>
                      <span className="font-mono text-[11px]">
                        {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-400 flex items-center justify-between">
            <span>Immutable tamper-evident ledger compliant with Indian Drug Rules</span>
            <span className="flex items-center space-x-1.5 text-emerald-600 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Encrypted at Rest</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

