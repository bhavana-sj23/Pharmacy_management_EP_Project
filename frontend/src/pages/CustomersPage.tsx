import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  UserCheck,
  CreditCard,
  History,
  AlertTriangle,
  Stethoscope,
  Phone,
  Mail,
  MapPin,
  X,
  IndianRupee,
  CheckCircle,
} from 'lucide-react';
import { customersApi } from '../services/api';
import type { Customer, Doctor, CustomerLedgerEntry } from '../types';

export const CustomersPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'customers' | 'doctors'>('customers');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [showAddDoctorModal, setShowAddDoctorModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<CustomerLedgerEntry[]>([]);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [showRepayModal, setShowRepayModal] = useState(false);

  // Repayment form
  const [repayAmount, setRepayAmount] = useState('');
  const [repayMode, setRepayMode] = useState('cash');
  const [repayNotes, setRepayNotes] = useState('');
  const [repaySubmitting, setRepaySubmitting] = useState(false);
  const [repaySuccess, setRepaySuccess] = useState('');

  // Add Customer Form
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cAllergies, setCAllergies] = useState('');
  const [cChronic, setCChronic] = useState('');
  const [cCreditLimit, setCCreditLimit] = useState('5000.00');
  const [cError, setCError] = useState('');
  const [cSubmitting, setCSubmitting] = useState(false);

  // Add Doctor Form
  const [dName, setDName] = useState('');
  const [dRegNumber, setDRegNumber] = useState('');
  const [dQual, setDQual] = useState('');
  const [dSpec, setDSpec] = useState('');
  const [dHospital, setDHospital] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dError, setDError] = useState('');
  const [dSubmitting, setDSubmitting] = useState(false);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const res = await customersApi.listCustomers({ query: searchQuery, per_page: 50 });
      setCustomers(res.items);
    } catch (err) {
      console.error('Failed to load customers', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      setLoading(true);
      const res = await customersApi.listDoctors(searchQuery);
      setDoctors(res.doctors);
    } catch (err) {
      console.error('Failed to load doctors', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (activeTab === 'customers') {
        fetchCustomers();
      } else {
        fetchDoctors();
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, activeTab]);

  const handleOpenLedger = async (cust: Customer) => {
    setSelectedCustomer(cust);
    setShowLedgerModal(true);
    try {
      const res = await customersApi.getCustomer(cust.id);
      setLedgerEntries(res.customer.recent_ledger || []);
    } catch (err) {
      console.error('Failed to load ledger', err);
    }
  };

  const handleOpenRepay = (cust: Customer) => {
    setSelectedCustomer(cust);
    setRepayAmount(cust.current_balance);
    setRepayNotes('Udhaar payment received');
    setRepaySuccess('');
    setShowRepayModal(true);
  };

  const handleRepaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setRepaySubmitting(true);
    try {
      const res = await customersApi.recordRepayment(selectedCustomer.id, {
        amount: repayAmount,
        payment_mode: repayMode,
        notes: repayNotes,
      });
      setRepaySuccess(`Repayment of ₹${repayAmount} recorded successfully! Remaining: ₹${res.new_balance}`);
      fetchCustomers();
      setTimeout(() => {
        setShowRepayModal(false);
      }, 1500);
    } catch (err: unknown) {
      alert((err as Error).message || 'Failed to record repayment');
    } finally {
      setRepaySubmitting(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cPhone.trim()) {
      setCError('Name and Phone number are required.');
      return;
    }
    setCSubmitting(true);
    setCError('');
    try {
      await customersApi.createCustomer({
        name: cName.trim(),
        phone: cPhone.trim(),
        email: cEmail.trim() || undefined,
        address: cAddress.trim() || undefined,
        allergies: cAllergies.trim() || undefined,
        chronic_conditions: cChronic.trim() || undefined,
        credit_limit: cCreditLimit || '5000.00',
      });
      setShowAddCustomerModal(false);
      setCName('');
      setCPhone('');
      setCEmail('');
      setCAddress('');
      setCAllergies('');
      setCChronic('');
      fetchCustomers();
    } catch (err: unknown) {
      setCError((err as Error).message || 'Failed to create customer');
    } finally {
      setCSubmitting(false);
    }
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dName.trim()) {
      setDError('Doctor name is required.');
      return;
    }
    setDSubmitting(true);
    setDError('');
    try {
      await customersApi.createDoctor({
        name: dName.trim(),
        reg_number: dRegNumber.trim() || undefined,
        qualification: dQual.trim() || undefined,
        specialization: dSpec.trim() || undefined,
        hospital_name: dHospital.trim() || undefined,
        phone: dPhone.trim() || undefined,
      });
      setShowAddDoctorModal(false);
      setDName('');
      setDRegNumber('');
      setDQual('');
      setDSpec('');
      setDHospital('');
      setDPhone('');
      fetchDoctors();
    } catch (err: unknown) {
      setDError((err as Error).message || 'Failed to register doctor');
    } finally {
      setDSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 dark:text-emerald-400" />
            Patients & Doctors
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Manage customer health profiles, known allergies, chronic conditions, and credit (udhaar) accounts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'customers' ? (
            <button
              onClick={() => setShowAddCustomerModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Register Patient
            </button>
          ) : (
            <button
              onClick={() => setShowAddDoctorModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Register Doctor
            </button>
          )}
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-700/50 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('customers')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'customers'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Patients ({customers.length})
          </button>
          <button
            onClick={() => setActiveTab('doctors')}
            className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'doctors'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Doctors ({doctors.length})
          </button>
        </div>

        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder={activeTab === 'customers' ? "Search patient name, phone, allergies..." : "Search doctor name, reg no, clinic..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="text-center py-12 text-slate-500 dark:text-slate-400">Loading directory records...</div>
      ) : activeTab === 'customers' ? (
        /* Customers Table */
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Patient Name</th>
                  <th className="py-3 px-4 font-semibold">Contact</th>
                  <th className="py-3 px-4 font-semibold">Health & Allergies</th>
                  <th className="py-3 px-4 font-semibold text-right">Udhaar Balance</th>
                  <th className="py-3 px-4 font-semibold text-right">Credit Limit</th>
                  <th className="py-3 px-4 font-semibold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No patients found matching your search.
                    </td>
                  </tr>
                ) : (
                  customers.map((cust) => {
                    const balance = parseFloat(cust.current_balance || '0');
                    return (
                      <tr key={cust.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 dark:text-white">{cust.name}</div>
                          {cust.address && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3" />
                              {cust.address}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {cust.phone}
                          </div>
                          {cust.email && (
                            <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              <Mail className="h-3 w-3 text-slate-400" />
                              {cust.email}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {cust.allergies ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300">
                                <AlertTriangle className="h-3 w-3" />
                                {cust.allergies}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">No known allergies</span>
                            )}
                            {cust.chronic_conditions && (
                              <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                {cust.chronic_conditions}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span
                            className={`font-semibold ${
                              balance > 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            ₹{balance.toFixed(2)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">
                          ₹{parseFloat(cust.credit_limit || '0').toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {balance > 0 && (
                              <button
                                onClick={() => handleOpenRepay(cust)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-md hover:bg-emerald-100 transition-colors cursor-pointer"
                                title="Record repayment"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                Collect
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenLedger(cust)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 rounded-md hover:bg-slate-200 transition-colors cursor-pointer"
                              title="View Ledger"
                            >
                              <History className="h-3.5 w-3.5" />
                              Ledger
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Doctors Table */
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Doctor Name</th>
                  <th className="py-3 px-4 font-semibold">Medical Reg. Number</th>
                  <th className="py-3 px-4 font-semibold">Specialization</th>
                  <th className="py-3 px-4 font-semibold">Clinic / Hospital</th>
                  <th className="py-3 px-4 font-semibold">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {doctors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No registered doctors found. Click "Register Doctor" to add one.
                    </td>
                  </tr>
                ) : (
                  doctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white flex items-center gap-2">
                        <Stethoscope className="h-4 w-4 text-blue-500" />
                        {doc.name}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded text-slate-800 dark:text-slate-200">
                          {doc.reg_number || 'N/A'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {doc.specialization || doc.qualification || 'General Practice'}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{doc.hospital_name || 'Private Clinic'}</td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{doc.phone || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Collect Repayment Modal */}
      {showRepayModal && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-md w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                Collect Udhaar Repayment
              </h3>
              <button onClick={() => setShowRepayModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRepaySubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Patient</label>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{selectedCustomer.name} ({selectedCustomer.phone})</div>
                <div className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
                  Current Outstanding: ₹{parseFloat(selectedCustomer.current_balance).toFixed(2)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Repayment Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={repayAmount}
                  onChange={(e) => setRepayAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Payment Tender</label>
                <select
                  value={repayMode}
                  onChange={(e) => setRepayMode(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI / QR Code</option>
                  <option value="card">Debit / Credit Card</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Notes / Reference</label>
                <input
                  type="text"
                  value={repayNotes}
                  onChange={(e) => setRepayNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              {repaySuccess && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  {repaySuccess}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRepayModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={repaySubmitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {repaySubmitting ? 'Recording...' : 'Confirm Repayment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Ledger Modal */}
      {showLedgerModal && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="h-5 w-5 text-emerald-600" />
                  Customer Udhaar Ledger: {selectedCustomer.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Current Balance: ₹{parseFloat(selectedCustomer.current_balance).toFixed(2)} | Phone: {selectedCustomer.phone}
                </p>
              </div>
              <button onClick={() => setShowLedgerModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 mt-4">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                    <th className="py-2 px-3 font-semibold">Date</th>
                    <th className="py-2 px-3 font-semibold">Type</th>
                    <th className="py-2 px-3 font-semibold">Details / Notes</th>
                    <th className="py-2 px-3 font-semibold text-right">Amount</th>
                    <th className="py-2 px-3 font-semibold text-right">Balance After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        No ledger transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    ledgerEntries.map((ent) => (
                      <tr key={ent.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                        <td className="py-2.5 px-3 text-slate-500">
                          {new Date(ent.created_at).toLocaleDateString()} {new Date(ent.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full font-medium ${
                              ent.entry_type === 'credit_sale'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            }`}
                          >
                            {ent.entry_type === 'credit_sale' ? 'Credit Sale' : 'Payment'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{ent.notes || '—'}</td>
                        <td
                          className={`py-2.5 px-3 text-right font-semibold ${
                            ent.entry_type === 'credit_sale'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {ent.entry_type === 'credit_sale' ? `+₹${ent.amount}` : `-₹${ent.amount}`}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                          ₹{parseFloat(ent.balance_after).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setShowLedgerModal(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-lg w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="h-5 w-5 text-emerald-600" />
                Register New Patient
              </h3>
              <button onClick={() => setShowAddCustomerModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomer} className="mt-4 space-y-3">
              {cError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-lg text-xs">
                  {cError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Patient Name *</label>
                  <input
                    type="text"
                    required
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="e.g. Ramesh Kumar"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Email</label>
                <input
                  type="email"
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                  placeholder="Optional email"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Address / Landmark</label>
                <input
                  type="text"
                  value={cAddress}
                  onChange={(e) => setCAddress(e.target.value)}
                  placeholder="Street, City, Pincode"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-red-600 dark:text-red-400 mb-1 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    Known Allergies
                  </label>
                  <input
                    type="text"
                    value={cAllergies}
                    onChange={(e) => setCAllergies(e.target.value)}
                    placeholder="e.g. Sulfa, Penicillin, Aspirin"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-red-200 dark:border-red-900/50 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-amber-600 dark:text-amber-400 mb-1">
                    Chronic Conditions
                  </label>
                  <input
                    type="text"
                    value={cChronic}
                    onChange={(e) => setCChronic(e.target.value)}
                    placeholder="e.g. Diabetes, Hypertension"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-amber-200 dark:border-amber-900/50 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 flex items-center gap-1">
                  <IndianRupee className="h-3 w-3" />
                  Credit Limit (Udhaar Allowed ₹)
                </label>
                <input
                  type="number"
                  step="100"
                  value={cCreditLimit}
                  onChange={(e) => setCCreditLimit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={cSubmitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {cSubmitting ? 'Registering...' : 'Save Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Doctor Modal */}
      {showAddDoctorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-lg w-full p-6 shadow-xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-blue-600" />
                Register Prescribing Doctor
              </h3>
              <button onClick={() => setShowAddDoctorModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDoctor} className="mt-4 space-y-3">
              {dError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-lg text-xs">
                  {dError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Doctor Name *</label>
                <input
                  type="text"
                  required
                  value={dName}
                  onChange={(e) => setDName(e.target.value)}
                  placeholder="e.g. Dr. K. M. Rao"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Medical Reg. Number</label>
                  <input
                    type="text"
                    value={dRegNumber}
                    onChange={(e) => setDRegNumber(e.target.value)}
                    placeholder="e.g. KMC-12345"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Qualification</label>
                  <input
                    type="text"
                    value={dQual}
                    onChange={(e) => setDQual(e.target.value)}
                    placeholder="MBBS, MD, DCH"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Specialization</label>
                  <input
                    type="text"
                    value={dSpec}
                    onChange={(e) => setDSpec(e.target.value)}
                    placeholder="e.g. General Medicine, Pediatrics"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Hospital / Clinic</label>
                  <input
                    type="text"
                    value={dHospital}
                    onChange={(e) => setDHospital(e.target.value)}
                    placeholder="e.g. Manipal Hospital"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Phone</label>
                <input
                  type="tel"
                  value={dPhone}
                  onChange={(e) => setDPhone(e.target.value)}
                  placeholder="Doctor / Clinic contact"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowAddDoctorModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dSubmitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {dSubmitting ? 'Registering...' : 'Save Doctor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

