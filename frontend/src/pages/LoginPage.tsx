import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock, User as UserIcon, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('owner');
  const [password, setPassword] = useState('Owner@123');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';

  const demoRoles = [
    { label: 'Store Owner', username: 'owner', role: 'Full System Access', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    { label: 'Branch Manager', username: 'manager', role: 'Managerial & Approvals', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    { label: 'Pharmacist', username: 'pharmacist', role: 'Rx & Dispensing', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { label: 'Billing Cashier', username: 'cashier', role: 'Counter POS & Fast Bill', color: 'bg-amber-50 text-amber-700 border-amber-200' },
    { label: 'Inventory Clerk', username: 'inventory', role: 'Stock & Batches', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    { label: 'Accountant', username: 'accountant', role: 'Ledgers & Taxes', color: 'bg-teal-50 text-teal-700 border-teal-200' },
    { label: 'Auditor (Read)', username: 'auditor', role: 'Read-Only Audit', color: 'bg-slate-100 text-slate-700 border-slate-300' },
  ];

  const handleQuickSelect = (demoUsername: string) => {
    setUsername(demoUsername);
    const capitalized = demoUsername.charAt(0).toUpperCase() + demoUsername.slice(1);
    setPassword(`${capitalized}@123`);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login({ username, password });
      navigate(from, { replace: true });
    } catch (err: any) {
      if (err?.error?.message) {
        setError(err.error.message);
      } else {
        setError('Login failed. Please verify credentials or server connection.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="inline-flex p-3 bg-white rounded-2xl shadow-xl mb-4 border border-slate-700">
          <img 
            src="/logo.png" 
            alt="Shree Vinayaka Medicals Logo" 
            className="w-16 h-16 object-contain" 
          />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Shree Vinayaka Medicals
        </h2>
        <p className="mt-1 text-sm font-medium text-sky-400">
          &amp; General Store &bull; Pharmacy Management Platform
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-2xl rounded-2xl sm:px-10 border border-slate-100">
          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start space-x-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Username or Staff Email
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <UserIcon className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600 transition"
                  placeholder="Enter staff username"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative rounded-lg shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 text-sm focus:ring-2 focus:ring-sky-600 focus:border-sky-600 transition"
                  placeholder="Enter password"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg shadow-md text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 transition-colors disabled:opacity-50"
              >
                {isSubmitting ? (
                  <span>Authenticating...</span>
                ) : (
                  <>
                    <span>Sign In to Terminal</span>
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Quick Demo Logins Selection */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
              <ShieldCheck className="w-4 h-4 text-sky-600" />
              <span>Select Demo Role to Test</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {demoRoles.map((r) => (
                <button
                  key={r.username}
                  type="button"
                  onClick={() => handleQuickSelect(r.username)}
                  className={`text-left p-2 rounded-lg border text-xs transition-all hover:scale-[1.02] ${
                    username === r.username
                      ? 'ring-2 ring-sky-600 border-sky-400 font-semibold'
                      : 'hover:bg-slate-50'
                  } ${r.color}`}
                >
                  <div className="font-bold leading-tight">{r.label}</div>
                  <div className="text-[10px] opacity-75 truncate">{r.role}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 text-center text-xs text-slate-400">
          Complies with Drugs &amp; Cosmetics Rules 1945 &bull; GST Ready &bull; Offline Capable
        </div>
      </div>
    </div>
  );
};

