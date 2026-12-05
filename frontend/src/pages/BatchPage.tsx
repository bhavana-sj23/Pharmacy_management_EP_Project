import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  SlidersHorizontal,
  X,
  Brain,
  TrendingDown,
  IndianRupee,
  RefreshCcw,
  ArrowRightLeft,
} from 'lucide-react';
import { batchApi, analyticsApi } from '../services/api';
import type { ExpirySummary, Batch, ExpiryRisk } from '../types';

export const BatchPage: React.FC = () => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<ExpirySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'expired' | '30' | '60' | '90'>('30');
  const [adjustBatch, setAdjustBatch] = useState<Batch | null>(null);
  const [adjustDelta, setAdjustDelta] = useState<string>('0');
  const [adjustReason, setAdjustReason] = useState<string>('Physical stock variance count');
  const [adjusting, setAdjusting] = useState(false);
  const [adjustMessage, setAdjustMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // AI expiry risk state
  const [expiryRisks, setExpiryRisks] = useState<ExpiryRisk[]>([]);
  const [risksLoading, setRisksLoading] = useState(false);
  const [showAIPanel, setShowAIPanel] = useState(true);

  const fetchExpiry = async () => {
    try {
      setLoading(true);
      const res = await batchApi.getExpirySummary();
      setSummary(res);
    } catch (err) {
      console.error('Failed to load expiry summary', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchExpiryRisks = async () => {
    setRisksLoading(true);
    try {
      const res = await analyticsApi.getExpiryRisks(undefined, 90);
      setExpiryRisks(res.risks || []);
    } catch {
      setExpiryRisks([]);
    } finally {
      setRisksLoading(false);
    }
  };

  useEffect(() => {
    fetchExpiry();
    fetchExpiryRisks();
  }, []);

  const handleStockAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustBatch) return;
    const delta = parseInt(adjustDelta);
    if (isNaN(delta) || delta === 0) {
      setAdjustMessage({ type: 'error', text: 'Please enter a non-zero adjustment delta.' });
      return;
    }
    setAdjusting(true);
    setAdjustMessage(null);
    try {
      await batchApi.adjustStock(adjustBatch.id, {
        quantity_delta: delta,
        reason: adjustReason,
      });
      setAdjustMessage({ type: 'success', text: `Stock successfully adjusted by ${delta > 0 ? `+${delta}` : delta} units.` });
      setTimeout(() => {
        setAdjustBatch(null);
        setAdjustMessage(null);
        setAdjustDelta('0');
        fetchExpiry();
      }, 1200);
    } catch (err: any) {
      setAdjustMessage({ type: 'error', text: err?.error?.message || 'Failed to adjust stock.' });
    } finally {
      setAdjusting(false);
    }
  };

  const getActiveList = (): Batch[] => {
    if (!summary) return [];
    if (activeTab === 'expired') return summary.expired.batches;
    if (activeTab === '30') return summary.expiring_30.batches;
    if (activeTab === '60') return summary.expiring_60.batches;
    return summary.expiring_90.batches;
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Clock className="w-5 h-5 sm:w-6 sm:h-6 text-amber-600" />
          Expiry Tracking & Batches
        </h1>
        <p className="hidden sm:block text-sm text-slate-500 mt-0.5">
          Monitor near-expiry buckets (30/60/90 days), quarantine expired stock, and execute physical adjustments.
        </p>
      </div>

      {/* ── AI Expiry Risk Predictor ──────────────────────────────────────── */}
      <div className="bg-gradient-to-br from-purple-950/90 via-indigo-950/80 to-slate-950/90 rounded-2xl p-5 sm:p-6 text-white shadow-xl border border-purple-500/30 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-56 h-56 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Panel Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/20 rounded-xl border border-purple-400/30">
              <Brain className="w-5 h-5 text-purple-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                AI Expiry Risk Predictor
                <span className="text-[10px] font-mono bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full border border-purple-400/30 uppercase tracking-wider">AI</span>
              </h2>
              <p className="text-xs text-purple-200/60">Projects unsold units before expiry · Estimates ₹ loss</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {expiryRisks.length > 0 && (
              <span className="text-xs font-bold bg-rose-500/20 text-rose-300 px-2.5 py-1 rounded-full border border-rose-400/30">
                {expiryRisks.length} At Risk
              </span>
            )}
            <button
              onClick={() => setShowAIPanel(p => !p)}
              className="text-xs text-purple-300 hover:text-white bg-purple-500/10 hover:bg-purple-500/20 px-3 py-1.5 rounded-lg border border-purple-400/20 transition"
            >
              {showAIPanel ? 'Collapse' : 'Expand'}
            </button>
          </div>
        </div>

        {showAIPanel && (
          <div className="relative z-10">
            {risksLoading ? (
              <div className="flex items-center justify-center py-10 text-purple-300/60 text-sm gap-2">
                <Brain className="w-4 h-4 animate-pulse" />
                Running expiry risk model…
              </div>
            ) : expiryRisks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-purple-200/50 text-sm gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-400/60" />
                <span>No expiry risk detected in next 90 days 🎉</span>
              </div>
            ) : (
              <div className="space-y-3">
                {expiryRisks.map(risk => (
                  <div
                    key={risk.batch_id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border transition ${
                      risk.days_to_expiry <= 30
                        ? 'bg-rose-900/30 border-rose-500/40 hover:border-rose-400/60'
                        : 'bg-purple-900/30 border-purple-500/30 hover:border-purple-400/50'
                    }`}
                  >
                    {/* Info */}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <TrendingDown className={`w-4 h-4 shrink-0 ${risk.days_to_expiry <= 30 ? 'text-rose-300' : 'text-purple-300'}`} />
                        <p className="text-sm font-semibold text-white truncate">{risk.product_name}</p>
                        <span className="text-[10px] font-mono text-purple-300/60 bg-purple-900/40 px-1.5 py-0.5 rounded">
                          Batch: {risk.batch_number}
                        </span>
                      </div>
                      <div className="text-xs text-purple-200/70 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                        <span>Stock: <strong className="text-white">{risk.current_batch_stock}</strong></span>
                        <span>Expires: <strong className={risk.days_to_expiry <= 30 ? 'text-rose-300' : 'text-amber-300'}>{risk.expiry_date}</strong> ({risk.days_to_expiry}d)</span>
                        <span>Velocity: <strong className="text-white">{risk.daily_velocity}/day</strong></span>
                        <span className="flex items-center gap-0.5">
                          Projected unsold: <strong className="text-rose-300 ml-1">{risk.projected_unsold_units} units</strong>
                        </span>
                        <span className="flex items-center gap-0.5">
                          <IndianRupee className="w-3 h-3" />Est. loss: <strong className="text-rose-300 ml-0.5">₹{risk.estimated_loss_amount.toLocaleString('en-IN')}</strong>
                        </span>
                      </div>
                      <p className="text-xs text-purple-200/50 mt-1 italic">{risk.recommended_action}</p>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                        risk.risk_label === 'Critical'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                      }`}>
                        {risk.risk_label}
                      </span>
                      <button
                        onClick={() => navigate('/transfers')}
                        className="inline-flex items-center gap-1 text-xs font-bold bg-indigo-500/80 hover:bg-indigo-400 text-white px-2.5 py-1.5 rounded-lg transition"
                      >
                        <ArrowRightLeft className="w-3 h-3" />
                        Transfer
                      </button>
                      <button
                        onClick={() => navigate('/purchases')}
                        className="inline-flex items-center gap-1 text-xs font-bold bg-purple-500/80 hover:bg-purple-400 text-white px-2.5 py-1.5 rounded-lg transition"
                      >
                        <RefreshCcw className="w-3 h-3" />
                        Return
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Expired */}
        <div
          onClick={() => setActiveTab('expired')}
          className={`cursor-pointer p-4 rounded-xl border transition shadow-xs ${
            activeTab === 'expired'
              ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-400'
              : 'bg-white border-slate-200 hover:border-rose-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
              <AlertOctagon className="w-4 h-4 text-rose-600" />
              Expired Stock
            </span>
            <span className="text-2xl font-extrabold text-rose-800">
              {summary ? summary.expired.count : '—'}
            </span>
          </div>
          <p className="text-[11px] text-rose-600 mt-2 font-medium">Must quarantine & return to supplier</p>
        </div>

        {/* Expiring in 30 Days */}
        <div
          onClick={() => setActiveTab('30')}
          className={`cursor-pointer p-4 rounded-xl border transition shadow-xs ${
            activeTab === '30'
              ? 'bg-amber-50 border-amber-300 ring-2 ring-amber-400'
              : 'bg-white border-slate-200 hover:border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Expiring &le; 30 Days
            </span>
            <span className="text-2xl font-extrabold text-amber-900">
              {summary ? summary.expiring_30.count : '—'}
            </span>
          </div>
          <p className="text-[11px] text-amber-700 mt-2 font-medium">Priority: dispatch or apply discount</p>
        </div>

        {/* Expiring in 31-60 Days */}
        <div
          onClick={() => setActiveTab('60')}
          className={`cursor-pointer p-4 rounded-xl border transition shadow-xs ${
            activeTab === '60'
              ? 'bg-yellow-50 border-yellow-300 ring-2 ring-yellow-400'
              : 'bg-white border-slate-200 hover:border-yellow-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-yellow-800 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-yellow-600" />
              Expiring 31-60 Days
            </span>
            <span className="text-2xl font-extrabold text-yellow-900">
              {summary ? summary.expiring_60.count : '—'}
            </span>
          </div>
          <p className="text-[11px] text-yellow-700 mt-2 font-medium">Monitor movement rate</p>
        </div>

        {/* Expiring in 61-90 Days */}
        <div
          onClick={() => setActiveTab('90')}
          className={`cursor-pointer p-4 rounded-xl border transition shadow-xs ${
            activeTab === '90'
              ? 'bg-emerald-50 border-emerald-300 ring-2 ring-emerald-400'
              : 'bg-white border-slate-200 hover:border-emerald-200'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Expiring 61-90 Days
            </span>
            <span className="text-2xl font-extrabold text-emerald-900">
              {summary ? summary.expiring_90.count : '—'}
            </span>
          </div>
          <p className="text-[11px] text-emerald-700 mt-2 font-medium">Healthy short-term shelf life</p>
        </div>
      </div>

      {/* Batches Table for Selected Bucket */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-500" />
            {activeTab === 'expired' && 'Expired Batches (Block from Billing)'}
            {activeTab === '30' && 'Batches Expiring in Next 30 Days'}
            {activeTab === '60' && 'Batches Expiring in 31 to 60 Days'}
            {activeTab === '90' && 'Batches Expiring in 61 to 90 Days'}
          </h3>
          <span className="text-xs text-slate-500">
            Total {getActiveList().length} batch records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Batch Number</th>
                <th className="px-4 py-3">Expiry Date</th>
                <th className="px-4 py-3">Days Left</th>
                <th className="px-4 py-3">MRP (₹)</th>
                <th className="px-4 py-3 text-center">On-Hand Qty</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-400">
                    Loading batch data...
                  </td>
                </tr>
              ) : getActiveList().length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-slate-400">
                    No batches found in this category.
                  </td>
                </tr>
              ) : (
                getActiveList().map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 transition">
                    <td className="px-5 py-3 font-mono font-semibold text-slate-800">
                      {b.batch_number}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-medium text-slate-700">{b.expiry_date || 'No Expiry'}</span>
                    </td>
                    <td className="px-4 py-3">
                      {b.days_to_expiry !== null && b.days_to_expiry !== undefined ? (
                        b.days_to_expiry < 0 ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800">
                            Expired ({Math.abs(b.days_to_expiry)}d ago)
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                            {b.days_to_expiry} days left
                          </span>
                        )
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      ₹{b.mrp}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">
                      {b.quantity}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          setAdjustBatch(b);
                          setAdjustDelta('0');
                          setAdjustMessage(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold transition"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Adjust Stock
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustBatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Stock Adjustment</h3>
                <p className="text-xs text-slate-500 font-mono">Batch #{adjustBatch.batch_number}</p>
              </div>
              <button onClick={() => setAdjustBatch(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {adjustMessage && (
              <div
                className={`p-3 rounded-lg text-xs font-medium ${
                  adjustMessage.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {adjustMessage.text}
              </div>
            )}

            <div className="bg-slate-50 p-3 rounded-lg text-xs flex justify-between items-center">
              <span className="text-slate-500">Current On-Hand Stock:</span>
              <span className="font-bold text-slate-900 text-sm">{adjustBatch.quantity} units</span>
            </div>

            <form onSubmit={handleStockAdjust} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Quantity Delta (Positive to Add, Negative to Deduct) *
                </label>
                <input
                  type="number"
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(e.target.value)}
                  placeholder="e.g. +5 or -2"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm font-mono font-bold focus:border-emerald-500 focus:outline-hidden"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  New expected quantity: {Math.max(0, adjustBatch.quantity + (parseInt(adjustDelta) || 0))} units
                </span>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Reason for Audit Ledger *</label>
                <input
                  type="text"
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Damaged during storage / Physical audit variance"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAdjustBatch(null)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjusting}
                  className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {adjusting ? 'Adjusting...' : 'Confirm Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
