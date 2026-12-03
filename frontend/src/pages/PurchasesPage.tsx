import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  FileCheck,
  Plus,
  CheckCircle,
  Clock,
  X
} from 'lucide-react';
import { purchaseApi, supplierApi, inventoryApi } from '../services/api';
import type { PurchaseOrder, GRN, Supplier, Product } from '../types';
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
        invoice_number: invoiceNumber || undefined,
        receipt_date: receiptDate,
        items: grnItems as any,
      });
      // Automatically confirm so it's ready to post
      await purchaseApi.confirmGrn(created.grn.id);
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
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGrnModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            New GRN Inward Entry
          </button>
        </div>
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
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="text-center py-12 text-slate-400">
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
                        <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 uppercase">
                          {po.status}
                        </span>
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
    </div>
  );
};
