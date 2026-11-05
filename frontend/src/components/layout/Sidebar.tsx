import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  FileText, 
  Users, 
  Truck, 
  AlertTriangle, 
  BookOpen, 
  BarChart3, 
  Settings, 
  Shield, 
  UserCheck,
  ChevronLeft, 
  ChevronRight,
  Clock,
  Layers,
  Store,
  ArrowLeftRight
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { hasPermission } = useAuth();

  const navItems = [
    {
      title: 'POS Billing',
      path: '/pos',
      icon: ShoppingCart,
      badge: 'F2',
      isHero: true,
      permission: 'pos:read',
    },
    {
      title: 'Dashboard',
      path: '/',
      icon: LayoutDashboard,
    },
    {
      title: 'Inventory & Stock',
      path: '/inventory',
      icon: Package,
      permission: 'inventory:read',
    },
    {
      title: 'Expiry & Batches',
      path: '/batches',
      icon: Clock,
      badge: 'FEFO',
      permission: 'inventory:read',
    },
    {
      title: 'Suppliers',
      path: '/suppliers',
      icon: Layers,
      permission: 'suppliers:read',
    },
    {
      title: 'Purchases & GRN',
      path: '/purchases',
      icon: Truck,
      permission: 'purchases:read',
    },
    {
      title: 'Stock Transfers',
      path: '/transfers',
      icon: ArrowLeftRight,
      permission: 'inventory:read',
    },
    {
      title: 'Prescriptions',
      path: '/prescriptions',
      icon: FileText,
      permission: 'rx:read',
    },
    {
      title: 'Controlled Drugs',
      path: '/controlled-drugs',
      icon: AlertTriangle,
      badge: 'Sched H',
      permission: 'controlled_drugs:read',
    },
    {
      title: 'Customers & Udhaar',
      path: '/customers',
      icon: Users,
      permission: 'customers:read',
    },
    {
      title: 'Ledgers & Accounts',
      path: '/ledger',
      icon: BookOpen,
      permission: 'ledger:read',
    },
    {
      title: 'Reports & Analytics',
      path: '/reports',
      icon: BarChart3,
      permission: 'reports:read',
    },
    {
      title: 'Staff & Roles',
      path: '/staff',
      icon: UserCheck,
      permission: 'users:manage',
    },
    {
      title: 'Store Settings',
      path: '/settings',
      icon: Settings,
      permission: 'settings:manage',
    },
    {
      title: 'Audit Logs',
      path: '/audit-logs',
      icon: Shield,
      permission: 'audit:read',
    },
  ];

  return (
    <aside 
      className={`${
        isCollapsed ? 'w-20' : 'w-64'
      } bg-slate-900 text-slate-100 flex flex-col min-h-screen border-r border-slate-800 transition-all duration-200 z-40 select-none`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/80 bg-slate-950/40">
        {!isCollapsed && (
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Store className="w-4 h-4" />
            </div>
            <div className="leading-tight truncate">
              <span className="font-bold text-sm tracking-tight text-white block truncate">
                Shree Vinayaka
              </span>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block">
                Medicals & General
              </span>
            </div>
          </div>
        )}

        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition mx-auto"
          title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <div className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          if (item.permission && !hasPermission(item.permission)) {
            return null;
          }

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                  item.isHero
                    ? isActive
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/30'
                      : 'bg-emerald-600/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-600/20'
                    : isActive
                    ? 'bg-slate-800 text-emerald-400 font-bold border-l-2 border-emerald-400'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                } ${isCollapsed ? 'justify-center px-0' : ''}`
              }
              title={isCollapsed ? item.title : undefined}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {!isCollapsed && (
                <>
                  <span className="truncate flex-1">{item.title}</span>
                  {item.badge && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                        item.isHero
                          ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                          : item.badge.includes('Sched')
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 text-[11px] text-slate-500 text-center">
        {!isCollapsed ? (
          <div>
            <div className="text-slate-400 font-medium">Compliance Ready</div>
            <div className="text-[10px] text-slate-600">GST • Sched H/H1/X • FEFO</div>
          </div>
        ) : (
          <span className="font-mono text-[9px] text-emerald-500">v1.0</span>
        )}
      </div>
    </aside>
  );
};
