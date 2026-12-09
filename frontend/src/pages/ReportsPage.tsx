import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  Download,
  Calendar,
  DollarSign,
  Receipt,
  Percent,
  Database,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { reportsApi } from '../services/api';
import type { SalesAnalytics, HsnGstSummaryItem, TopMover, DeadStockReport } from '../types';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];

export const ReportsPage: React.FC = () => {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<SalesAnalytics | null>(null);
  const [gstSummary, setGstSummary] = useState<HsnGstSummaryItem[]>([]);
  const [topMovers, setTopMovers] = useState<TopMover[]>([]);
  const [deadStock, setDeadStock] = useState<DeadStockReport | null>(null);
  const [lookbackDays, setLookbackDays] = useState<number>(60);
  const [deadFilter, setDeadFilter] = useState<'all' | 'dead_stock' | 'slow_mover'>('all');
  const [loading, setLoading] = useState(true);

  // Filters
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'overview' | 'gst' | 'movers' | 'deadstock'>('overview');

  const fetchReports = async () => {
    try {
      setLoading(true);
      const [salesRes, gstRes, moversRes, deadRes] = await Promise.all([
        reportsApi.getSalesAnalytics({ from_date: fromDate || undefined, to_date: toDate || undefined }),
        reportsApi.getHsnGstSummary({ from_date: fromDate || undefined, to_date: toDate || undefined }),
        reportsApi.getTopMovers({ limit: 10 }),
        reportsApi.getDeadStockReport({ lookback_days: lookbackDays }),
      ]);
      setAnalytics(salesRes);
      setGstSummary(gstRes.items);
      setTopMovers(moversRes.items);
      setDeadStock(deadRes);
    } catch (err) {
      console.error('Failed to load reports', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [fromDate, toDate, lookbackDays]);

  const handleDownloadCsv = async () => {
    try {
      const blob = await reportsApi.exportSalesCsv({
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sales_report_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to export sales CSV.');
    }
  };

  const handleExportBackup = async () => {
    try {
      const data = await reportsApi.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pharmacy_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      alert((err as Error).message || 'Export failed. Store Owner permissions required.');
    }
  };

  const tenderData = analytics?.payment_modes
    ? [
        { name: 'Cash', value: parseFloat(analytics.payment_modes.cash || '0') },
        { name: 'UPI / QR', value: parseFloat(analytics.payment_modes.upi || '0') },
        { name: 'Card', value: parseFloat(analytics.payment_modes.card || '0') },
        { name: 'Udhaar (Credit)', value: parseFloat(analytics.payment_modes.credit || '0') },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 dark:text-emerald-400" />
            Financial & GST Reports
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time sales revenue, gross margins, HSN-wise GST filing tables (GSTR-1 & 3B), and exportable daybook.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export Sales CSV
          </button>
          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
            title="Owner-only complete system backup"
          >
            <Database className="h-4 w-4" />
            Store Backup
          </button>
        </div>
      </div>

      {/* Date & Tab Filter Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-slate-100 dark:bg-slate-700/50 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Sales Overview
          </button>
          <button
            onClick={() => setActiveTab('gst')}
            className={`px-3 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'gst'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            HSN GST Summary
          </button>
          <button
            onClick={() => setActiveTab('movers')}
            className={`px-3 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'movers'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Top Movers
          </button>
          <button
            onClick={() => setActiveTab('deadstock')}
            className={`px-3 sm:px-4 py-1.5 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'deadstock'
                ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Dead-Stock &amp; Slow Movers
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            From:
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            To:
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-900 dark:text-white"
            />
          </div>
          {(fromDate || toDate) && (
            <button
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="text-xs text-emerald-600 hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Generating analytics...</div>
      ) : activeTab === 'overview' ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Gross Sales</span>
                <span className="p-2 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 rounded-lg">
                  <DollarSign className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                ₹{parseFloat(analytics?.total_sales || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-slate-500 mt-1">{analytics?.invoice_count || 0} Bills Cleared</div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Gross Profit</span>
                <span className="p-2 bg-blue-50 dark:bg-blue-950/50 text-blue-600 rounded-lg">
                  <TrendingUp className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-2">
                ₹{parseFloat(analytics?.gross_profit || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-blue-500 font-semibold mt-1">Margin: {analytics?.margin_pct || '0.00'}%</div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Tax Collected</span>
                <span className="p-2 bg-purple-50 dark:bg-purple-950/50 text-purple-600 rounded-lg">
                  <Receipt className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                ₹{parseFloat(analytics?.total_tax || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-slate-500 mt-1">CGST + SGST</div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Cost of Goods (COGS)</span>
                <span className="p-2 bg-amber-50 dark:bg-amber-950/50 text-amber-600 rounded-lg">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                ₹{parseFloat(analytics?.total_cogs || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-slate-500 mt-1">Purchase Acquisition Cost</div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total Discounts Given</span>
                <span className="p-2 bg-rose-50 dark:bg-rose-950/50 text-rose-600 rounded-lg">
                  <Percent className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
                ₹{parseFloat(analytics?.total_discount || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-slate-500 mt-1">Direct Counter Discounts</div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Payment Modes Chart */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white mb-4">
                Revenue Breakdown by Payment Tender
              </h3>
              {tenderData.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-xs">No payment data recorded in this period.</div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={tenderData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                      >
                        {tenderData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: any) => [`₹${Number(value).toFixed(2)}`, 'Revenue']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Top Movers Bar Chart */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white mb-4">
                Top Fast-Moving Medicines (Units Sold)
              </h3>
              {topMovers.length === 0 ? (
                <div className="text-center py-16 text-slate-400 text-xs">No sales recorded yet.</div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topMovers.slice(0, 5)} layout="vertical">
                      <XAxis type="number" />
                      <YAxis dataKey="product_name" type="category" width={110} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="total_sold" fill="#10b981" radius={[0, 4, 4, 0]} name="Units Sold" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      ) : activeTab === 'gst' ? (
        /* HSN GST Summary Table */
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Statutory HSN-wise GST Summary (GSTR-1 Table 12 & GSTR-3B)
              </h3>
              <p className="text-xs text-slate-500">Government compliant tax liability breakdown by HSN Chapter 30.</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold uppercase">
                  <th className="py-3 px-4">HSN Code</th>
                  <th className="py-3 px-4 text-center">GST Rate (%)</th>
                  <th className="py-3 px-4 text-right">Total Units</th>
                  <th className="py-3 px-4 text-right">Taxable Value (₹)</th>
                  <th className="py-3 px-4 text-right">CGST (₹)</th>
                  <th className="py-3 px-4 text-right">SGST (₹)</th>
                  <th className="py-3 px-4 text-right">Total Tax (₹)</th>
                  <th className="py-3 px-4 text-right">Invoice Total (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {gstSummary.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      No GST sales transactions recorded in this period.
                    </td>
                  </tr>
                ) : (
                  gstSummary.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                        {item.hsn_code}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 font-semibold text-slate-700 dark:text-slate-300">
                          {item.gst_rate}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-700 dark:text-slate-300">
                        {item.total_qty}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white">
                        ₹{item.total_taxable}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-400">
                        ₹{item.total_cgst}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-400">
                        ₹{item.total_sgst}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        ₹{item.total_tax}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        ₹{item.total_value}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'movers' ? (
        /* Top Movers Table */
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-semibold">
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4 text-right">Units Dispensed</th>
                  <th className="py-3 px-4 text-right">Gross Sales Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {topMovers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No sales data available.
                    </td>
                  </tr>
                ) : (
                  topMovers.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="py-3 px-4 font-bold text-slate-400">#{idx + 1}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">{m.product_name}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {m.total_sold} units
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-900 dark:text-white">
                        ₹{m.total_revenue}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Dead-Stock & Slow-Mover Report */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-rose-200 dark:border-rose-900/50 shadow-xs">
              <span className="text-xs font-semibold text-rose-600 uppercase">Dead Stock (0 Sold)</span>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {deadStock?.summary.dead_stock_count ?? 0} SKUs
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                ₹{deadStock?.summary.dead_stock_value ?? '0.00'} tied up
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-amber-200 dark:border-amber-900/50 shadow-xs">
              <span className="text-xs font-semibold text-amber-600 uppercase">Slow Movers (&le;5 Sold)</span>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {deadStock?.summary.slow_mover_count ?? 0} SKUs
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                ₹{deadStock?.summary.slow_mover_value ?? '0.00'} tied up
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase">Total Tied-Up Capital</span>
              <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                ₹{deadStock?.summary.total_tied_up_capital ?? '0.00'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Last {lookbackDays} days window
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'dead_stock', 'slow_mover'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setDeadFilter(f)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                      deadFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {f === 'all' ? 'All Flagged' : f === 'dead_stock' ? 'Dead Stock Only' : 'Slow Movers Only'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>Lookback:</span>
                <select
                  value={lookbackDays}
                  onChange={(e) => setLookbackDays(Number(e.target.value))}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
                >
                  <option value={30}>30 Days</option>
                  <option value={60}>60 Days</option>
                  <option value={90}>90 Days</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold uppercase">
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">In Stock</th>
                    <th className="py-3 px-4 text-right">Sold ({lookbackDays}d)</th>
                    <th className="py-3 px-4">Last Sold</th>
                    <th className="py-3 px-4">Earliest Expiry</th>
                    <th className="py-3 px-4 text-right">Tied-Up Cost</th>
                    <th className="py-3 px-4">Suggested Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {(deadStock?.items || [])
                    .filter((it) => deadFilter === 'all' || it.classification === deadFilter)
                    .map((it) => (
                      <tr key={it.product_id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{it.product_name}</div>
                          {it.generic_name && (
                            <div className="text-[11px] text-slate-500">{it.generic_name}</div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              it.classification === 'dead_stock'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {it.classification === 'dead_stock' ? 'Dead Stock' : 'Slow Mover'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-800 dark:text-slate-200">
                          {it.current_stock}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-600 dark:text-slate-300">
                          {it.units_sold}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {it.last_sold_date || 'Never'}
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {it.earliest_expiry || '—'}
                          {it.days_to_expiry !== null && (
                            <span className="text-[10px] text-slate-400 ml-1">({it.days_to_expiry}d)</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                          ₹{it.stock_value}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 space-y-1.5">
                          <div>{it.recommended_action}</div>
                          <div className="flex flex-wrap gap-1.5">
                            {it.days_to_expiry !== null && it.days_to_expiry <= 90 ? (
                              <button
                                type="button"
                                onClick={() => navigate('/transfers')}
                                className="px-2.5 py-1 rounded-md bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold transition cursor-pointer"
                              >
                                Transfer Stock →
                              </button>
                            ) : it.classification === 'dead_stock' ? (
                              <button
                                type="button"
                                onClick={() => navigate('/pos')}
                                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition cursor-pointer"
                              >
                                Discount at POS →
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => navigate('/purchases')}
                                className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition cursor-pointer"
                              >
                                Review Orders →
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => navigate('/batches')}
                              className="px-2.5 py-1 rounded-md bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-[11px] font-semibold transition cursor-pointer"
                            >
                              Batches →
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {(!deadStock ||
                    deadStock.items.filter((it) => deadFilter === 'all' || it.classification === deadFilter)
                      .length === 0) && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        No dead-stock or slow-mover items found for the selected {lookbackDays}-day window.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

