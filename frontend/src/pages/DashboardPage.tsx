import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { auditApi, orgApi, inventoryApi, batchApi, posApi } from '../services/api';
import type { AuditLogItem, ExpirySummary, CashRegisterSession } from '../types';
import { Pharmacy3DScene } from '../components/dashboard/Pharmacy3DScene';
import { 
  ShoppingCart, 
  Package, 
  Store, 
  ShieldCheck, 
  ArrowRight,
  Activity,
  Clock,
  Sparkles,
  Layers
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

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Top 3D Interactive Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 text-white shadow-xl border border-emerald-500/20">
        {/* Glow ambient background circles */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative z-10">
          {/* Left Column: Branding, Title & Quick Launch */}
          <div className="lg:col-span-7 space-y-3 sm:space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full border border-emerald-500/30 font-mono">
                <Store className="w-3.5 h-3.5" />
                {activeBranch?.name || 'Main Counter'} ({activeBranch?.code || 'MAIN'})
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-300 bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                DPCO &amp; FEFO Compliant
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-100 to-emerald-200 bg-clip-text text-transparent">
                Shree Vinayaka Medicals
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm mt-1 sm:mt-2 max-w-xl leading-relaxed">
                Welcome back, <strong className="text-white font-semibold">{user?.full_name}</strong> ({user?.role?.display_name}). 
                <span className="hidden sm:inline"> Live inventory, FEFO batch allocation, and sales tax invoicing are active for this counter.</span>
              </p>
            </div>

            {/* Quick Live KPI Pills inside Banner */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="bg-slate-900/80 backdrop-blur-md p-3 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">Total Catalog</span>
                <span className="text-lg font-bold text-white mt-0.5 block">{totalProducts} Products</span>
              </div>
              <div className="bg-slate-900/80 backdrop-blur-md p-3 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">Near Expiry (≤30d)</span>
                <span className="text-lg font-bold text-amber-400 mt-0.5 block">
                  {expirySummary ? expirySummary.expiring_30.count : '0'} Batches
                </span>
              </div>
              <div className="bg-slate-900/80 backdrop-blur-md p-3 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">Bills Issued</span>
                <span className="text-lg font-bold text-emerald-400 mt-0.5 block">{todayBillsCount} Invoices</span>
              </div>
              <div className="bg-slate-900/80 backdrop-blur-md p-3 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">Till Status</span>
                <span className="text-sm font-bold text-sky-400 mt-1 block">
                  {registerSession && registerSession.status === 'open' ? 'Shift Active' : 'Till Closed'}
                </span>
              </div>
            </div>

            {hasPermission('pos:read') && (
              <div className="pt-2">
                <button
                  onClick={() => navigate('/pos')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 font-bold text-white shadow-lg shadow-emerald-950/40 hover:shadow-xl transition-all text-sm group"
                >
                  <ShoppingCart className="w-4 h-4 group-hover:scale-110 transition-transform" />
                  <span>Launch POS Counter Terminal</span>
                  <kbd className="bg-emerald-800/80 px-2 py-0.5 rounded-md text-xs font-mono font-medium ml-1">
                    F2
                  </kbd>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Three.js Interactive 3D Canvas */}
          <div className="lg:col-span-5 h-[240px] sm:h-[280px] w-full flex items-center justify-center relative">
            <Pharmacy3DScene />
          </div>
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
          <p className="text-xs text-slate-500 mt-1">Barcode scanner, FEFO auto-allocation, thermal receipt print.</p>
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
          <p className="text-xs text-slate-500 mt-1">Medicines, general store goods, DPCO prices, low-stock threshold.</p>
        </div>

        <div 
          onClick={() => hasPermission('inventory:read') && navigate('/batches')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md hover:border-amber-300 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Clock className="w-6 h-6" />
            </div>
            <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full">
              FEFO Buckets
            </span>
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
          <h3 className="mt-4 font-bold text-slate-900 text-base">Purchases &amp; GRN</h3>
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
              <div className="font-semibold text-slate-800 mt-0.5">{storeInfo?.legal_name || 'Shree Vinayaka Medicals & General Store'}</div>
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
