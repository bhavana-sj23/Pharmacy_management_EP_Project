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
  Menu,
  X,
  Camera,
  Mic,
  MessageCircle,
} from 'lucide-react';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/card';
import { HomePharmacy3D } from '../components/home/HomePharmacy3D';
import { PharmacyChatbot } from '../components/layout/PharmacyChatbot';
import { cn } from '../lib/utils';

type ShowcaseTab = 'ai' | 'pos' | 'compliance';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ShowcaseTab>('ai');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const features = [
    {
      icon: Brain,
      title: 'Smart Demand & Expiry AI',
      badge: 'AI Powered',
      description:
        'Predicts daily medicine sales, warns you before popular items run out, forecasts monsoon and winter demand, and estimates potential expiry loss in ₹.',
    },
    {
      icon: Layers,
      title: 'Earliest-Expiry-First Billing',
      badge: 'Zero Waste',
      description:
        'Automatically sells older batches first at the counter, tracks 30, 60, and 90-day expiry windows, and helps quarantine expired stock.',
    },
    {
      icon: ShoppingCart,
      title: 'Fast GST Counter Billing',
      badge: 'Retail Ready',
      description:
        'Quick barcode scanning, automatic MRP price protection, GST-ready tax invoices, hold/resume bills, and scannable QR digital receipts.',
    },
    {
      icon: ShieldCheck,
      title: 'Prescription & Safety Checks',
      badge: 'Compliant',
      description:
        'Digital Schedule H, H1 & X medicine register, pharmacist prescription verification, patient allergy alerts, and complete activity history.',
    },
    {
      icon: Truck,
      title: 'Multi-Branch Stock Balancing',
      badge: 'Multi-Store',
      description:
        'Spots slow-moving near-expiry stock in one branch and suggests moving it to another branch where customers are actively buying it.',
    },
    {
      icon: WifiOff,
      title: 'Works Even Without Internet',
      badge: 'Reliable',
      description:
        'Keep billing customers smoothly even if your internet drops. Bills are saved safely and synced automatically once you are back online.',
    },
    {
      icon: Camera,
      title: 'AI Photo Scanner (Rx & Bills)',
      badge: 'Time Saver',
      description:
        'Snap or upload a photo of any doctor prescription or supplier invoice to auto-fill medicine names, dosages, batch numbers, and quantities.',
    },
    {
      icon: Mic,
      title: 'Voice Billing & Store Co-Pilot',
      badge: 'Hands-Free',
      description:
        'Add items to the counter cart by voice (e.g. "Add 2 Dolo 650") and ask the Store Co-Pilot about tablets, expiry, sales, or transfers with voice read-aloud.',
    },
    {
      icon: MessageCircle,
      title: 'WhatsApp Bills & Salt Substitutes',
      badge: 'Customer Care',
      description:
        'Send itemized GST receipts and prescription refill reminders on WhatsApp in one click, and instantly suggest in-stock same-salt substitutes during billing.',
    },
  ];

  const roles = [
    {
      role: 'Store Owner',
      scope: 'Full Store Control',
      detail: 'AI insights, smart reorder approvals, GST reports, multi-branch settings, and staff access.',
      accent: 'border-sky-200 bg-sky-50 text-sky-700',
    },
    {
      role: 'Branch Manager',
      scope: 'Store Operations',
      detail: 'Stock receiving, supplier purchase orders, branch-to-branch transfers, and batch audits.',
      accent: 'border-indigo-200 bg-indigo-50 text-indigo-700',
    },
    {
      role: 'Pharmacist',
      scope: 'Prescriptions & Safety',
      detail: 'Prescription verification, patient allergy safety checks, and controlled medicine records.',
      accent: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    },
    {
      role: 'Billing Cashier',
      scope: 'Counter Billing',
      detail: 'Fast barcode checkout, cash, UPI & card payments, returns, and daily cash register closing.',
      accent: 'border-amber-200 bg-amber-50 text-amber-700',
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/40 via-white to-sky-50/40 text-slate-900 selection:bg-emerald-600 selection:text-white">
      {/* Subtle Soft Background Glows */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-emerald-100/50 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-96 rounded-full bg-sky-100/50 blur-3xl" />
      </div>

      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1 shadow-2xs">
              <img
                src="/logo.png"
                alt="Shree Vinayaka Medicals Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-900 block leading-tight truncate">
                Shree Vinayaka Medicals
              </span>
              <span className="hidden sm:block text-[11px] text-slate-500 font-medium truncate">
                Pharmacy Management Platform
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 shrink-0">
            <a href="#showcase" className="hover:text-slate-900 transition-colors">
              Platform Preview
            </a>
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Features
            </a>
            <a href="#roles" className="hover:text-slate-900 transition-colors">
              Staff Roles
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => navigate('/login')}
            >
              Sign In
            </Button>
            <Button size="sm" onClick={() => navigate('/login')}>
              <span className="hidden sm:inline">Launch Demo</span>
              <span className="sm:hidden">Demo</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Toggle navigation menu"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dropdown Menu */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-3 space-y-2">
            <a
              href="#showcase"
              onClick={() => setMobileNavOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Platform Preview
            </a>
            <a
              href="#features"
              onClick={() => setMobileNavOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Features
            </a>
            <a
              href="#roles"
              onClick={() => setMobileNavOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
            >
              Staff Roles
            </a>
            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => {
                  setMobileNavOpen(false);
                  navigate('/login');
                }}
              >
                Staff Sign In
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section with Interactive 3D Pharmacy Animation */}
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:pt-16 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 text-center lg:text-left">
            <Badge variant="emerald" className="mb-4 sm:mb-5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Assisted Pharmacy Platform · GST &amp; Expiry Ready
            </Badge>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl md:text-5xl lg:text-[3.15rem] lg:leading-[1.1]">
              Modern Pharmacy Operations,{' '}
              <span className="bg-gradient-to-r from-emerald-700 via-teal-600 to-sky-700 bg-clip-text text-transparent">
                Powered by Smart AI
              </span>
            </h1>

            <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              A complete retail &amp; multi-branch pharmacy system combining fast GST counter billing,
              prescription safety checks, and intelligent AI tools for automated stock reordering
              and expiry loss prevention.
            </p>

            <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
              <Button size="lg" className="w-full sm:w-auto" onClick={() => navigate('/login')}>
                Sign In to Store
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="w-full sm:w-auto"
                onClick={() => {
                  document.getElementById('showcase')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                See How It Works
              </Button>
            </div>

            {/* Trust / Compliance Strip */}
            <div className="mt-8 sm:mt-10 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Drugs &amp; Cosmetics Rules 1945
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                GST Tax &amp; QR Receipts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                1-Click Smart Reorder &amp; Transfers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Works Offline
              </span>
            </div>
          </div>

          {/* Interactive 3D Pharmacy Molecular Helix & Medical Cross */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-3 sm:p-4 shadow-xl overflow-hidden">
              <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-sky-500/20 blur-3xl" />

              <div className="relative z-10 flex items-center justify-end px-1 pb-1">
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  Move cursor or touch to tilt
                </span>
              </div>

              <HomePharmacy3D />

              <div className="relative z-10 mt-1 grid grid-cols-2 gap-2 text-left">
                <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur-xs">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                    Smart Expiry Guard
                  </p>
                  <p className="text-xs font-semibold text-white mt-0.5">
                    30 / 60 / 90-Day Alerts
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur-xs">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-sky-300">
                    Demand &amp; Reorder
                  </p>
                  <p className="text-xs font-semibold text-white mt-0.5">
                    Monsoon &amp; Winter Ready
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Platform Preview (shadcn Tabs + Card) */}
      <section id="showcase" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Card className="overflow-hidden border-slate-200/90 shadow-sm">
          <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="ml-2 text-xs font-medium text-slate-600">
                Shree Vinayaka Medicals · Interactive Preview
              </span>
            </div>

            {/* Tabs */}
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-white p-1">
              {(
                [
                  { id: 'ai', label: 'AI Assistant' },
                  { id: 'pos', label: 'Counter Billing' },
                  { id: 'compliance', label: 'Expiry & Transfers' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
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
                  <Badge variant="secondary">Smart Forecasting</Badge>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    Demand Alerts &amp; Seasonal Stock Planner
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Watches your daily store sales, alerts you before fast-moving medicines run out,
                    estimates Monsoon &amp; Winter demand spikes, and prepares supplier purchase
                    orders in one click.
                  </p>
                  <div className="pt-2">
                    <Button size="sm" onClick={() => navigate('/login')}>
                      Try AI Assistant in Demo
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-rose-700">Low Stock Alert</span>
                      <Badge className="bg-rose-600 text-white text-[10px]">URGENT</Badge>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900 text-sm">Dolo 650mg Tablet</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Stock: 18 units · Selling: 9/day · Runs out in <strong>2 days</strong>
                    </p>
                    <div className="mt-3 inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white">
                      <Zap className="h-3 w-3 text-amber-400" />
                      1-Click Reorder (258 units)
                    </div>
                  </div>

                  <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-sky-700">Monsoon Forecast</span>
                      <Badge variant="emerald" className="text-[10px]">+34% Demand</Badge>
                    </div>
                    <p className="mt-2 font-semibold text-slate-900 text-sm">Azithral 500mg Strip</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Current: 4/day → Monsoon: <strong>5.5/day</strong>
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
                  <Badge variant="secondary">Counter Billing</Badge>
                  <h3 className="text-xl font-bold tracking-tight text-slate-900">
                    Fast Counter Billing &amp; GST Receipts
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Automatically picks the earliest-expiring valid batch, blocks expired medicines,
                    protects MRP pricing, and generates GST invoices with a scannable QR receipt
                    for customers.
                  </p>
                  <div className="pt-2">
                    <Button size="sm" onClick={() => navigate('/login')}>
                      Open Billing Counter
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: 'Batch Priority', value: 'Oldest First', sub: 'Reduces medicine waste' },
                    { label: 'Price Protection', value: 'MRP Guard', sub: 'Prevents overbilling' },
                    { label: 'Digital Receipt', value: 'GST + QR Bill', sub: 'Instant customer copy' },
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
                    Expiry Loss Alerts &amp; Branch Transfers
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Finds batches that may go unsold before expiry, estimates potential ₹ loss,
                    and matches surplus stock with another branch that needs it right away.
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
                      Spot Unsold Stock Early
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      30 / 60 / 90-day alerts with vendor return and clearance reminders.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <Building2 className="h-4 w-4 text-emerald-600" />
                      Smart Stock Rebalancing
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      Main Branch → Branch 2
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Moves slow-moving stock to branches where demand is high.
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
            <Badge variant="outline" className="mb-2">Everything Included</Badge>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Built for Indian Retail Pharmacies
            </h2>
          </div>
          <p className="text-sm text-slate-600 max-w-md">
            Every part of your store works together — daily sales guide smart reorders, expiry alerts, and branch transfers.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <Card key={feat.title} className="hover:border-emerald-300/80 transition-colors">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50/70 text-emerald-700">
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

      {/* Role-Based Demo Access Section (Light, Clean Theme) */}
      <section id="roles" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-white to-sky-50/80 overflow-hidden shadow-sm">
          <div className="p-6 sm:p-10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
              <div>
                <Badge variant="emerald" className="mb-3">
                  <Lock className="h-3 w-3" />
                  Staff Roles &amp; Permissions
                </Badge>
                <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                  Test Any Role with 1-Click Demo Login
                </h2>
                <p className="mt-2 text-sm text-slate-600 max-w-xl">
                  Switch easily between Owner, Branch Manager, Pharmacist, and Billing Cashier
                  on the login screen to explore how each team member uses the platform.
                </p>
              </div>
              <Button
                size="lg"
                className="shrink-0"
                onClick={() => navigate('/login')}
              >
                Go to Login Screen
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {roles.map((r) => (
                <div
                  key={r.role}
                  onClick={() => navigate('/login')}
                  className="rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-300 hover:shadow-xs transition-all cursor-pointer"
                >
                  <span
                    className={cn(
                      'inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                      r.accent
                    )}
                  >
                    {r.scope}
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">{r.role}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{r.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/90">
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

      <PharmacyChatbot publicMode />
    </div>
  );
};
