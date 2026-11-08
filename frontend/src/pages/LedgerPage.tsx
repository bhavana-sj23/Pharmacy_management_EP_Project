import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Clock,
  CreditCard,
  Lock,
  Unlock,
} from 'lucide-react';
import { posApi, customersApi } from '../services/api';
import type { CashRegisterSession, Customer } from '../types';

export const LedgerPage: React.FC = () => {
  const [activeSession, setActiveSession] = useState<CashRegisterSession | null>(null);
  const [customersWithBalance, setCustomersWithBalance] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  // Close shift modal
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [closingCash, setClosingCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [closingSubmitting, setClosingSubmitting] = useState(false);

  const fetchLedgerData = async () => {
    try {
      setLoading(true);
      const [regRes, custRes] = await Promise.all([
        posApi.getCurrentRegister(),
        customersApi.listCustomers({ per_page: 100 }),
      ]);
      setActiveSession(regRes.session);
      const debtors = custRes.items.filter((c) => parseFloat(c.current_balance || '0') > 0);
      setCustomersWithBalance(debtors);
    } catch (err) {
      console.error('Failed to load ledger data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLedgerData();
  }, []);

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setClosingSubmitting(true);
    try {
      await posApi.closeRegister({
        closing_balance: closingCash,
        notes: closingNotes,
      });
      setShowCloseModal(false);
      fetchLedgerData();
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to close register shift');
    } finally {
      setClosingSubmitting(false);
    }
  };

  const totalOutstandingUdhaar = customersWithBalance.reduce(
    (acc, c) => acc + parseFloat(c.current_balance || '0'),
    0
  );

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 dark:text-emerald-400" />
            Financial Ledgers & Daybook
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Monitor counter cash register shifts, track customer Udhaar debts, and reconcile daily collections.
          </p>
        </div>

        {activeSession && activeSession.status === 'open' && (
          <button
            onClick={() => {
              setClosingCash(activeSession.expected_closing_balance || '0.00');
              setShowCloseModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            Close Shift & Reconcile Till
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading ledger data...</div>
      ) : (
        <>
          {/* Active Cash Register Shift Card */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700/60">
              <div className="flex items-center gap-3">
                <span
                  className={`p-2 rounded-lg ${
                    activeSession?.status === 'open'
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  {activeSession?.status === 'open' ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </span>
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">
                    Counter Cash Register: {activeSession?.status === 'open' ? 'Shift Active' : 'No Open Shift'}
                  </h3>
                  {activeSession?.opened_at && (
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3" />
                      Opened at: {new Date(activeSession.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
              </div>

              {activeSession && (
                <span className="px-3 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold text-xs uppercase rounded-full">
                  Shift #{activeSession.id.slice(0, 8)}
                </span>
              )}
            </div>

            {activeSession ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4 pt-2">
                <div>
                  <span className="text-xs text-slate-500 block">Opening Cash Balance</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white">
                    ₹{parseFloat(activeSession.opening_balance || '0').toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Counter Cash Collected</span>
                  <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                    +₹{parseFloat(activeSession.cash_sales || '0').toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">UPI / Digital Sales</span>
                  <span className="text-lg font-bold text-blue-600 dark:text-blue-400">
                    ₹{parseFloat(activeSession.upi_sales || '0').toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Expected Physical Till</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white font-mono">
                    ₹{parseFloat(activeSession.expected_closing_balance || '0').toFixed(2)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 mt-4">
                No register shift currently open. Open a register shift from the POS billing terminal to track live drawer collections.
              </p>
            )}
          </div>

          {/* Customer Udhaar Balances */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-rose-500" />
                  Outstanding Customer Credit (Udhaar Debtors)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Customers with active credit balances requiring settlement.
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 block">Total Outstanding Udhaar</span>
                <span className="text-lg font-bold text-rose-600 dark:text-rose-400 font-mono">
                  ₹{totalOutstandingUdhaar.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4 font-semibold">Customer Name</th>
                    <th className="py-3 px-4 font-semibold">Phone</th>
                    <th className="py-3 px-4 font-semibold text-right">Credit Limit</th>
                    <th className="py-3 px-4 font-semibold text-right">Outstanding Balance</th>
                    <th className="py-3 px-4 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {customersWithBalance.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        🎉 All customer credit accounts are clear! Zero outstanding Udhaar debts.
                      </td>
                    </tr>
                  ) : (
                    customersWithBalance.map((cust) => (
                      <tr key={cust.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                        <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{cust.name}</td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{cust.phone}</td>
                        <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-400">
                          ₹{parseFloat(cust.credit_limit || '0').toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-600 dark:text-rose-400 font-mono">
                          ₹{parseFloat(cust.current_balance || '0').toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300">
                            Due
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Close Shift Modal */}
      {showCloseModal && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700">
            <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="h-5 w-5 text-rose-600" />
              Reconcile & Close Cash Drawer
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Count the physical cash in the till and enter below to compute discrepancy.
            </p>

            <form onSubmit={handleCloseShift} className="mt-4 space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Opening Balance:</span>
                  <span className="font-semibold">₹{activeSession.opening_balance}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Cash Sales:</span>
                  <span className="font-semibold text-emerald-600">+₹{activeSession.cash_sales}</span>
                </div>
                <div className="flex justify-between border-t pt-1 font-bold">
                  <span>Expected in Till:</span>
                  <span>₹{activeSession.expected_closing_balance}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Actual Physical Cash Counted (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Closing Shift Notes
                </label>
                <input
                  type="text"
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="e.g. Evening shift handover"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={closingSubmitting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {closingSubmitting ? 'Closing Shift...' : 'Close & Lock Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
