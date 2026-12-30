import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Download, Printer, CheckCircle, Store, Phone, MapPin, ShieldCheck } from 'lucide-react';

interface InvoiceItem {
  product_name: string;
  batch_number?: string;
  expiry_date?: string;
  quantity: number;
  unit_price: string;
  total_amount: string;
}

interface InvoiceData {
  id: string;
  invoice_number: string;
  invoice_date: string;
  customer_name: string;
  customer_phone?: string;
  doctor_name?: string;
  payment_mode: string;
  subtotal: string;
  discount_amount: string;
  total_tax: string;
  total_amount: string;
  items: InvoiceItem[];
  store?: Record<string, string>;
}

export const PublicInvoicePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const apiBase = import.meta.env.VITE_API_URL || '';

  useEffect(() => {
    if (!id) return;
    fetch(`${apiBase}/api/v1/pos/public/invoices/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error('Invoice not found or expired');
        return res.json();
      })
      .then((data) => {
        setInvoice(data.invoice);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load invoice');
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 text-center space-y-2">
          <div className="animate-spin w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Loading your E-Invoice...</p>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center max-w-md space-y-3">
          <div className="w-12 h-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto font-bold text-xl">
            !
          </div>
          <h2 className="text-lg font-bold text-slate-900">Invoice Not Available</h2>
          <p className="text-xs text-slate-500">{error || 'Could not locate the requested sales invoice.'}</p>
        </div>
      </div>
    );
  }

  const store = invoice.store || {};
  const storeName = store.store_name || 'AI-Powered Multi-Branch Pharmacy Management System';
  const storeAddress = store.store_address || 'Main Road, Bengaluru, Karnataka - 560001';
  const storePhone = store.store_phone || '9876543210';
  const storeGstin = store.store_gstin || '29ABCDE1234F1Z5';
  const storeDl = `20B-${store.store_dl_20b || 'KA-1234'} / 21B-${store.store_dl_21b || 'KA-5678'}`;

  const pdfDownloadUrl = `${apiBase}/api/v1/pos/public/invoices/${invoice.id}/pdf`;

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Action Bar */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <span className="font-bold text-slate-900 text-xs block">Official Tax Invoice</span>
              <span className="text-[10px] text-slate-400 font-mono">Invoice #{invoice.invoice_number}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={pdfDownloadUrl}
              download
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </a>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold border border-slate-200 transition"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>

        {/* Printable/Viewable Invoice Sheet */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-6 text-slate-900">
          {/* Pharmacy Header */}
          <div className="text-center pb-4 border-b border-slate-200 space-y-1">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto mb-2">
              <Store className="w-5 h-5" />
            </div>
            <h1 className="font-extrabold text-base sm:text-lg text-slate-900 uppercase tracking-tight">{storeName}</h1>
            <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {storeAddress}
            </p>
            <p className="text-xs text-slate-500 flex items-center justify-center gap-1">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              Ph: {storePhone}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-slate-600">
              <span className="bg-slate-50 px-2 py-0.5 rounded border border-slate-200">GSTIN: {storeGstin}</span>
              <span className="bg-slate-50 px-2 py-0.5 rounded border border-slate-200">DL: {storeDl}</span>
            </div>
          </div>

          {/* Invoice & Customer Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Invoice Number</span>
              <span className="font-bold font-mono text-slate-800">{invoice.invoice_number}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Date & Time</span>
              <span className="font-semibold text-slate-800">{invoice.invoice_date?.replace('T', ' ').split('.')[0]}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Payment Mode</span>
              <span className="font-bold text-emerald-700 uppercase">{invoice.payment_mode}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-slate-400 block">Customer</span>
              <span className="font-semibold text-slate-800">{invoice.customer_name}</span>
            </div>
            {invoice.customer_phone && (
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Phone</span>
                <span className="font-mono text-slate-800">{invoice.customer_phone}</span>
              </div>
            )}
            {invoice.doctor_name && (
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 block">Prescribed By</span>
                <span className="font-semibold text-amber-800">{invoice.doctor_name}</span>
              </div>
            )}
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-semibold bg-slate-50/60">
                  <th className="py-2 px-2.5">#</th>
                  <th className="py-2 px-2.5">Item Description</th>
                  <th className="py-2 px-2.5">Batch</th>
                  <th className="py-2 px-2.5">Expiry</th>
                  <th className="py-2 px-2.5 text-center">Qty</th>
                  <th className="py-2 px-2.5 text-right">MRP (₹)</th>
                  <th className="py-2 px-2.5 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items?.map((it, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-2 px-2.5 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="py-2 px-2.5 font-semibold text-slate-900">{it.product_name}</td>
                    <td className="py-2 px-2.5 font-mono text-[11px] text-slate-600">{it.batch_number || '—'}</td>
                    <td className="py-2 px-2.5 text-[11px] text-slate-600">{it.expiry_date || '—'}</td>
                    <td className="py-2 px-2.5 text-center font-bold text-slate-800">{it.quantity}</td>
                    <td className="py-2 px-2.5 text-right font-mono">₹{it.unit_price}</td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-slate-900">₹{it.total_amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Section */}
          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="text-[11px] text-slate-500 space-y-0.5">
              <div className="flex items-center gap-1 text-emerald-700 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Drugs & Cosmetics Act Rule 65 Compliant
              </div>
              <p>Computer generated invoice, no physical signature required.</p>
            </div>

            <div className="w-full sm:w-64 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span className="font-mono">₹{invoice.subtotal}</span>
              </div>
              {parseFloat(invoice.discount_amount) > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount:</span>
                  <span className="font-mono font-bold">-₹{invoice.discount_amount}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>GST Tax:</span>
                <span className="font-mono">₹{invoice.total_tax}</span>
              </div>
              <div className="flex justify-between text-base font-extrabold text-emerald-900 pt-2 border-t border-slate-200">
                <span>Total Amount:</span>
                <span className="font-mono text-emerald-700">₹{invoice.total_amount}</span>
              </div>
            </div>
          </div>

          {/* Bottom Direct PDF Download Banner */}
          <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 text-center space-y-2">
            <p className="text-xs font-semibold text-emerald-900">
              Save a digital copy of your prescription tax invoice on your phone:
            </p>
            <a
              href={pdfDownloadUrl}
              download
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              <Download className="w-4 h-4" />
              Download Official PDF Invoice
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
