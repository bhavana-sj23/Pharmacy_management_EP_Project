import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  FileCheck,
  Plus,
  CheckCircle,
  Clock,
  X,
  Sparkles,
  TrendingDown,
  Zap,
  Award,
} from 'lucide-react';
import { purchaseApi, supplierApi, inventoryApi, analyticsApi } from '../services/api';
import type { PurchaseOrder, GRN, Supplier, Product, SupplierRecommendationsResponse } from '../types';
import { DocumentScanner } from '../components/ui/DocumentScanner';

export const PurchasesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'grn' | 'orders'>('grn');
  const [grns, setGrns] = useState<GRN[]>([]);
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // New GRN modal
  const [showGrnModal, setShowGrnModal] = useState(false);
  const [grnPurchaseOrderId, setGrnPurchaseOrderId] = useState<string | null>(null);
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);

  // GRN items
  const [grnItems, setGrnItems] = useState<Array<{
    product_id: string;
    batch_number: string;
    expiry_date: string;
    quantity_received: number;
    free_quantity: number;
    unit_rate: string;
    mrp: string;
    gst_rate: string;
    discount_pct: string;
  }>>([
    {
      product_id: '',
      batch_number: '',
      expiry_date: '',
      quantity_received: 10,
      free_quantity: 0,
      unit_rate: '100.00',
      mrp: '130.00',
      gst_rate: '12.00',
      discount_pct: '0.00',
    },
  ]);
  const [grnError, setGrnError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // AI Supplier Price & Lead-Time Recommender state
  const [recProductId, setRecProductId] = useState('');
  const [recData, setRecData] = useState<SupplierRecommendationsResponse | null>(null);
  const [recLoading, setRecLoading] = useState(false);

  // New PO modal
  const [showPoModal, setShowPoModal] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState('');
  const [poOrderDate, setPoOrderDate] = useState(new Date().toISOString().split('T')[0]);
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<Array<{
    product_id: string;
    quantity_ordered: number;
    unit_rate: string;
    discount_pct: string;
    gst_rate: string;
    free_quantity: number;
  }>>([
    {
      product_id: '',
      quantity_ordered: 50,
      unit_rate: '100.00',
      discount_pct: '0.00',
      gst_rate: '12.00',
      free_quantity: 0,
    },
  ]);
  const [poError, setPoError] = useState('');
  const [poSubmitting, setPoSubmitting] = useState(false);

  const fetchPurchases = async () => {
    try {
      setLoading(true);
      const [grnRes, poRes, supRes, prodRes] = await Promise.all([
        purchaseApi.listGrns(),
        purchaseApi.listOrders(),
        supplierApi.listSuppliers(),
        inventoryApi.listProducts({ per_page: 200 }),
      ]);
      setGrns(grnRes.items);
      setOrders(poRes.items);
      setSuppliers(supRes.items);
      setProducts(prodRes.items);
      if (supRes.items.length > 0 && !selectedSupplier) {
        setSelectedSupplier(supRes.items[0].id);
      }
    } catch (err) {
      console.error('Failed to load purchase records', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  useEffect(() => {
    let active = true;
    const loadRecs = async () => {
      setRecLoading(true);
      try {
        const res = await analyticsApi.getSupplierRecommendations(recProductId || undefined);
        if (active) setRecData(res);
      } catch (err) {
        console.error('Failed to load AI supplier recommendations', err);
      } finally {
        if (active) setRecLoading(false);
      }
    };
    loadRecs();
    return () => {
      active = false;
    };
  }, [recProductId, grns.length]);

  const openPoWithRecommendation = (
    supplierId?: string,
    leadDays?: number | null,
    suggestedRate?: number | null
  ) => {
    const targetSupplier = supplierId || recData?.best_overall?.supplier_id || suppliers[0]?.id || '';
    setPoSupplierId(targetSupplier);
    const today = new Date();
    setPoOrderDate(today.toISOString().split('T')[0]);
    if (leadDays != null && leadDays >= 0) {
      const exp = new Date(today);
      exp.setDate(exp.getDate() + Math.max(1, Math.round(leadDays)));
      setPoExpectedDate(exp.toISOString().split('T')[0]);
    } else {
      setPoExpectedDate('');
    }

    const chosenProd =
      products.find((p) => p.id === recProductId) || products[0];
    if (chosenProd) {
      const rateVal =
        suggestedRate != null && suggestedRate > 0
          ? suggestedRate.toFixed(2)
          : chosenProd.purchase_rate || '100.00';
      setPoItems([
        {
          product_id: chosenProd.id,
          quantity_ordered: 50,
          unit_rate: rateVal,
          discount_pct: '0.00',
          gst_rate: chosenProd.gst_rate || '12.00',
          free_quantity: 0,
        },
      ]);
    }
    setPoNotes(
      supplierId
        ? 'Raised via AI Supplier Price & Lead-Time Recommender'
        : ''
    );
    setPoError('');
    setShowPoModal(true);
  };

  const handlePoItemChange = (index: number, field: string, value: any) => {
    const updated = [...poItems];
    (updated[index] as any)[field] = value;
    if (field === 'product_id') {
      const p = products.find((prod) => prod.id === value);
      if (p) {
        updated[index].unit_rate = p.purchase_rate || '100.00';
        updated[index].gst_rate = p.gst_rate || '12.00';
      }
    }
    setPoItems(updated);
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPoError('');
    if (!poSupplierId) {
      setPoError('Please select a supplier.');
      return;
    }
    if (poItems.some((i) => !i.product_id || i.quantity_ordered <= 0)) {
      setPoError('Each item must have a valid product and quantity > 0.');
      return;
    }
    setPoSubmitting(true);
    try {
      await purchaseApi.createOrder({
        supplier_id: poSupplierId,
        order_date: poOrderDate,
        expected_delivery_date: poExpectedDate || undefined,
        notes: poNotes || undefined,
        items: poItems as any,
      });
      setShowPoModal(false);
      setActiveTab('orders');
      fetchPurchases();
    } catch (err: any) {
      setPoError(err?.error?.message || 'Failed to create Purchase Order');
    } finally {
      setPoSubmitting(false);
    }
  };

  const handleUpdatePoStatus = async (poId: string, status: string) => {
    try {
      await purchaseApi.updateOrderStatus(poId, status);
      fetchPurchases();
    } catch (err: any) {
      alert(err?.error?.message || `Failed to update PO status to ${status}`);
    }
  };

  const handleReceivePoToGrn = async (poId: string) => {
    try {
      const res = await purchaseApi.getOrder(poId);
      const po = res.purchase_order;
      setGrnPurchaseOrderId(po.id);
      if (po.supplier_id) setSelectedSupplier(po.supplier_id);
      setInvoiceNumber('');
      setReceiptDate(new Date().toISOString().split('T')[0]);
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      const defaultExp = nextYear.toISOString().split('T')[0];

      if (po.items && po.items.length > 0) {
        setGrnItems(
          po.items.map((it, idx) => {
            const prod = products.find((p) => p.id === it.product_id);
            return {
              product_id: it.product_id,
              batch_number: `B-${po.po_number.slice(-4)}-${idx + 1}`,
              expiry_date: defaultExp,
              quantity_received: Math.max(1, it.quantity_ordered - (it.quantity_received || 0)),
              free_quantity: it.free_quantity || 0,
              unit_rate: String(it.unit_rate || prod?.purchase_rate || '100.00'),
              mrp: String(prod?.mrp || '130.00'),
              gst_rate: String(it.gst_rate || prod?.gst_rate || '12.00'),
              discount_pct: String(it.discount_pct || '0.00'),
            };
          })
        );
      }
      setGrnError('');
      setShowGrnModal(true);
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to load Purchase Order items');
    }
  };

  const handleConfirmAndPostGrn = async (grnId: string, currentStatus: string) => {
    try {
      if (currentStatus === 'draft') {
        await purchaseApi.confirmGrn(grnId);
      }
      await purchaseApi.postGrn(grnId);
      fetchPurchases();
    } catch (err: any) {
      alert(err?.error?.message || 'Failed to post GRN');
    }
  };

  const handleAddItem = () => {
    setGrnItems([
      ...grnItems,
      {
        product_id: products[0]?.id || '',
        batch_number: '',
        expiry_date: '',
        quantity_received: 10,
        free_quantity: 0,
        unit_rate: '100.00',
        mrp: '130.00',
        gst_rate: '12.00',
        discount_pct: '0.00',
      },
    ]);
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const updated = [...grnItems];
    (updated[index] as any)[field] = value;
    if (field === 'product_id') {
      const p = products.find((prod) => prod.id === value);
      if (p) {
        updated[index].unit_rate = p.purchase_rate || '100.00';
        updated[index].mrp = p.mrp || '130.00';
        updated[index].gst_rate = p.gst_rate || '12.00';
      }
    }
    setGrnItems(updated);
  };

  const handleCreateGrn = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrnError('');
    if (!selectedSupplier) {
      setGrnError('Please select a supplier');
      return;
    }
    const hasInvalid = grnItems.some((i) => !i.product_id || !i.batch_number.trim());
    if (hasInvalid) {
      setGrnError('Each item must specify a valid product and batch number.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await purchaseApi.createGrn({
        supplier_id: selectedSupplier,
        purchase_order_id: grnPurchaseOrderId || undefined,
        invoice_number: invoiceNumber || undefined,
        receipt_date: receiptDate,
        items: grnItems as any,
      });
      // Automatically confirm so it's ready to post
      await purchaseApi.confirmGrn(created.grn.id);
      setGrnPurchaseOrderId(null);
      setShowGrnModal(false);
      fetchPurchases();
    } catch (err: any) {
      setGrnError(err?.error?.message || 'Failed to save GRN');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white p-3.5 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-600" />
            Purchases & GRN
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 mt-0.5">
            Inward stock arrival from pharma distributors, batch generation, and invoice ledger reconciliation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => openPoWithRecommendation()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 shadow-sm transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Raise Purchase Order
          </button>
          <button
            onClick={() => {
              setGrnPurchaseOrderId(null);
              setShowGrnModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New GRN Inward Entry
          </button>
        </div>
      </div>

      {/* AI Supplier Price & Lead-Time Recommender */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 rounded-2xl p-4 sm:p-5 text-white shadow-lg border border-indigo-500/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-400/30 shrink-0">
              <Sparkles className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex flex-wrap items-center gap-2">
                AI Supplier Price &amp; Lead-Time Recommender
                <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-200 px-2 py-0.5 rounded-full border border-indigo-400/30 uppercase tracking-wider">
                  GRN Intelligence
                </span>
              </h2>
              <p className="text-xs text-indigo-200/75 mt-0.5">
                {recLoading
                  ? 'Analyzing past GRNs, free schemes, and delivery lead times...'
                  : recData?.ai_summary || 'Select a product to compare supplier net costs and delivery speed.'}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-64 shrink-0">
            <select
              value={recProductId}
              onChange={(e) => setRecProductId(e.target.value)}
              aria-label="Filter AI supplier recommendation by product"
              className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
            >
              <option value="" className="text-slate-900">
                All Products (Overall GRN Ranking)
              </option>
              {products.map((p) => (
                <option key={p.id} value={p.id} className="text-slate-900">
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {recData && recData.recommendations.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {recData.recommendations.slice(0, 3).map((rec, idx) => {
              const isBest = idx === 0;
              return (
                <div
                  key={rec.supplier_id}
                  className={`rounded-xl p-3.5 border transition flex flex-col justify-between gap-3 ${
                    isBest
                      ? 'bg-emerald-500/10 border-emerald-400/40'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">
                          {rec.supplier_name}
                        </div>
                        <div className="text-[11px] text-slate-300">
                          {rec.grn_count} GRN(s) · {rec.credit_days}d credit
                        </div>
                      </div>
                      <span
                        className={`text-xs font-extrabold px-2 py-0.5 rounded-lg shrink-0 ${
                          isBest
                            ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-white/10 text-slate-200'
                        }`}
                      >
                        {rec.ai_score}/100
                      </span>
                    </div>

                    {rec.badges.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {rec.badges.map((b) => (
                          <span
                            key={b}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/25 text-indigo-200 border border-indigo-400/30"
                          >
                            {b === 'Lowest Net Cost' || b === 'Best Margin & Schemes' ? (
                              <TrendingDown className="w-3 h-3 text-emerald-300" />
                            ) : b === 'Fastest Delivery' ? (
                              <Zap className="w-3 h-3 text-amber-300" />
                            ) : (
                              <Award className="w-3 h-3 text-sky-300" />
                            )}
                            {b}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="bg-black/20 rounded-lg px-2.5 py-1.5">
                        <span className="text-slate-400 block text-[10px]">
                          {recProductId ? 'Net Unit Cost' : 'Avg Margin'}
                        </span>
                        <span className="font-bold text-emerald-300">
                          {recProductId
                            ? rec.avg_net_cost !== null
                              ? `₹${rec.avg_net_cost.toFixed(2)}`
                              : 'No GRN yet'
                            : `${rec.avg_margin_pct}%`}
                        </span>
                      </div>
                      <div className="bg-black/20 rounded-lg px-2.5 py-1.5">
                        <span className="text-slate-400 block text-[10px]">Lead Time</span>
                        <span className="font-bold text-sky-300">
                          {rec.avg_lead_days !== null ? `~${rec.avg_lead_days} days` : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      openPoWithRecommendation(
                        rec.supplier_id,
                        rec.avg_lead_days,
                        rec.latest_net_cost ?? rec.avg_net_cost
                      )
                    }
                    className={`w-full py-1.5 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      isBest
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                  >
                    Raise PO with {rec.supplier_name.split(' ')[0]} →
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('grn')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
            activeTab === 'grn'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          Goods Receipt Notes (GRN) ({grns.length})
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${
            activeTab === 'orders'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          Purchase Orders (PO) ({orders.length})
        </button>
      </div>

      {/* GRN Table */}
      {activeTab === 'grn' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">GRN Number</th>
                  <th className="px-4 py-3.5">Receipt Date</th>
                  <th className="px-4 py-3.5">Supplier Invoice</th>
                  <th className="px-4 py-3.5">Total Amount</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-slate-400">
                      Loading GRN records...
                    </td>
                  </tr>
                ) : grns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-400">
                      No Goods Receipt Notes yet. Click "New GRN Inward Entry" to receive stock.
                    </td>
                  </tr>
                ) : (
                  grns.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50 transition">
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-bold text-slate-900">{g.grn_number}</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 font-medium">
                        {g.receipt_date}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-700">
                        {g.invoice_number || 'Direct Receipt'}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        ₹{g.total_amount}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {g.status === 'posted' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Posted (Stock Active)
                          </span>
                        ) : g.status === 'confirmed' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                            <Clock className="w-3.5 h-3.5" />
                            Confirmed (Pending Post)
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            Draft
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {g.status !== 'posted' && (
                          <button
                            onClick={() => handleConfirmAndPostGrn(g.id, g.status)}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold shadow-xs transition"
                          >
                            Post to Stock →
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PO Table */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">PO Number</th>
                  <th className="px-4 py-3.5">Order Date</th>
                  <th className="px-4 py-3.5">Total Amount</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-slate-400">
                      No Purchase Orders recorded.
                    </td>
                  </tr>
                ) : (
                  orders.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50 transition">
                      <td className="px-5 py-3.5 font-mono font-bold text-slate-900">{po.po_number}</td>
                      <td className="px-4 py-3.5">{po.order_date}</td>
                      <td className="px-4 py-3.5 font-bold">₹{po.total_amount}</td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                            po.status === 'received'
                              ? 'bg-emerald-100 text-emerald-800'
                              : po.status === 'confirmed'
                              ? 'bg-sky-100 text-sky-800'
                              : po.status === 'cancelled'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {po.status === 'draft' && (
                            <button
                              type="button"
                              onClick={() => handleUpdatePoStatus(po.id, 'confirmed')}
                              className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-md text-xs font-semibold transition cursor-pointer"
                            >
                              Confirm PO
                            </button>
                          )}
                          {(po.status === 'draft' || po.status === 'confirmed' || po.status === 'partial') && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReceivePoToGrn(po.id)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold transition cursor-pointer"
                              >
                                Receive → GRN
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdatePoStatus(po.id, 'cancelled')}
                                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-md text-xs font-semibold transition cursor-pointer"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New GRN Modal */}
      {showGrnModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Inward Goods Receipt Note (GRN)</h3>
                <p className="text-xs text-slate-500">Record supplier invoice and allocate batches to live inventory.</p>
              </div>
              <button onClick={() => setShowGrnModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {grnError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {grnError}
              </div>
            )}

            <form onSubmit={handleCreateGrn} className="space-y-4 text-xs">
              <DocumentScanner
                documentType="bill"
                label="Scan Supplier Invoice Photo (Auto-fill Batches & Qty)"
                onExtracted={(ext) => {
                  if (ext.supplier_id) setSelectedSupplier(ext.supplier_id);
                  if (ext.invoice_number) setInvoiceNumber(ext.invoice_number);
                  if (ext.receipt_date && /^\d{4}-\d{2}-\d{2}$/.test(ext.receipt_date)) {
                    setReceiptDate(ext.receipt_date);
                  }
                  if (Array.isArray(ext.items) && ext.items.length > 0) {
                    setGrnItems(
                      ext.items.map((it: any) => ({
                        product_id: it.product_id || products[0]?.id || '',
                        batch_number: it.batch_number || '',
                        expiry_date: /^\d{4}-\d{2}-\d{2}$/.test(it.expiry_date || '')
                          ? it.expiry_date
                          : '',
                        quantity_received: Number(it.quantity_received) || 1,
                        free_quantity: Number(it.free_quantity) || 0,
                        unit_rate: String(it.unit_rate || '0.00'),
                        mrp: String(it.mrp || '0.00'),
                        gst_rate: String(it.gst_rate || '12.00'),
                        discount_pct: '0.00',
                      }))
                    );
                  }
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Supplier / Distributor *</label>
                  <select
                    value={selectedSupplier}
                    onChange={(e) => setSelectedSupplier(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium"
                    required
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code || 'Distributor'})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Supplier Tax Invoice No.</label>
                  <input
                    type="text"
                    placeholder="e.g. INV-2026-449"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Receipt Date</label>
                  <input
                    type="date"
                    value={receiptDate}
                    onChange={(e) => setReceiptDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Line Items & Batches
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs text-emerald-600 font-semibold hover:text-emerald-800"
                  >
                    + Add Another Item
                  </button>
                </div>

                {grnItems.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Product *</label>
                        <select
                          value={item.product_id}
                          onChange={(e) => handleItemChange(idx, 'product_id', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
                          required
                        >
                          <option value="">-- Choose Product --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.unit})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Batch Number *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. B2409"
                          value={item.batch_number}
                          onChange={(e) => handleItemChange(idx, 'batch_number', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-mono font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Expiry Date</label>
                        <input
                          type="date"
                          value={item.expiry_date}
                          onChange={(e) => handleItemChange(idx, 'expiry_date', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Received Qty</label>
                        <input
                          type="number"
                          value={item.quantity_received}
                          onChange={(e) => handleItemChange(idx, 'quantity_received', parseInt(e.target.value) || 0)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Purchase Rate (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.unit_rate}
                          onChange={(e) => handleItemChange(idx, 'unit_rate', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Printed MRP (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.mrp}
                          onChange={(e) => handleItemChange(idx, 'mrp', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">GST Rate</label>
                        <select
                          value={item.gst_rate}
                          onChange={(e) => handleItemChange(idx, 'gst_rate', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs"
                        >
                          <option value="0.00">0%</option>
                          <option value="5.00">5%</option>
                          <option value="12.00">12%</option>
                          <option value="18.00">18%</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowGrnModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {submitting ? 'Creating GRN...' : 'Save & Confirm GRN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Purchase Order Modal */}
      {showPoModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  Raise Purchase Order (PO)
                </h3>
                <p className="text-xs text-slate-500">
                  Pre-scored with historical GRN net rates &amp; supplier lead times.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPoModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {poError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {poError}
              </div>
            )}

            <form onSubmit={handleCreatePo} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Supplier *</label>
                  <select
                    value={poSupplierId}
                    onChange={(e) => setPoSupplierId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-medium"
                    required
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Order Date</label>
                  <input
                    type="date"
                    value={poOrderDate}
                    onChange={(e) => setPoOrderDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Expected Delivery</label>
                  <input
                    type="date"
                    value={poExpectedDate}
                    onChange={(e) => setPoExpectedDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Order Line Items
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setPoItems([
                        ...poItems,
                        {
                          product_id: products[0]?.id || '',
                          quantity_ordered: 50,
                          unit_rate: products[0]?.purchase_rate || '100.00',
                          discount_pct: '0.00',
                          gst_rate: products[0]?.gst_rate || '12.00',
                          free_quantity: 0,
                        },
                      ])
                    }
                    className="text-xs text-indigo-600 font-semibold hover:text-indigo-800"
                  >
                    + Add Item
                  </button>
                </div>

                {poItems.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Product *</label>
                        <select
                          value={item.product_id}
                          onChange={(e) => handlePoItemChange(idx, 'product_id', e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
                          required
                        >
                          <option value="">-- Choose Product --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">Qty Ordered *</label>
                        <input
                          type="number"
                          min={1}
                          value={item.quantity_ordered}
                          onChange={(e) =>
                            handlePoItemChange(idx, 'quantity_ordered', parseInt(e.target.value) || 1)
                          }
                          className="w-full px-2 py-1.5 border border-slate-200 rounded-lg bg-white text-xs font-semibold"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Unit Rate (₹)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.unit_rate}
                          onChange={(e) => handlePoItemChange(idx, 'unit_rate', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Free Qty</label>
                        <input
                          type="number"
                          min={0}
                          value={item.free_quantity}
                          onChange={(e) =>
                            handlePoItemChange(idx, 'free_quantity', parseInt(e.target.value) || 0)
                          }
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">Disc %</label>
                        <input
                          type="number"
                          step="0.01"
                          value={item.discount_pct}
                          onChange={(e) => handlePoItemChange(idx, 'discount_pct', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-1">GST %</label>
                        <select
                          value={item.gst_rate}
                          onChange={(e) => handlePoItemChange(idx, 'gst_rate', e.target.value)}
                          className="w-full px-2 py-1 border border-slate-200 rounded-md bg-white text-xs"
                        >
                          <option value="0.00">0%</option>
                          <option value="5.00">5%</option>
                          <option value="12.00">12%</option>
                          <option value="18.00">18%</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional delivery or scheme instructions..."
                  value={poNotes}
                  onChange={(e) => setPoNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPoModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={poSubmitting}
                  className="px-5 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  {poSubmitting ? 'Creating PO...' : 'Create Draft PO'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
