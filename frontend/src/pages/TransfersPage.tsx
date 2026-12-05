import React, { useState, useEffect } from 'react';
import {
  Truck,
  Plus,
  Send,
  CheckCircle2,
  Clock,
  ArrowRight,
  Package,
  Building2,
  X,
  AlertCircle,
  Brain,
  Zap,
  IndianRupee,
} from 'lucide-react';
import { transfersApi, orgApi, inventoryApi, batchApi, analyticsApi } from '../services/api';
import type { StockTransfer, Branch, Product, Batch, RebalanceRecommendation } from '../types';

export const TransfersPage: React.FC = () => {
  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [sourceBranchId, setSourceBranchId] = useState('');
  const [destBranchId, setDestBranchId] = useState('');
  const [notes, setNotes] = useState('');
  const [availableBatches, setAvailableBatches] = useState<Batch[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [transferItems, setTransferItems] = useState<
    Array<{
      batch_id: string;
      batch_number: string;
      product_name: string;
      quantity: number;
      available_qty: number;
    }>
  >([]);

  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // AI Inter-Branch Rebalancing
  const [rebalanceRecs, setRebalanceRecs] = useState<RebalanceRecommendation[]>([]);
  const [rebalanceLoading, setRebalanceLoading] = useState(false);
  const [creatingTransferKey, setCreatingTransferKey] = useState<string | null>(null);
  const [rebalanceToast, setRebalanceToast] = useState<{ success: boolean; msg: string } | null>(null);

  const fetchTransfers = async () => {
    try {
      setLoading(true);
      const res = await transfersApi.listTransfers();
      setTransfers(res.transfers);
    } catch (err) {
      console.error('Failed to load transfers', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [bRes, pRes] = await Promise.all([
        orgApi.getBranches(),
        inventoryApi.listProducts({ per_page: 100 }),
      ]);
      setBranches(bRes.branches);
      setProducts(pRes.items);
      if (bRes.branches.length >= 2) {
        setSourceBranchId(bRes.branches[0].id);
        setDestBranchId(bRes.branches[1].id);
      }
    } catch (err) {
      console.error('Failed to load branches', err);
    }
  };

  const fetchRebalance = async () => {
    setRebalanceLoading(true);
    try {
      const res = await analyticsApi.getRebalanceRecommendations(90);
      setRebalanceRecs(res.recommendations || []);
    } catch {
      setRebalanceRecs([]);
    } finally {
      setRebalanceLoading(false);
    }
  };

  useEffect(() => {
    fetchTransfers();
    loadDependencies();
    fetchRebalance();
  }, []);

  // Fetch batches when product and source branch are selected
  useEffect(() => {
    if (!selectedProductId || !sourceBranchId) return;
    batchApi
      .getFefoBatches(selectedProductId, sourceBranchId)
      .then((res) => setAvailableBatches(res.batches))
      .catch((err) => console.error('Failed to fetch batches', err));
  }, [selectedProductId, sourceBranchId]);

  const handleAddItem = (batch: Batch) => {
    if (transferItems.some((it) => it.batch_id === batch.id)) return;
    setFormError('');
    const prod = products.find((p) => p.id === batch.product_id);
    setTransferItems([
      ...transferItems,
      {
        batch_id: batch.id,
        batch_number: batch.batch_number,
        product_name: prod?.name || 'Selected Item',
        quantity: 1,
        available_qty: batch.quantity,
      },
    ]);
  };

  const handleRemoveItem = (batchId: string) => {
    setTransferItems(transferItems.filter((it) => it.batch_id !== batchId));
  };

  const handleItemQtyChange = (batchId: string, qty: number) => {
    setTransferItems(
      transferItems.map((it) =>
        it.batch_id === batchId ? { ...it, quantity: Math.min(it.available_qty, Math.max(1, qty)) } : it
      )
    );
  };

  const handleCreateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceBranchId || !destBranchId) {
      setFormError('Source and Destination branches are required.');
      return;
    }
    if (sourceBranchId === destBranchId) {
      setFormError('Source and Destination cannot be the same branch.');
      return;
    }
    if (transferItems.length === 0) {
      setFormError('Add at least one batch item to transfer.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await transfersApi.createTransfer({
        source_branch_id: sourceBranchId,
        destination_branch_id: destBranchId,
        notes: notes || undefined,
        items: transferItems.map((it) => ({
          batch_id: it.batch_id,
          quantity: it.quantity,
        })),
      });

      setShowCreateModal(false);
      setTransferItems([]);
      fetchTransfers();
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to create transfer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDispatch = async (id: string) => {
    if (!confirm('Dispatch this transfer? Stock will be deducted from the source store immediately.')) return;
    try {
      await transfersApi.dispatchTransfer(id);
      fetchTransfers();
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to dispatch transfer.');
    }
  };

  const handleReceive = async (id: string) => {
    if (!confirm('Receive this transfer into destination branch inventory?')) return;
    try {
      await transfersApi.receiveTransfer(id);
      fetchTransfers();
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to receive transfer.');
    }
  };

  const getBranchName = (id: string) => {
    return branches.find((b) => b.id === id)?.name || id;
  };

  const handleAutoTransfer = async (rec: RebalanceRecommendation) => {
    const key = `${rec.batch_id}-${rec.destination_branch_id}`;
    setCreatingTransferKey(key);
    try {
      await analyticsApi.autoCreateTransfer({
        source_branch_id: rec.source_branch_id,
        destination_branch_id: rec.destination_branch_id,
        batch_id: rec.batch_id,
        quantity: rec.recommended_transfer_qty,
      });
      setRebalanceToast({
        success: true,
        msg: `Draft transfer created: ${rec.recommended_transfer_qty}× ${rec.product_name} (${rec.source_branch_name} → ${rec.destination_branch_name})`,
      });
      setTimeout(() => setRebalanceToast(null), 5000);
      fetchTransfers();
      fetchRebalance();
    } catch (err: unknown) {
      setRebalanceToast({
        success: false,
        msg: (err as Error)?.message || 'Failed to create draft transfer.',
      });
      setTimeout(() => setRebalanceToast(null), 5000);
    } finally {
      setCreatingTransferKey(null);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 dark:text-emerald-400" />
            Stock Transfers
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Dispatch and receive inventory across branch locations with full batch tracking and in-transit custody.
          </p>
        </div>

        <button
          onClick={() => {
            setShowCreateModal(true);
            setFormError('');
            setTransferItems([]);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Create Transfer Draft
        </button>
      </div>

      {/* AI Inter-Branch Rebalancing */}
      {(rebalanceLoading || rebalanceRecs.length > 0 || rebalanceToast) && (
        <div className="bg-gradient-to-br from-indigo-950/90 via-slate-900 to-emerald-950/80 rounded-2xl p-5 text-white shadow-lg border border-indigo-500/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-500/20 rounded-xl border border-indigo-400/30">
                <Brain className="w-5 h-5 text-indigo-300" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                  AI Stock Rebalancing
                  <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-400/30 uppercase">AI</span>
                </h2>
                <p className="text-xs text-indigo-200/70">Moves near-expiry surplus batches to branches with active demand</p>
              </div>
            </div>
            {rebalanceRecs.length > 0 && (
              <span className="text-xs font-bold bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full border border-emerald-400/30">
                {rebalanceRecs.length} Smart Match{rebalanceRecs.length > 1 ? 'es' : ''}
              </span>
            )}
          </div>

          {rebalanceToast && (
            <div className={`text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border ${
              rebalanceToast.success
                ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-200'
                : 'bg-rose-500/20 border-rose-400/30 text-rose-200'
            }`}>
              {rebalanceToast.msg}
            </div>
          )}

          {rebalanceLoading ? (
            <div className="text-xs text-indigo-200/60 py-3">Scanning branch stock &amp; expiry velocities…</div>
          ) : (
            <div className="space-y-2.5">
              {rebalanceRecs.map((rec) => {
                const key = `${rec.batch_id}-${rec.destination_branch_id}`;
                return (
                  <div
                    key={key}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/5 border border-indigo-400/20 hover:border-indigo-400/40 transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-white">{rec.product_name}</span>
                        <span className="text-[10px] font-mono bg-indigo-900/60 text-indigo-200 px-2 py-0.5 rounded">
                          Batch: {rec.batch_number} ({rec.days_to_expiry}d left)
                        </span>
                      </div>
                      <div className="text-xs text-indigo-200/80 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-medium text-amber-300">{rec.source_branch_name}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-300 inline" />
                        <span className="font-medium text-emerald-300">{rec.destination_branch_name}</span>
                        <span>· Unsold risk: <strong>{rec.donor_unsold_units}</strong></span>
                        <span>· Dest velocity: <strong>{rec.receiver_velocity}/day</strong></span>
                        <span className="inline-flex items-center text-emerald-300 font-semibold">
                          <IndianRupee className="w-3 h-3" />Saves ₹{rec.estimated_savings.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleAutoTransfer(rec)}
                      disabled={creatingTransferKey === key}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-700 text-emerald-950 px-3 py-1.5 rounded-lg transition shrink-0 cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {creatingTransferKey === key ? 'Creating…' : `Create Draft Transfer (${rec.recommended_transfer_qty})`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Transfers List */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading transfers...</div>
      ) : transfers.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 p-12 rounded-xl text-center border border-slate-200 dark:border-slate-700">
          <Truck className="h-12 w-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-200">No transfers recorded</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
            Create an inter-branch transfer to balance medicine inventory between your store outlets.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {transfers.map((trf) => (
            <div
              key={trf.id}
              className="bg-white dark:bg-slate-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700/60">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-base text-slate-900 dark:text-white">
                    #{trf.transfer_number}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider flex items-center gap-1 ${
                      trf.status === 'received'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : trf.status === 'in_transit'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
                        : 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {trf.status === 'received' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : trf.status === 'in_transit' ? (
                      <Truck className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {trf.status.replace('_', ' ')}
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {trf.status === 'draft' && (
                    <button
                      onClick={() => handleDispatch(trf.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Dispatch Stock
                    </button>
                  )}
                  {trf.status === 'in_transit' && (
                    <button
                      onClick={() => handleReceive(trf.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Receive into Stock
                    </button>
                  )}
                </div>
              </div>

              {/* Route */}
              <div className="flex items-center gap-3 text-sm">
                <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  {getBranchName(trf.source_branch_id)}
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                  <Building2 className="h-4 w-4 text-emerald-500" />
                  {getBranchName(trf.destination_branch_id)}
                </div>
              </div>

              {/* Items Table */}
              <div className="bg-slate-50 dark:bg-slate-900/40 rounded-lg p-3 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-1">
                      <th className="py-1">Batch Number</th>
                      <th className="py-1">Dispatched Qty</th>
                      <th className="py-1 text-right">Received Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/50 dark:divide-slate-800/50">
                    {trf.items?.map((it) => (
                      <tr key={it.id}>
                        <td className="py-1.5 font-mono font-medium text-slate-700 dark:text-slate-300">
                          {it.batch_number}
                        </td>
                        <td className="py-1.5 font-semibold text-slate-900 dark:text-white">
                          {it.quantity_dispatched} units
                        </td>
                        <td className="py-1.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                          {it.quantity_received} units
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-xl w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="h-5 w-5 text-emerald-600" />
                Initiate Inter-Branch Transfer
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTransfer} className="overflow-y-auto flex-1 mt-4 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-lg text-xs flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Source Branch (From)
                  </label>
                  <select
                    value={sourceBranchId}
                    onChange={(e) => setSourceBranchId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Destination Branch (To)
                  </label>
                  <select
                    value={destBranchId}
                    onChange={(e) => setDestBranchId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Product & Batch Picker */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-700 space-y-3">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Select Medicines to Transfer
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                >
                  <option value="">-- Choose Medicine --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                {availableBatches.length > 0 && (
                  <div>
                    <span className="text-xs text-slate-500 block mb-1">Available Batches at Source Branch:</span>
                    <div className="flex flex-wrap gap-2">
                      {availableBatches.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleAddItem(b)}
                          className="px-2.5 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-emerald-500 rounded text-xs font-mono font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Package className="h-3 w-3 text-emerald-500" />
                          {b.batch_number} (Qty: {b.quantity})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Staged Transfer Items */}
              {transferItems.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Staged Transfer Items ({transferItems.length})
                  </span>
                  {transferItems.map((it) => (
                    <div
                      key={it.batch_id}
                      className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{it.product_name}</div>
                        <div className="font-mono text-slate-400">
                          Batch: {it.batch_number} | In Stock: {it.available_qty}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500 dark:text-slate-400 font-medium">Qty:</span>
                          <input
                            type="number"
                            min={1}
                            max={it.available_qty}
                            value={it.quantity || ''}
                            onChange={(e) => {
                              const val = e.target.value === '' ? 1 : parseInt(e.target.value, 10);
                              handleItemQtyChange(it.batch_id, isNaN(val) ? 1 : val);
                            }}
                            className="w-20 px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-center font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm shadow-sm"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(it.batch_id)}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Transfer Dispatch Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Weekly stock rebalancing"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Transfer Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

