import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock, User as UserIcon, AlertCircle, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('owner');
  const [password, setPassword] = useState('Owner@123');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeLoggingInRole, setActiveLoggingInRole] = useState<string | null>(null);
  const [showColdStartNotice, setShowColdStartNotice] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';

  // Automatically pre-warm backend on page load so cold start happens in background
  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    fetch(`${apiUrl}/health`).catch(() => {});
  }, []);

  // Show cold-start message if request takes > 3.5 seconds
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isSubmitting) {
      timer = setTimeout(() => {
        setShowColdStartNotice(true);
      }, 3500);
    } else {
      setShowColdStartNotice(false);
    }
    return () => clearTimeout(timer);
  }, [isSubmitting]);

  const demoRoles = [
    { label: 'Store Owner', username: 'owner', role: 'Full System Access', color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100/70' },
    { label: 'Branch Manager', username: 'manager', role: 'Operations & Approvals', color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100/70' },
    { label: 'Pharmacist', username: 'pharmacist', role: 'Rx & Dispensing', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100/70' },
    { label: 'Billing Cashier', username: 'cashier', role: 'Counter POS & Fast Bill', color: 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100/70' },
  ];

  const executeLogin = async (userToAuth: string, passToAuth: string, roleLabel?: string) => {
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    if (roleLabel) setActiveLoggingInRole(roleLabel);

    try {
      await login({ username: userToAuth, password: passToAuth });
      navigate(from, { replace: true });
    } catch (err: any) {
      if (err?.error?.message) {
        setError(err.error.message);
      } else {
        setError('Login failed. Please verify credentials or server connection.');
      }
    } finally {
      setIsSubmitting(false);
      setActiveLoggingInRole(null);
    }
  };

  const handleQuickSelect = (demoUsername: string, label: string) => {
    setUsername(demoUsername);
    const capitalized = demoUsername.charAt(0).toUpperCase() + demoUsername.slice(1);
    const pwd = `${capitalized}@123`;
    setPassword(pwd);
    // Instant 1-click login on role selection
    executeLogin(demoUsername, pwd, label);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(username, password);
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
                className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg shadow-md text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 transition-colors disabled:opacity-60"
              >
                {isSubmitting ? (
                  <span className="flex items-center">
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Authenticating{activeLoggingInRole ? ` as ${activeLoggingInRole}` : ''}...
                  </span>
                ) : (
                  <>
                    <span>Sign In to Terminal</span>
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Cold-start notification when backend is waking up */}
          {showColdStartNotice && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-start space-x-2 animate-pulse">
              <Loader2 className="w-4 h-4 shrink-0 text-amber-600 animate-spin mt-0.5" />
              <div>
                <span className="font-bold">Waking up cloud server:</span> Render free instances hibernate after 15m of inactivity. The first request takes 20-30 seconds to wake up. Once awake, everything runs at sub-second speed!
              </div>
            </div>
          )}

          {/* Quick Demo Logins Selection */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                <span>1-Click Demo Login</span>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">Instant Test</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {demoRoles.map((r) => {
                const isThisLoggingIn = isSubmitting && activeLoggingInRole === r.label;
                return (
                  <button
                    key={r.username}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleQuickSelect(r.username, r.label)}
                    className={`text-left p-2.5 rounded-xl border text-xs transition-all shadow-sm hover:scale-[1.02] disabled:opacity-50 cursor-pointer ${
                      username === r.username
                        ? 'ring-2 ring-sky-600 border-sky-400 font-semibold bg-white'
                        : ''
                    } ${r.color}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold leading-tight">{r.label}</span>
                      {isThisLoggingIn && <Loader2 className="w-3 h-3 animate-spin text-sky-600" />}
                    </div>
                    <div className="text-[11px] opacity-75 truncate mt-0.5">
                      {isThisLoggingIn ? 'Logging in...' : r.role}
                    </div>
                  </button>
                );
              })}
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

