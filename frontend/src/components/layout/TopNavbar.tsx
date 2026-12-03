import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useOffline } from '../../context/OfflineContext';
import { 
  Search, 
  Store, 
  ChevronDown, 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  LogOut,
  Bell,
  Menu
} from 'lucide-react';

interface TopNavbarProps {
  onOpenCommandPalette: () => void;
  onOpenMobileMenu?: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({ onOpenCommandPalette, onOpenMobileMenu }) => {
  const { user, branches, activeBranch, setActiveBranch, logout } = useAuth();
  const { isOnline, triggerManualSync, isSyncing } = useOffline();
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 shadow-xs">
      {/* Left: Mobile Menu Trigger + Active Branch Switcher + Quick Search */}
      <div className="flex items-center space-x-2 sm:space-x-3">
        {/* Mobile Hamburger Button (Phones & Tablets) */}
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
          title="Open Navigation Menu"
          aria-label="Open Navigation Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Branch Selector Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
            className="flex items-center space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-medium transition-colors"
          >
            <Store className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-600 shrink-0" />
            <span className="font-semibold truncate max-w-[100px] sm:max-w-xs">{activeBranch?.name || 'All Branches'}</span>
            <span className="text-[10px] sm:text-xs bg-sky-100 text-sky-800 font-mono px-1 sm:px-1.5 py-0.5 rounded">
              {activeBranch?.code || 'HQ'}
            </span>
            <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 shrink-0" />
          </button>

          {isBranchDropdownOpen && (
            <div className="absolute left-0 top-full mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-xl bg-white shadow-xl ring-1 ring-black/5 divide-y divide-slate-100 z-50 py-1">
              <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Select Active Counter / Branch
              </div>
              <div className="py-1">
                {branches.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      setActiveBranch(b);
                      setIsBranchDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between hover:bg-sky-50 transition-colors ${
                      activeBranch?.id === b.id ? 'bg-sky-50 font-semibold text-sky-900' : 'text-slate-700'
                    }`}
                  >
                    <div>
                      <div>{b.name}</div>
                      <div className="text-xs text-slate-400">{b.city || 'Bengaluru'}</div>
                    </div>
                    <span className="text-xs font-mono px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">
                      {b.code}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Command Search Trigger */}
        <button
          onClick={onOpenCommandPalette}
          className="hidden md:flex items-center space-x-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600 hover:border-slate-300 text-xs transition-colors w-64 justify-between"
        >
          <div className="flex items-center space-x-2 min-w-0">
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate whitespace-nowrap">Search medicines, bills...</span>
          </div>
          <kbd className="font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-500">
            Ctrl+K
          </kbd>
        </button>

        {/* Mobile / Tablet Quick Search Icon */}
        <button
          onClick={onOpenCommandPalette}
          className="md:hidden p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          title="Search medicines, bills, commands"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
        </button>
      </div>

      {/* Right: Sync Status, Alerts, User Profile */}
      <div className="flex items-center space-x-1.5 sm:space-x-3 shrink-0">
        {/* Offline / Online Sync Indicator */}
        <div className="flex items-center space-x-1">
          {isOnline ? (
            <div className="flex items-center space-x-1 sm:space-x-1.5 px-2 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <Wifi className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Online</span>
            </div>
          ) : (
            <div className="flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              <WifiOff className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Offline</span>
            </div>
          )}

          {/* Sync Button */}
          <button
            onClick={triggerManualSync}
            disabled={!isOnline || isSyncing}
            title="Manual cloud sync"
            className="p-1 sm:p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isSyncing ? 'animate-spin text-sky-600' : ''}`} />
          </button>
        </div>

        {/* Notification Bell (Hidden on small mobile) */}
        <button 
          title="Notifications"
          className="hidden sm:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors relative"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-sky-500 rounded-full"></span>
        </button>

        <div className="hidden sm:block h-6 w-px bg-slate-200"></div>

        {/* User Profile Dropdown */}
        <div className="relative flex items-center gap-1">
          <button
            onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
            className="flex items-center space-x-2 text-left rounded-lg p-1 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
              {user?.full_name?.charAt(0) || 'U'}
            </div>
            <div className="hidden lg:block">
              <div className="text-xs font-semibold text-slate-800 leading-tight">
                {user?.full_name || 'Staff Member'}
              </div>
              <div className="text-[10px] uppercase font-bold tracking-wider text-sky-700">
                {user?.role?.display_name || user?.role?.name || 'Cashier'}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
          </button>

          {/* Direct 1-tap Sign Out button on Mobile */}
          <button
            onClick={logout}
            title="Sign Out"
            aria-label="Sign Out"
            className="sm:hidden p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200/80 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>

          {isUserDropdownOpen && (
            <div className="absolute right-0 top-full mt-2 w-[min(14rem,calc(100vw-1.5rem))] rounded-xl bg-white shadow-xl ring-1 ring-black/5 divide-y divide-slate-100 z-50 py-1">
              <div className="px-4 py-3">
                <p className="text-xs text-slate-500">Signed in as</p>
                <p className="text-sm font-semibold text-slate-900 truncate">{user?.email}</p>
                <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  {user?.role?.display_name}
                </span>
              </div>
              <div className="py-1">
                <button
                  onClick={() => {
                    setIsUserDropdownOpen(false);
                    logout();
                  }}
                  className="w-full flex items-center space-x-2 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 transition-colors text-left font-medium"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
