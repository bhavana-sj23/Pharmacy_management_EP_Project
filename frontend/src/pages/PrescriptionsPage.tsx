import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  Search,
  AlertTriangle,
  Calendar,
  X,
  User,
  Stethoscope,
  Trash2,
  ShieldAlert,
  UserPlus,
  Users,
  MessageCircle,
} from 'lucide-react';
import { prescriptionsApi, customersApi, inventoryApi } from '../services/api';
import { buildWhatsAppUrl, formatWhatsAppRxReminderMessage } from '../lib/whatsapp';
import { DocumentScanner } from '../components/ui/DocumentScanner';
import type { Prescription, Customer, Doctor, Product, SafetyWarning } from '../types';

export const PrescriptionsPage: React.FC = () => {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedRx, setSelectedRx] = useState<Prescription | null>(null);

  // Form State
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [patientMode, setPatientMode] = useState<'existing' | 'new'>('existing');
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');
  const [newPatientAllergies, setNewPatientAllergies] = useState('');
  const [doctorMode, setDoctorMode] = useState<'existing' | 'new'>('existing');
  const [newDoctorName, setNewDoctorName] = useState('');
  const [newDoctorReg, setNewDoctorReg] = useState('');
  const [rxDate, setRxDate] = useState(new Date().toISOString().split('T')[0]);
  const [validityDate, setValidityDate] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [isRepeatable, setIsRepeatable] = useState(false);
  const [totalRefills, setTotalRefills] = useState(1);
  const [notes, setNotes] = useState('');
  const [rxItems, setRxItems] = useState<
    Array<{
      product_id?: string;
      medicine_name: string;
      dosage: string;
      frequency: string;
      duration: string;
      instructions: string;
    }>
  >([
    { medicine_name: '', dosage: '', frequency: '1-0-1 (After Food)', duration: '5 days', instructions: '' }
  ]);

  // Safety checks
  const [safetyWarnings, setSafetyWarnings] = useState<SafetyWarning[]>([]);
  const [checkingSafety, setCheckingSafety] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const res = await prescriptionsApi.listPrescriptions();
      setPrescriptions(res.prescriptions);
    } catch (err) {
      console.error('Failed to load prescriptions', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDependencies = async () => {
    try {
      const [cRes, dRes, pRes] = await Promise.all([
        customersApi.listCustomers({ per_page: 100 }),
        customersApi.listDoctors(),
        inventoryApi.listProducts({ per_page: 100 }),
      ]);
      setCustomers(cRes.items);
      setDoctors(dRes.doctors);
      setProducts(pRes.items);
    } catch (err) {
      console.error('Failed to load dependency data', err);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
    loadDependencies();
  }, []);

  const handleAddItem = () => {
    setRxItems([
      ...rxItems,
      { medicine_name: '', dosage: '', frequency: '1-0-1 (After Food)', duration: '5 days', instructions: '' },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (rxItems.length <= 1) return;
    setRxItems(rxItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, val: string) => {
    const updated = [...rxItems];
    updated[index] = { ...updated[index], [field]: val };

    // Auto-match product_id if selecting medicine
    if (field === 'medicine_name') {
      const matched = products.find((p) => p.name.toLowerCase() === val.toLowerCase());
      if (matched) {
        updated[index].product_id = matched.id;
      }
    }
    setRxItems(updated);
  };

  // Run Drug-Allergy Safety Check
  const runSafetyCheck = async () => {
    let custId = selectedCustomerId;
    if (patientMode === 'new') {
      if (!newPatientAllergies.trim()) {
        alert('No drug allergies specified for this new patient.');
        return;
      }
      const allergyLower = newPatientAllergies.toLowerCase();
      const matchedAllergies = rxItems.filter(
        (it) => it.medicine_name && allergyLower.includes(it.medicine_name.toLowerCase())
      );
      if (matchedAllergies.length > 0) {
        setSafetyWarnings(
          matchedAllergies.map((m) => ({
            product_id: m.product_id || '',
            product_name: m.medicine_name,
            severity: 'CRITICAL' as const,
            allergy_detected: newPatientAllergies,
            message: `New Patient has documented allergy to '${newPatientAllergies}' which conflicts with prescribed '${m.medicine_name}'!`,
          }))
        );
        return;
      } else {
        alert(`✅ Checked: No direct conflict found between allergies ('${newPatientAllergies}') and prescribed medicines.`);
        return;
      }
    }

    if (!custId) {
      alert('Please select or enter patient details first to check for allergies.');
      return;
    }
    const productIds = rxItems
      .map((it) => it.product_id)
      .filter((id): id is string => Boolean(id));

    if (productIds.length === 0) {
      alert('Link medicines from catalog to run clinical interaction & allergy check.');
      return;
    }

    setCheckingSafety(true);
    try {
      const res = await prescriptionsApi.checkSafety(custId, productIds);
      setSafetyWarnings(res.warnings);
      if (res.warnings.length === 0) {
        alert('✅ No documented drug allergies found for this patient.');
      }
    } catch (err) {
      console.error('Safety check failed', err);
    } finally {
      setCheckingSafety(false);
    }
  };

  const handleCreatePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rxItems.some((it) => !it.medicine_name.trim())) {
      setFormError('All items must have a medicine name.');
      return;
    }

    setSubmitting(true);
    setFormError('');

    try {
      let finalCustomerId = selectedCustomerId;

      // Handle New Patient Creation
      if (patientMode === 'new') {
        if (!newPatientName.trim() || !newPatientPhone.trim()) {
          setFormError('New patient name and mobile number are required.');
          setSubmitting(false);
          return;
        }

        // Check if customer with phone already exists locally
        const existingCust = customers.find(
          (c) => c.phone.replace(/\D/g, '') === newPatientPhone.replace(/\D/g, '')
        );

        if (existingCust) {
          finalCustomerId = existingCust.id;
        } else {
          const custRes = await customersApi.createCustomer({
            name: newPatientName.trim(),
            phone: newPatientPhone.trim(),
            allergies: newPatientAllergies.trim() || undefined,
          });
          finalCustomerId = custRes.customer.id;
          setCustomers((prev) => [custRes.customer, ...prev]);
        }
      } else {
        if (!finalCustomerId) {
          setFormError('Please select a patient from the list.');
          setSubmitting(false);
          return;
        }
      }

      let finalDoctorId = selectedDoctorId;

      // Handle New Doctor Creation
      if (doctorMode === 'new' && newDoctorName.trim()) {
        const docRes = await customersApi.createDoctor({
          name: newDoctorName.trim(),
          reg_number: newDoctorReg.trim() || undefined,
        });
        finalDoctorId = docRes.doctor.id;
        setDoctors((prev) => [docRes.doctor, ...prev]);
      }

      await prescriptionsApi.createPrescription({
        customer_id: finalCustomerId,
        doctor_id: finalDoctorId || undefined,
        rx_date: rxDate,
        validity_date: validityDate || undefined,
        diagnosis: diagnosis || undefined,
        is_repeatable: isRepeatable,
        total_refills: totalRefills,
        notes: notes || undefined,
        items: rxItems,
      });

      setShowAddModal(false);
      fetchPrescriptions();

      // Reset form
      setPatientMode('existing');
      setSelectedCustomerId('');
      setNewPatientName('');
      setNewPatientPhone('');
      setNewPatientAllergies('');
      setDoctorMode('existing');
      setSelectedDoctorId('');
      setNewDoctorName('');
      setNewDoctorReg('');
      setRxItems([
        { medicine_name: '', dosage: '', frequency: '1-0-1 (After Food)', duration: '5 days', instructions: '' },
      ]);
      setDiagnosis('');
      setNotes('');
      setSafetyWarnings([]);
    } catch (err: unknown) {
      setFormError((err as Error).message || 'Failed to record prescription.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRx = prescriptions.filter((rx) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      rx.rx_number.toLowerCase().includes(q) ||
      (rx.customer_name && rx.customer_name.toLowerCase().includes(q)) ||
      (rx.doctor_name && rx.doctor_name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-600 dark:text-emerald-400" />
            Doctor Prescriptions (Rx)
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Store doctor prescriptions, track repeats & refills, and run automated allergy conflict checks.
          </p>
        </div>

        <button
          onClick={() => {
            setShowAddModal(true);
            setFormError('');
            setSafetyWarnings([]);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Log Prescription
        </button>
      </div>

      {/* Search */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Rx number, patient name, doctor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center py-12 text-slate-500 dark:text-slate-400">Loading prescriptions...</div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Rx Number</th>
                  <th className="py-3 px-4 font-semibold">Patient</th>
                  <th className="py-3 px-4 font-semibold">Prescribing Doctor</th>
                  <th className="py-3 px-4 font-semibold">Date & Validity</th>
                  <th className="py-3 px-4 font-semibold">Refills Used</th>
                  <th className="py-3 px-4 font-semibold text-center">Items</th>
                  <th className="py-3 px-4 font-semibold text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {filteredRx.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No prescriptions logged yet.
                    </td>
                  </tr>
                ) : (
                  filteredRx.map((rx) => (
                    <tr key={rx.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                          {rx.rx_number}
                        </span>
                        {rx.diagnosis && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-xs">
                            {rx.diagnosis}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          {rx.customer_name || 'Walk-in Patient'}
                        </div>
                        {rx.customer_phone && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">{rx.customer_phone}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Stethoscope className="h-3.5 w-3.5 text-blue-500" />
                          {rx.doctor_name || 'Direct Consultation'}
                        </div>
                        {rx.doctor_reg && (
                          <div className="text-xs font-mono text-slate-400">Reg: {rx.doctor_reg}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {rx.rx_date}
                        </div>
                        {rx.validity_date && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">Valid till: {rx.validity_date}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {rx.is_repeatable ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                            {rx.refills_used} / {rx.total_refills} refills
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Single Dispense</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded-md text-xs font-medium">
                          {rx.items?.length || 0} drugs
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setSelectedRx(rx)}
                            className="px-3 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            View Details
                          </button>
                          <a
                            href={buildWhatsAppUrl(
                              rx.customer_phone,
                              formatWhatsAppRxReminderMessage({
                                patientName: rx.customer_name,
                                rxNumber: rx.rx_number,
                                medicines: rx.items,
                                validityDate: rx.validity_date,
                                refillsRemaining: rx.is_repeatable
                                  ? Math.max(0, (rx.total_refills || 0) - (rx.refills_used || 0))
                                  : undefined,
                              })
                            )}
                            target="_blank"
                            rel="noreferrer"
                            title="Send WhatsApp Refill Reminder"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-md text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>WhatsApp</span>
                          </a>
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

      {/* View Rx Details Modal */}
      {selectedRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-xl w-full p-5 sm:p-6 shadow-xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="h-5 w-5 text-emerald-600" />
                  Prescription #{selectedRx.rx_number}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Patient: {selectedRx.customer_name} | Doctor: {selectedRx.doctor_name || 'Self'}
                </p>
              </div>
              <button onClick={() => setSelectedRx(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {selectedRx.diagnosis && (
                <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-lg text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Diagnosis: </span>
                  <span className="text-slate-600 dark:text-slate-400">{selectedRx.diagnosis}</span>
                </div>
              )}

              <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">Prescribed Medicines</h4>
              <div className="space-y-2">
                {selectedRx.items && selectedRx.items.length > 0 ? (
                  selectedRx.items.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-200 dark:border-slate-700 flex items-start justify-between"
                    >
                      <div>
                        <div className="font-semibold text-sm text-slate-900 dark:text-white">{item.medicine_name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {item.dosage && <span className="mr-3">Dose: {item.dosage}</span>}
                          {item.frequency && <span className="mr-3">Freq: {item.frequency}</span>}
                          {item.duration && <span>Duration: {item.duration}</span>}
                        </div>
                        {item.instructions && (
                          <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                            Note: {item.instructions}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-400">No items listed.</div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-4 mt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => setSelectedRx(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Prescription Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl max-w-2xl w-full p-4 sm:p-6 shadow-xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="h-5 w-5 text-emerald-600" />
                Upload / Log Doctor Prescription
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePrescription} className="overflow-y-auto flex-1 mt-4 space-y-4 pr-1">
              <DocumentScanner
                documentType="prescription"
                label="Scan Prescription Photo (Auto-fill Medicines)"
                onExtracted={(ext) => {
                  if (ext.doctor_name) {
                    const matchedDoc = doctors.find((d) =>
                      d.name.toLowerCase().includes(String(ext.doctor_name).toLowerCase())
                    );
                    if (matchedDoc) {
                      setDoctorMode('existing');
                      setSelectedDoctorId(matchedDoc.id);
                    } else {
                      setDoctorMode('new');
                      setNewDoctorName(ext.doctor_name);
                      if (ext.doctor_reg) setNewDoctorReg(ext.doctor_reg);
                    }
                  }
                  if (ext.diagnosis) setDiagnosis(ext.diagnosis);
                  if (ext.rx_date && /^\d{4}-\d{2}-\d{2}$/.test(ext.rx_date)) {
                    setRxDate(ext.rx_date);
                  }
                  if (ext.notes) setNotes(ext.notes);
                  if (Array.isArray(ext.items) && ext.items.length > 0) {
                    setRxItems(
                      ext.items.map((it: any) => ({
                        medicine_name: it.medicine_name || '',
                        dosage: it.dosage || '',
                        frequency: it.frequency || '',
                        duration: it.duration || '',
                        instructions: '',
                      }))
                    );
                  }
                }}
              />

              {formError && (
                <div className="p-3 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-lg text-xs">
                  {formError}
                </div>
              )}

              {/* Safety Warnings Banner */}
              {safetyWarnings.length > 0 && (
                <div className="p-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 rounded-lg space-y-2">
                  <div className="flex items-center gap-2 font-bold text-red-700 dark:text-red-400 text-sm">
                    <ShieldAlert className="h-5 w-5" />
                    CLINICAL ALLERGY ALERT DETECTED
                  </div>
                  {safetyWarnings.map((w, idx) => (
                    <div key={idx} className="text-xs text-red-800 dark:text-red-300">
                      • {w.message}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Patient Field / New Patient Form */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {patientMode === 'existing' ? 'Select Patient *' : 'New Patient Details *'}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setPatientMode(patientMode === 'existing' ? 'new' : 'existing');
                        setFormError('');
                      }}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {patientMode === 'existing' ? (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>New Patient</span>
                        </>
                      ) : (
                        <>
                          <Users className="w-3.5 h-3.5" />
                          <span>Choose Existing</span>
                        </>
                      )}
                    </button>
                  </div>

                  {patientMode === 'existing' ? (
                    <select
                      value={selectedCustomerId}
                      onChange={(e) => {
                        setSelectedCustomerId(e.target.value);
                        setSafetyWarnings([]);
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">-- Choose Patient --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone}) {c.allergies ? `⚠️ Allergies: ${c.allergies}` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-2 bg-emerald-50/60 dark:bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800/40">
                      <input
                        type="text"
                        placeholder="Patient Full Name *"
                        value={newPatientName}
                        onChange={(e) => setNewPatientName(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        type="tel"
                        placeholder="Mobile / Phone Number *"
                        value={newPatientPhone}
                        onChange={(e) => setNewPatientPhone(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        type="text"
                        placeholder="Known Allergies (e.g. Sulfa, Penicillin) [Optional]"
                        value={newPatientAllergies}
                        onChange={(e) => setNewPatientAllergies(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  )}
                </div>

                {/* Prescribing Doctor Field / New Doctor Form */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {doctorMode === 'existing' ? 'Prescribing Doctor' : 'New Doctor Details'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setDoctorMode(doctorMode === 'existing' ? 'new' : 'existing')}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {doctorMode === 'existing' ? (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>New Doctor</span>
                        </>
                      ) : (
                        <>
                          <Stethoscope className="w-3.5 h-3.5" />
                          <span>Choose Existing</span>
                        </>
                      )}
                    </button>
                  </div>

                  {doctorMode === 'existing' ? (
                    <select
                      value={selectedDoctorId}
                      onChange={(e) => setSelectedDoctorId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">-- Choose Doctor (Optional) --</option>
                      {doctors.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} {d.reg_number ? `(${d.reg_number})` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-2 bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                      <input
                        type="text"
                        placeholder="Doctor Name (e.g. Dr. Rajesh Rao)"
                        value={newDoctorName}
                        onChange={(e) => setNewDoctorName(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500"
                      />
                      <input
                        type="text"
                        placeholder="Medical Council Reg # (e.g. KMC-12345)"
                        value={newDoctorReg}
                        onChange={(e) => setNewDoctorReg(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Rx Date</label>
                  <input
                    type="date"
                    required
                    value={rxDate}
                    onChange={(e) => setRxDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Validity Date</label>
                  <input
                    type="date"
                    value={validityDate}
                    onChange={(e) => setValidityDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Diagnosis</label>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="e.g. Acute Bronchitis"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Repeatable & Refills */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-6 p-3 bg-slate-50 dark:bg-slate-900/40 rounded-lg border border-slate-200 dark:border-slate-700">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700 dark:text-slate-300 font-medium">
                  <input
                    type="checkbox"
                    checked={isRepeatable}
                    onChange={(e) => setIsRepeatable(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Repeatable Prescription
                </label>

                {isRepeatable && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">Allowed Refills:</span>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={totalRefills}
                      onChange={(e) => setTotalRefills(parseInt(e.target.value) || 1)}
                      className="w-16 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-sm text-center font-bold"
                    />
                  </div>
                )}
              </div>

              {/* Items Section */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="font-semibold text-xs text-slate-500 uppercase tracking-wider">
                    Prescribed Medicines & Dosage
                  </h4>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={runSafetyCheck}
                      disabled={checkingSafety}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-md text-xs font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {checkingSafety ? 'Checking...' : 'Check Patient Allergies'}
                    </button>
                    <button
                      type="button"
                      onClick={handleAddItem}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-md text-xs font-medium hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Medicine
                    </button>
                  </div>
                </div>

                {rxItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-200 dark:border-slate-700 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">Item #{idx + 1}</span>
                      {rxItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <input
                          type="text"
                          required
                          placeholder="Medicine Name (e.g. Augmentin 625 Duo)"
                          value={item.medicine_name}
                          onChange={(e) => handleItemChange(idx, 'medicine_name', e.target.value)}
                          list="catalog-medicines"
                          className="w-full px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-sm text-slate-900 dark:text-white"
                        />
                        <datalist id="catalog-medicines">
                          {products.map((p) => (
                            <option key={p.id} value={p.name} />
                          ))}
                        </datalist>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          placeholder="Dosage (500mg)"
                          value={item.dosage}
                          onChange={(e) => handleItemChange(idx, 'dosage', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          placeholder="Freq (1-0-1)"
                          value={item.frequency}
                          onChange={(e) => handleItemChange(idx, 'frequency', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          placeholder="Days (5 days)"
                          value={item.duration}
                          onChange={(e) => handleItemChange(idx, 'duration', e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Pharmacist Notes / Instructions
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Verified with Dr. via telephone, repeat allowed in 30 days"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
