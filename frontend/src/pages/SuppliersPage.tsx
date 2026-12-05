import React, { useState, useEffect } from 'react';
import {
  Truck,
  Plus,
  Search,
  Phone,
  Mail,
  Building,
  X,
  Sparkles,
  Zap,
  TrendingDown,
} from 'lucide-react';
import { supplierApi, analyticsApi } from '../services/api';
import type { Supplier, SupplierRecommendationsResponse, SupplierRecommendation } from '../types';

export const SuppliersPage: React.FC = () => {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  // Form states
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formContact, setFormContact] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formGstin, setFormGstin] = useState('');
  const [formDl, setFormDl] = useState('');
  const [formCreditDays, setFormCreditDays] = useState('30');
  const [formCreditLimit, setFormCreditLimit] = useState('100000');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [aiRecs, setAiRecs] = useState<SupplierRecommendationsResponse | null>(null);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const [res, recRes] = await Promise.all([
        supplierApi.listSuppliers(searchQuery),
        analyticsApi.getSupplierRecommendations().catch(() => null),
      ]);
      setSuppliers(res.items);
      if (recRes) setAiRecs(recRes);
    } catch (err) {
      console.error('Failed to fetch suppliers', err);
    } finally {
      setLoading(false);
    }
  };

  const recBySupplier = new Map<string, SupplierRecommendation>(
    (aiRecs?.recommendations || []).map((r) => [r.supplier_id, r])
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuppliers();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formName.trim()) {
      setFormError('Supplier name is required');
      return;
    }
    setSubmitting(true);
    try {
      await supplierApi.createSupplier({
        name: formName.trim(),
        code: formCode || undefined,
        contact_person: formContact || undefined,
        phone: formPhone || undefined,
        email: formEmail || undefined,
        gstin: formGstin || undefined,
        dl_number: formDl || undefined,
        credit_days: parseInt(formCreditDays) || 30,
        credit_limit: formCreditLimit || undefined,
      });
      setShowAddModal(false);
      resetForm();
      fetchSuppliers();
    } catch (err: any) {
      setFormError(err?.error?.message || 'Failed to save supplier');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormName('');
    setFormCode('');
    setFormContact('');
    setFormPhone('');
    setFormEmail('');
    setFormGstin('');
    setFormDl('');
    setFormCreditDays('30');
    setFormCreditLimit('100000');
    setFormError('');
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Truck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
            Suppliers & Distributors
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 mt-0.5">
            Maintain wholesale pharma distributors, drug license registrations, and credit balances.
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Add Supplier
        </button>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search by supplier name, code, contact person, or GSTIN..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full text-sm border-none focus:outline-hidden"
        />
      </div>

      {/* AI Supplier Performance & Lead-Time Leaderboard */}
      {aiRecs && aiRecs.recommendations.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-slate-950 rounded-2xl p-4 sm:p-5 text-white border border-indigo-500/30 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/30">
                <Sparkles className="w-4 h-4 text-indigo-300" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">
                  AI Supplier Price &amp; Lead-Time Benchmarks
                </h2>
                <p className="text-xs text-indigo-200/75">{aiRecs.ai_summary}</p>
              </div>
            </div>
            <span className="text-[11px] font-mono bg-white/10 px-2.5 py-1 rounded-full text-indigo-200">
              {aiRecs.total_grns_analyzed} GRNs Analyzed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            {aiRecs.best_overall && (
              <div className="rounded-xl bg-white/5 border border-emerald-400/30 px-3 py-2.5">
                <div className="text-[10px] uppercase font-bold text-emerald-300">AI Best Overall</div>
                <div className="font-bold text-white mt-0.5 truncate">
                  {aiRecs.best_overall.supplier_name}
                </div>
                <div className="text-[11px] text-slate-300">
                  Score {aiRecs.best_overall.ai_score}/100 · {aiRecs.best_overall.grn_count} GRNs
                </div>
              </div>
            )}
            {aiRecs.lowest_cost_supplier && (
              <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
                <div className="text-[10px] uppercase font-bold text-sky-300 flex items-center gap-1">
                  <TrendingDown className="w-3 h-3" /> Best Margin &amp; Schemes
                </div>
                <div className="font-bold text-white mt-0.5 truncate">
                  {aiRecs.lowest_cost_supplier.supplier_name}
                </div>
                <div className="text-[11px] text-slate-300">
                  {aiRecs.lowest_cost_supplier.avg_margin_pct}% avg margin ·{' '}
                  {aiRecs.lowest_cost_supplier.free_scheme_pct}% free qty
                </div>
              </div>
            )}
            {aiRecs.fastest_delivery_supplier && (
              <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5">
                <div className="text-[10px] uppercase font-bold text-amber-300 flex items-center gap-1">
                  <Zap className="w-3 h-3" /> Fastest Delivery
                </div>
                <div className="font-bold text-white mt-0.5 truncate">
                  {aiRecs.fastest_delivery_supplier.supplier_name}
                </div>
                <div className="text-[11px] text-slate-300">
                  ~{aiRecs.fastest_delivery_supplier.avg_lead_days} days avg lead time
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Supplier Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 text-sm">
            Loading suppliers directory...
          </div>
        ) : suppliers.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 text-sm">
            No suppliers found. Click "Add Supplier" to register one.
          </div>
        ) : (
          suppliers.map((s) => {
            const rec = recBySupplier.get(s.id);
            return (
            <div
              key={s.id}
              className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:border-emerald-300 transition space-y-4"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 text-base truncate">{s.name}</h3>
                  <div className="text-xs font-mono text-slate-500 mt-0.5">Code: {s.code || '—'}</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {s.credit_days}d Credit
                  </span>
                  {rec && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <Sparkles className="w-2.5 h-2.5" />
                      AI {rec.ai_score}/100
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600">
                {s.contact_person && (
                  <div className="flex items-center gap-2">
                    <Building className="w-3.5 h-3.5 text-slate-400" />
                    <span>Contact: {s.contact_person}</span>
                  </div>
                )}
                {s.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>{s.phone}</span>
                  </div>
                )}
                {s.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span className="truncate">{s.email}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">GSTIN</span>
                  <span className="font-mono font-medium text-slate-800">{s.gstin || 'Unregistered'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Outstanding</span>
                  <span className="font-bold text-slate-900">₹{s.outstanding_balance}</span>
                </div>
                {rec && (
                  <>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                        Avg Lead Time
                      </span>
                      <span className="font-semibold text-sky-700">
                        {rec.avg_lead_days !== null ? `~${rec.avg_lead_days} days` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">
                        GRNs / Margin
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {rec.grn_count} GRNs · {rec.avg_margin_pct}%
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
            );
          })
        )}
      </div>

      {/* Add Supplier Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Register New Supplier / Distributor</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateSupplier} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Company / Distributor Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. MedPlus Pharma Distributors"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:border-emerald-500 focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Internal Code</label>
                  <input
                    type="text"
                    placeholder="e.g. MED-01"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh Kumar"
                    value={formContact}
                    onChange={(e) => setFormContact(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 9876543210"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="orders@medplus.example"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">GSTIN</label>
                  <input
                    type="text"
                    placeholder="29ABCDE1234F1Z5"
                    value={formGstin}
                    onChange={(e) => setFormGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Drug License (DL) No.</label>
                  <input
                    type="text"
                    placeholder="KA-B1-12345"
                    value={formDl}
                    onChange={(e) => setFormDl(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Credit Terms (Days)</label>
                  <input
                    type="number"
                    value={formCreditDays}
                    onChange={(e) => setFormCreditDays(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Credit Limit (₹)</label>
                  <input
                    type="number"
                    value={formCreditLimit}
                    onChange={(e) => setFormCreditLimit(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Register Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
