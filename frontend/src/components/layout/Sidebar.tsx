import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Truck,
  AlertTriangle,
  BarChart3,
  Settings,
  Shield,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  ArrowLeftRight,
  Stethoscope,
  X,
  ShieldCheck,
  LogOut,
} from 'lucide-react';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

interface NavItem {
  title: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  badgeVariant?: 'default' | 'secondary' | 'outline' | 'emerald';
  isHero?: boolean;
  permission?: string;
}

interface NavSection {
  label?: string;
  items: NavItem[];
}

interface SidebarProps {
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen = false, onCloseMobile }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { user, logout, hasPermission } = useAuth();

  const navSections: NavSection[] = [
    {
      items: [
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
      ],
    },
    {
      label: 'Inventory & Supply',
      items: [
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
          badge: 'Alerts',
          badgeVariant: 'outline',
          permission: 'inventory:read',
        },
        {
          title: 'Purchases & Receiving',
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
          title: 'Suppliers',
          path: '/suppliers',
          icon: Layers,
          permission: 'suppliers:read',
        },
      ],
    },
    {
      label: 'Safety & Compliance',
      items: [
        {
          title: 'Prescriptions',
          path: '/prescriptions',
          icon: Stethoscope,
          badge: 'Rx',
          badgeVariant: 'emerald',
          permission: 'rx:read',
        },
        {
          title: 'Controlled Drugs',
          path: '/controlled-drugs',
          icon: AlertTriangle,
          badge: 'Sched H',
          badgeVariant: 'secondary',
          permission: 'controlled_drugs:read',
        },
      ],
    },
    {
      label: 'Finance & Reports',
      items: [
        {
          title: 'Reports & Analytics',
          path: '/reports',
          icon: BarChart3,
          permission: 'reports:read',
        },
      ],
    },
    {
      label: 'Administration',
      items: [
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
      ],
    },
  ];

  const renderBrandHeader = (collapsed: boolean, isMobile = false) => (
    <div
      className={cn(
        'h-16 flex items-center border-b border-slate-200/80 bg-white shrink-0',
        collapsed ? 'justify-center px-2' : 'justify-between px-4'
      )}
    >
      {!collapsed && (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-lg border border-slate-200 bg-white p-1 shadow-2xs shrink-0 flex items-center justify-center">
            <img
              src="/logo.png"
              alt="AI-Powered Multi-Branch Pharmacy Management System"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="leading-tight min-w-0">
            <span className="font-bold text-sm tracking-tight text-slate-900 block truncate">
              AI-Powered Multi-Branch
            </span>
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold block truncate">
              Pharmacy Management System
            </span>
          </div>
        </div>
      )}

      {isMobile ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={onCloseMobile}
          title="Close Navigation"
          aria-label="Close Navigation"
          className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900"
        >
          <X className="w-4 h-4" />
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsCollapsed(!isCollapsed)}
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="h-8 w-8 p-0 text-slate-500 hover:text-slate-900 shrink-0"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </Button>
      )}
    </div>
  );

  const renderNavSections = (collapsed: boolean, onNavClick?: () => void) => (
    <nav className="flex-1 py-3 px-2.5 overflow-y-auto space-y-4">
      {navSections.map((section, secIdx) => {
        const visibleItems = section.items.filter(
          (item) => !item.permission || hasPermission(item.permission)
        );
        if (visibleItems.length === 0) return null;

        return (
          <div key={secIdx} className="space-y-1">
            {secIdx > 0 && (
              <div className={cn('pt-2 border-t border-slate-100', collapsed && 'mx-1')}>
                {!collapsed && section.label && (
                  <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {section.label}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-0.5">
              {visibleItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => onNavClick?.()}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-all duration-150',
                      collapsed && 'justify-center px-0',
                      item.isHero
                        ? isActive
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200/80 hover:bg-emerald-100/80 font-semibold'
                        : isActive
                        ? 'bg-slate-100 text-slate-950 font-semibold shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                    )
                  }
                  title={collapsed ? item.title : undefined}
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={cn(
                          'w-4 h-4 shrink-0 transition-colors',
                          item.isHero
                            ? isActive
                              ? 'text-white'
                              : 'text-emerald-600'
                            : isActive
                            ? 'text-emerald-600'
                            : 'text-slate-400 group-hover:text-slate-700'
                        )}
                      />
                      {!collapsed && (
                        <>
                          <span className="truncate flex-1">{item.title}</span>
                          {item.badge &&
                            (item.isHero ? (
                              <kbd
                                className={cn(
                                  'text-[10px] font-mono px-1.5 py-0.5 rounded border',
                                  isActive
                                    ? 'bg-emerald-700/80 text-emerald-50 border-emerald-500/50'
                                    : 'bg-white text-emerald-700 border-emerald-200'
                                )}
                              >
                                {item.badge}
                              </kbd>
                            ) : (
                              <Badge
                                variant={item.badgeVariant || 'secondary'}
                                className={cn(
                                  'text-[10px] px-1.5 py-0 font-semibold',
                                  item.badge.includes('Sched') &&
                                    'border-amber-200 bg-amber-50 text-amber-700'
                                )}
                              >
                                {item.badge}
                              </Badge>
                            ))}
                        </>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        );
      })}
    </nav>
  );

  const renderFooter = (collapsed: boolean, onNavClick?: () => void) => (
    <div className="p-3 border-t border-slate-200/80 bg-slate-50/70 shrink-0 space-y-2">
      {!collapsed ? (
        <>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-2.5 py-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user?.full_name || 'Staff Member'}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {user?.role?.display_name || user?.role?.name || 'Staff'}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onNavClick?.();
                logout();
              }}
              className="h-7 px-2 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 shrink-0"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </Button>
          </div>
          <div className="flex items-center gap-2 px-1 text-[10px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">GST &amp; Drug Law Compliant</span>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            title="Sign Out"
            aria-label="Sign Out"
            className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile Off-Canvas Drawer (Phones & Tablets) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white text-slate-900 border-r border-slate-200 flex flex-col h-full shadow-2xl z-50 select-none">
            {renderBrandHeader(false, true)}
            {renderNavSections(false, onCloseMobile)}
            {renderFooter(false, onCloseMobile)}
          </aside>
        </div>
      )}

      {/* Desktop & Laptop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col min-h-screen bg-white text-slate-900 border-r border-slate-200/90 transition-all duration-200 z-40 select-none',
          isCollapsed ? 'w-[68px]' : 'w-64'
        )}
      >
        {renderBrandHeader(isCollapsed)}
        {renderNavSections(isCollapsed)}
        {renderFooter(isCollapsed)}
      </aside>
    </>
  );
};
