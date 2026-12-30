import React, { useState, useEffect } from 'react';
import { orgApi } from '../services/api';
import { 
  Store, 
  FileText, 
  Save, 
  CheckCircle, 
  AlertCircle,
  Printer
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const [formData, setFormData] = useState({
    name: '',
    legal_name: '',
    gstin: '',
    dl_number_20b: '',
    dl_number_21b: '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    email: '',
  });

  const [settingsData, setSettingsData] = useState({
    invoice_prefix: 'SVM',
    invoice_footer: 'Thank you for trusting AI-Powered Multi-Branch Pharmacy Management System! Get well soon.',
    near_expiry_days_warning: '90',
    critical_expiry_days: '30',
    allow_substitutes: 'true',
    fefo_auto_pick: 'true',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrgAndSettings = async () => {
      try {
        const [orgRes, settingsRes] = await Promise.all([
          orgApi.getOrganization(),
          orgApi.getSettings(),
        ]);

        if (orgRes.organization) {
          setFormData({
            name: orgRes.organization.name || '',
            legal_name: orgRes.organization.legal_name || '',
            gstin: orgRes.organization.gstin || '',
            dl_number_20b: orgRes.organization.dl_number_20b || '',
            dl_number_21b: orgRes.organization.dl_number_21b || '',
            address_line1: orgRes.organization.address_line1 || '',
            address_line2: orgRes.organization.address_line2 || '',
            city: orgRes.organization.city || '',
            state: orgRes.organization.state || 'Karnataka',
            pincode: orgRes.organization.pincode || '',
            phone: orgRes.organization.phone || '',
            email: orgRes.organization.email || '',
          });
        }

        if (settingsRes.settings) {
          setSettingsData(prev => ({
            ...prev,
            ...settingsRes.settings,
          }));
        }
      } catch (err: any) {
        setErrorMsg('Failed to load store settings.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchOrgAndSettings();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    if (name in formData) {
      setFormData(prev => ({ ...prev, [name]: value }));
    } else {
      setSettingsData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await Promise.all([
        orgApi.updateOrganization(formData),
        orgApi.updateSettings(settingsData),
      ]);
      setSuccessMsg('Store settings and invoice parameters updated successfully.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setErrorMsg(err?.error?.message || 'Failed to save store settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-sky-600 border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 w-full min-w-0">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">Store Settings</h1>
          <p className="hidden sm:block text-sm text-slate-500 mt-0.5">
            Configure store legal identity, GSTIN, Drug Licences, and invoice print header/footer.
          </p>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center space-x-2">
          <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Store Branding & Identity */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-bold border-b border-slate-100 pb-3">
            <Store className="w-5 h-5 text-sky-600" />
            <span>Store Name &amp; Tax Registration</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Store Display Name (Printed on Bills)
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Legal Entity Name
              </label>
              <input
                type="text"
                name="legal_name"
                value={formData.legal_name}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                GSTIN (15 Digits)
              </label>
              <input
                type="text"
                name="gstin"
                value={formData.gstin}
                onChange={handleChange}
                maxLength={15}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Customer Support Phone
              </label>
              <input
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Statutory Drug Licences */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-bold border-b border-slate-100 pb-3">
            <FileText className="w-5 h-5 text-emerald-600" />
            <span>Drug Licence Numbers (Statutory D&amp;C Act)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Form 20B Licence (Wholesale/Retail Allopathic)
              </label>
              <input
                type="text"
                name="dl_number_20b"
                value={formData.dl_number_20b}
                onChange={handleChange}
                placeholder="e.g. KA-B1-20B-128456"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Form 21B Licence (Retail Specified)
              </label>
              <input
                type="text"
                name="dl_number_21b"
                value={formData.dl_number_21b}
                onChange={handleChange}
                placeholder="e.g. KA-B1-21B-128457"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Physical Address */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-bold border-b border-slate-100 pb-3">
            <Store className="w-5 h-5 text-indigo-600" />
            <span>Store Address (Printed on Invoices)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Address Line 1
              </label>
              <input
                type="text"
                name="address_line1"
                value={formData.address_line1}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Address Line 2
              </label>
              <input
                type="text"
                name="address_line2"
                value={formData.address_line2}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                City
              </label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                PIN Code
              </label>
              <input
                type="text"
                name="pincode"
                value={formData.pincode}
                onChange={handleChange}
                maxLength={6}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>
        </div>

        {/* Section 4: Invoicing & Batch Expiry Parameters */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-slate-900 font-bold border-b border-slate-100 pb-3">
            <Printer className="w-5 h-5 text-amber-600" />
            <span>POS Invoice &amp; Expiry Parameters</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Invoice Series Prefix
              </label>
              <input
                type="text"
                name="invoice_prefix"
                value={settingsData.invoice_prefix}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono uppercase focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Near-Expiry Alert Threshold (Days)
              </label>
              <input
                type="number"
                name="near_expiry_days_warning"
                value={settingsData.near_expiry_days_warning}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Invoice Receipt Footer Message
              </label>
              <textarea
                name="invoice_footer"
                rows={2}
                value={settingsData.invoice_footer}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="flex items-center space-x-2 px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl shadow-md transition disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving Changes...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
