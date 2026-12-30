import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Filter,
  Printer,
  Calendar,
  AlertCircle,
  FileCheck,
  User,
  Stethoscope,
} from 'lucide-react';
import { prescriptionsApi } from '../services/api';
import type { ControlledDrugRegisterEntry } from '../types';

export const ControlledDrugsPage: React.FC = () => {
  const [entries, setEntries] = useState<ControlledDrugRegisterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [scheduleFilter, setScheduleFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  const fetchRegister = async () => {
    try {
      setLoading(true);
      const sched = scheduleFilter === 'all' ? undefined : scheduleFilter;
      const res = await prescriptionsApi.listControlledRegister({
        schedule_type: sched,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });
      setEntries(res.entries);
    } catch (err) {
      console.error('Failed to load controlled drug register', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegister();
  }, [scheduleFilter, fromDate, toDate]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0 print:m-0 print:p-0">
      {/* Header - Hidden in Print */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 sm:h-7 sm:w-7 text-rose-600 dark:text-rose-400" />
            Controlled Drugs Register
          </h1>
          <p className="hidden sm:block text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Mandatory Schedule H, H1 & X dispensing record complying with Drugs & Cosmetics Rules 1945.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium shadow-sm transition-colors cursor-pointer"
        >
          <Printer className="h-4 w-4" />
          Print Statutory Register
        </button>
      </div>

      {/* Print-Only Header */}
      <div className="hidden print:block text-center border-b pb-4 mb-6">
        <h2 className="text-xl font-bold uppercase tracking-wider">AI-Powered Multi-Branch Pharmacy Management System</h2>
        <p className="text-xs text-slate-600">Statutory Register of Controlled Drugs (Schedule H, H1 & X)</p>
        <p className="text-xs text-slate-500">Drugs & Cosmetics Rules 1945 - Form 20B/21B Compliant Register</p>
        <p className="text-xs text-slate-400 mt-1">Printed on: {new Date().toLocaleString()}</p>
      </div>

      {/* Filter Bar - Hidden in Print */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Schedule:</span>
          {['all', 'H', 'H1', 'X'].map((sch) => (
            <button
              key={sch}
              onClick={() => setScheduleFilter(sch)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                scheduleFilter === sch
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {sch === 'all' ? 'All Schedules' : `Schedule ${sch}`}
            </button>
          ))}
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
              className="text-xs text-rose-600 hover:underline cursor-pointer"
            >
              Reset Dates
            </button>
          )}
        </div>
      </div>

      {/* Inspection Notice */}
      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl p-4 flex items-start gap-3 print:hidden">
        <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
          <strong>Drug Inspector Compliance Notice:</strong> Under the Drugs and Cosmetics Act, all sales of Schedule H1
          and X substances require recording patient name, address, prescribing doctor's registration number, and batch
          details. This register must be preserved for a minimum of <strong>3 years</strong> for statutory government inspection.
        </div>
      </div>

      {/* Statutory Register Table */}
      {loading ? (
        <div className="text-center py-12 text-slate-500">Loading statutory register records...</div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-xs border border-slate-200 dark:border-slate-700 overflow-hidden print:border-none print:shadow-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs print:text-[10px]">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider print:bg-slate-200 print:text-black">
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Schedule</th>
                  <th className="py-2.5 px-3">Patient Name & Contact</th>
                  <th className="py-2.5 px-3">Prescribing Doctor</th>
                  <th className="py-2.5 px-3">Medicine Dispensed</th>
                  <th className="py-2.5 px-3">Batch No</th>
                  <th className="py-2.5 px-3 text-right">Quantity</th>
                  <th className="py-2.5 px-3 text-center">Audit Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      No controlled drug dispensing records found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  entries.map((ent) => (
                    <tr key={ent.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-mono">
                        {new Date(ent.dispensed_at).toLocaleDateString()}{' '}
                        {new Date(ent.dispensed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            ent.schedule_type === 'X'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300'
                              : ent.schedule_type === 'H1'
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                          }`}
                        >
                          Sched. {ent.schedule_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                          <User className="h-3 w-3 text-slate-400" />
                          {ent.patient_name}
                        </div>
                        {ent.patient_phone && (
                          <div className="text-slate-500 text-[10px]">{ent.patient_phone}</div>
                        )}
                        {ent.patient_address && (
                          <div className="text-slate-400 text-[10px] truncate max-w-xs">{ent.patient_address}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <Stethoscope className="h-3 w-3 text-blue-500" />
                          {ent.doctor_name}
                        </div>
                        {ent.doctor_reg_number && (
                          <div className="font-mono text-[10px] text-slate-500">Reg: {ent.doctor_reg_number}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        {ent.medicine_name}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 dark:text-slate-300">
                        {ent.batch_number || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {ent.quantity} units
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                          <FileCheck className="h-3.5 w-3.5" />
                          Logged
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
    </div>
  );
};

