import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Lock,
  User as UserIcon,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { cn } from '../lib/utils';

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

  // Pre-warm backend on page load
  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    fetch(`${apiUrl}/health`).catch(() => {});
  }, []);

  // Show cold-start message if request takes > 3.5 seconds
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    if (isSubmitting) {
      timer = setTimeout(() => setShowColdStartNotice(true), 3500);
    } else {
      setShowColdStartNotice(false);
    }
    return () => clearTimeout(timer);
  }, [isSubmitting]);

  const demoRoles = [
    {
      label: 'Store Owner',
      username: 'owner',
      role: 'Full Store Control',
      badgeClass: 'border-sky-200 bg-sky-50 text-sky-700',
    },
    {
      label: 'Branch Manager',
      username: 'manager',
      role: 'Operations & Transfers',
      badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Pharmacist',
      username: 'pharmacist',
      role: 'Prescriptions & Safety',
      badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Billing Cashier',
      username: 'cashier',
      role: 'Counter Billing & Shift',
      badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
    },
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
    executeLogin(demoUsername, pwd, label);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeLogin(username, password);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/50 via-white to-sky-50/50 text-slate-900 flex flex-col justify-between px-4 py-6 sm:px-6 sm:py-10 font-sans relative overflow-x-clip">
      {/* Subtle Background Glows matching HomePage */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-80 w-[40rem] -translate-x-1/2 rounded-full bg-emerald-100/60 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-72 w-80 rounded-full bg-sky-100/60 blur-3xl" />
      </div>

      {/* Top Back-to-Home Bar */}
      <div className="mx-auto w-full max-w-md flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="text-slate-600 hover:text-slate-900 -ml-2"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Button>
        <Badge variant="emerald" className="text-[11px]">
          <Sparkles className="w-3 h-3" />
          Demo Ready
        </Badge>
      </div>

      {/* Main Centered Login Card */}
      <div className="mx-auto w-full max-w-md my-6">
        <div className="text-center mb-6">
          <div className="mx-auto mb-3 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <img
              src="/logo.png"
              alt="Shree Vinayaka Medicals Logo"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950">
            Shree Vinayaka Medicals
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-medium text-slate-500">
            &amp; General Store · Pharmacy Management Platform
          </p>
        </div>

        <Card className="border-slate-200/90 shadow-lg bg-white/95 backdrop-blur-xs">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Staff Sign In</CardTitle>
            <CardDescription>
              Enter your store credentials or choose a 1-click demo role below.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Username or Staff Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <UserIcon className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="block w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50/50 text-slate-900 placeholder:text-slate-400 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition"
                    placeholder="Enter staff username"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50/50 text-slate-900 placeholder:text-slate-400 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition"
                    placeholder="Enter password"
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="w-full"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      Signing in{activeLoggingInRole ? ` as ${activeLoggingInRole}` : ''}...
                    </span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Store</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>

            {/* Cold-start notification when backend is waking up */}
            {showColdStartNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-start gap-2">
                <Loader2 className="w-4 h-4 shrink-0 text-amber-600 animate-spin mt-0.5" />
                <div>
                  <span className="font-semibold">Waking up cloud server:</span> The first request
                  after inactivity takes ~20–30 seconds. Subsequent actions run instantly.
                </div>
              </div>
            )}

            {/* Quick Demo Logins Selection */}
            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>1-Click Demo Login</span>
                </div>
                <span className="text-[11px] text-slate-400 font-medium">Instant Test</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {demoRoles.map((r) => {
                  const isThisLoggingIn = isSubmitting && activeLoggingInRole === r.label;
                  const isSelected = username === r.username;
                  return (
                    <button
                      key={r.username}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleQuickSelect(r.username, r.label)}
                      className={cn(
                        'text-left p-3 rounded-xl border transition-all disabled:opacity-50 cursor-pointer bg-white hover:border-emerald-300 hover:shadow-xs',
                        isSelected
                          ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                          : 'border-slate-200'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 leading-tight">
                          {r.label}
                        </span>
                        {isThisLoggingIn ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />
                        ) : (
                          <span
                            className={cn(
                              'inline-block h-2 w-2 rounded-full border shrink-0',
                              r.badgeClass
                            )}
                          />
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-1">
                        {isThisLoggingIn ? 'Signing in...' : r.role}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <div className="mx-auto w-full max-w-md text-center text-[11px] text-slate-500">
        Complies with Drugs &amp; Cosmetics Rules 1945 · GST Ready · Offline Capable
      </div>
    </div>
  );
};
