import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Brain,
  ShieldCheck,
  ShoppingCart,
  Layers,
  Truck,
  FileSpreadsheet,
  WifiOff,
  CheckCircle2,
  Sparkles,
  TrendingUp,
  Clock,
  Lock,
  Building2,
  Zap,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/card';
import { cn } from '../lib/utils';

type ShowcaseTab = 'ai' | 'pos' | 'compliance';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('ai');

  const features = [
    {
      icon: Brain,
      title: 'LightGBM Demand & Expiry AI',
      badge: 'ML Powered',
      description:
        'Predicts daily medicine velocity, flags stockouts before they happen, simulates monsoon/winter surges, and estimates unsold expiry loss in ₹.',
    },
    {
      icon: Layers,
      title: 'FEFO Batch & Expiry Engine',
      badge: 'Zero Waste',
      description:
        'Strict First-Expired-First-Out batch allocation at checkout with 30/60/90-day expiry buckets and instant quarantine controls.',
    },
    {
      icon: ShoppingCart,
      title: 'High-Speed GST POS Terminal',
      badge: 'DPCO Ready',
      description:
        'Barcode scanning, MRP price-cap enforcement, CGST/SGST/IGST HSN invoicing, hold/resume bills, and scannable public QR e-invoices.',
    },
    {
      icon: ShieldCheck,
      title: 'Schedule H, H1 & X Compliance',
      badge: 'Statutory',
      description:
        'Automated controlled-drug register, pharmacist Rx verification, patient allergy alerts, and immutable audit trail.',
    },
    {
      icon: Truck,
      title: 'Smart Inter-Branch Rebalancing',
      badge: 'Multi-Store',
      description:
        'Matches near-expiry surplus batches in one branch with active demand in another and creates draft stock transfers in one click.',
    },
    {
      icon: WifiOff,
      title: 'Offline-Capable Architecture',
      badge: 'Resilient',
      description:
        'IndexedDB offline queue keeps counter billing running during internet drops and syncs automatically when connectivity returns.',
    },
  ];

  const roles = [
    {
      role: 'Store Owner',
      scope: 'Full System Access',
      detail: 'AI Co-Pilot, Auto-PO approvals, GST reports, multi-branch settings, and staff RBAC.',
      accent: 'border-sky-200 bg-sky-50/50 text-sky-700',
    },
    {
      role: 'Branch Manager',
      scope: 'Operations & Approvals',
      detail: 'GRN posting, supplier purchase orders, inter-branch stock transfers, and batch audits.',
      accent: 'border-indigo-200 bg-indigo-50/50 text-indigo-700',
    },
    {
      role: 'Pharmacist',
      scope: 'Rx & Dispensing',
      detail: 'Prescription verification, drug allergy safety checks, and Schedule H/H1/X register.',
      accent: 'border-emerald-200 bg-emerald-50/50 text-emerald-700',
    },
    {
      role: 'Billing Cashier',
      scope: 'Counter POS & Fast Bill',
      detail: 'Rapid barcode checkout, cash/UPI/card split payments, returns, and shift register.',
      accent: 'border-amber-200 bg-amber-50/50 text-amber-700',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-slate-900 selection:text-white">
      {/* Subtle Grid Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 opacity-[0.45]"
        style={{
          backgroundImage:
            'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 shadow-2xs">
              <img
                src="/logo.png"
                alt="Shree Vinayaka Medicals Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-900 block leading-none">
                Shree Vinayaka Medicals
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Pharmacy Management Platform
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#showcase" className="hover:text-slate-900 transition-colors">
              Platform Preview
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Capabilities
            </a>
            <a href="#roles" className="hover:text-slate-900 transition-colors">
              Demo Roles
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="outline" size="sm" onClick={() => navigate('/login')}>
              Sign In
            </Button>
            <Button size="sm" onClick={() => navigate('/login')}>
              Launch Demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 sm:pt-20 sm:pb-20">
        <div className="mx-auto max-w-3xl text-center">
          <Badge variant="emerald" className="mb-5 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5" />
            LightGBM AI Co-Pilot · DPCO &amp; FEFO Compliant
          </Badge>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
            Modern Pharmacy Operations,{' '}
            <span className="bg-gradient-to-r from-slate-900 via-emerald-700 to-sky-700 bg-clip-text text-transparent">
              Powered by Predictive AI
            </span>
          </h1>

          <p className="mt-5 text-base text-slate-600 sm:text-lg leading-relaxed">
            An end-to-end retail &amp; multi-branch pharmacy platform combining GST-ready FEFO billing,
            Schedule H/H1/X compliance, and trained LightGBM models for automated stock replenishment
            and expiry loss prevention.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" onClick={() => navigate('/login')}>
              Sign In to Terminal
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Explore Live Architecture
            </Button>
          </div>

          {/* Trust / Compliance Strip */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Drugs &amp; Cosmetics Rules 1945
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              HSN &amp; GST Slab Billing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              1-Click Auto-PO &amp; Branch Transfers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Offline-First POS
            </span>
          </div>
        </div>
      </section>

      {/* Interactive Platform Preview (shadcn Tabs + Card) */}
      <section id="showcase" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Card className="overflow-hidden border-slate-200/90 shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 text-xs font-mono text-slate-500">
                shree-vinayaka-terminal · live-workspace
              </span>
            </div>

            {/* Tabs */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
              {(
                [
                  { id: 'ai', label: 'AI Co-Pilot' },
                  { id: 'pos', label: 'FEFO POS' },
                  { id: 'compliance', label: 'Expiry & Rebalance' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                    activeTab === tab.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <CardContent className="p-6 sm:p-8 bg-white">
            {activeTab === 'ai' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 space-y-3">
                  <Badge variant="secondary">LightGBM Regressor + Classifier</Badge>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    Predictive Demand &amp; Seasonal Surge Co-Pilot
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Continuously computes 7/14/30-day sales velocity from POS invoices, forecasts
                    stockout dates, simulates Monsoon &amp; Winter demand spikes, and creates draft
                    supplier Purchase Orders in one click.
                  </p>
                  <div className="pt-2">
                    <Button size="sm" onClick={() => navigate('/login')}>
                      Try AI Co-Pilot in Demo
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-rose-700">Stockout Alert</span>
                      <Badge className="bg-rose-600 text-white text-[10px]">CRITICAL</Badge>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900 text-sm">Dolo 650mg Tablet</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Stock: 18 units · Velocity: 9.2/day · Runs out in <strong>1.9d</strong>
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white">
                      <Zap className="h-3 w-3 text-amber-400" />
                      1-Click Auto-PO (258 units)
                    </div>
                  </div>

                  <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-sky-700">Monsoon Surge</span>
                      <Badge variant="emerald" className="text-[10px]">+34.2%</Badge>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900 text-sm">Azithral 500mg Strip</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Baseline: 4.1/day → Monsoon: <strong>5.5/day</strong>
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800">
                      <TrendingUp className="h-3 w-3 text-emerald-600" />
                      Pre-Season Order Ready
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'pos' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 space-y-3">
                  <Badge variant="secondary">Counter Billing Engine</Badge>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    FEFO-Enforced POS &amp; GST E-Invoicing
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Automatically picks the earliest-expiring valid batch, blocks expired stock,
                    enforces DPCO MRP ceilings, and generates GST-compliant invoices with a public
                    QR link for patients.
                  </p>
                  <div className="pt-2">
                    <Button size="sm" onClick={() => navigate('/login')}>
                      Open POS Terminal
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: 'Batch Selection', value: 'Auto FEFO', sub: 'Earliest expiry first' },
                    { label: 'Price Control', value: 'DPCO MRP Cap', sub: 'Prevents overcharging' },
                    { label: 'Tax & Receipt', value: 'CGST + SGST', sub: 'QR public e-invoice' },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                        {stat.label}
                      </span>
                      <p className="mt-1.5 text-base font-bold text-slate-900">{stat.value}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{stat.sub}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'compliance' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-5 space-y-3">
                  <Badge variant="secondary">Expiry &amp; Multi-Branch</Badge>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    Expiry Loss Predictor &amp; Inter-Branch Transfers
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Identifies batches likely to remain unsold before expiry, estimates ₹ loss at
                    cost, and pairs surplus branches with high-demand branches for 1-click draft
                    stock transfers.
                  </p>
                  <div className="pt-2">
                    <Button size="sm" onClick={() => navigate('/login')}>
                      View Batches &amp; Transfers
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <Clock className="h-4 w-4 text-amber-600" />
                      Expiry Risk Predictor
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      Projects Unsold Units &amp; ₹ Loss
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      30 / 60 / 90-day buckets with Return-to-Vendor and Discount cues.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <Building2 className="h-4 w-4 text-emerald-600" />
                      AI Stock Rebalancing
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      Main Branch → Branch 2
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Transfers slow-moving stock to branches with active daily velocity.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Capabilities Bento Grid */}
      <section id="features" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Badge variant="outline" className="mb-2">Core Platform</Badge>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Built for Indian Retail Pharmacies
            </h2>
          </div>
          <p className="text-sm text-slate-500 max-w-md">
            Every module is connected — POS sales feed the LightGBM models, which drive Purchase Orders and inter-branch transfers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="hover:border-slate-300 transition-colors">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900">
                      <Icon className="h-4 w-4" />
                    </div>
                    <Badge variant="secondary">{feat.badge}</Badge>
                  </div>
                  <CardTitle>{feat.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feat.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Role-Based Demo Access Section */}
      <section id="roles" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Card className="border-slate-200 bg-slate-950 text-white overflow-hidden">
          <div className="p-6 sm:p-10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
              <div>
                <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30 mb-3">
                  <Lock className="h-3 w-3" />
                  Role-Based Access Control (RBAC)
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  Test Any Role with 1-Click Demo Login
                </h2>
                <p className="mt-2 text-sm text-slate-400 max-w-xl">
                  Switch seamlessly between Owner, Branch Manager, Pharmacist, and Billing Cashier
                  on the login terminal to inspect permission-scoped workflows.
                </p>
              </div>
              <Button
                size="lg"
                className="bg-white text-slate-950 hover:bg-slate-100 shrink-0"
                onClick={() => navigate('/login')}
              >
                Go to Login Terminal
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {roles.map((r) => (
                <div
                  key={r.role}
                  onClick={() => navigate('/login')}
                  className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 hover:border-slate-700 transition-colors cursor-pointer"
                >
                  <span
                    className={cn(
                      'inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                      r.accent
                    )}
                  >
                    {r.scope}
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-white">{r.role}</h3>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">{r.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-8 sm:px-6 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-slate-400" />
            <span>
              <strong className="text-slate-700">Shree Vinayaka Medicals &amp; General Store</strong> · Complies with Drugs &amp; Cosmetics Rules 1945 · GST Ready
            </span>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/login')}
              className="font-medium text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
            >
              Staff Login →
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
