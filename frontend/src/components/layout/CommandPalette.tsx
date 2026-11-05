import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  Search, 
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
  LogOut, 
  Store,
  X
} from 'lucide-react';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { branches, setActiveBranch, logout, hasPermission } = useAuth();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const actions = [
    {
      title: 'POS Billing Terminal',
      description: 'Start counter billing, scan barcode, quick bill',
      path: '/pos',
      icon: ShoppingCart,
      badge: 'F2',
      permission: 'pos:read',
    },
    {
      title: 'Inventory & Batches',
      description: 'Manage medicine & general stock, expiry buckets',
      path: '/inventory',
      icon: Package,
      permission: 'inventory:read',
    },
    {
      title: 'Prescriptions & Doctor Registry',
      description: 'Upload Rx, patient link, repeats',
      path: '/prescriptions',
      icon: FileText,
      permission: 'rx:read',
    },
    {
      title: 'Controlled Drugs (Schedule H/H1/X)',
      description: 'Compliance register, statutory audit',
      path: '/controlled-drugs',
      icon: AlertTriangle,
      badge: 'Statutory',
      permission: 'controlled_drugs:read',
    },
    {
      title: 'Customers & Udhaar Ledgers',
      description: 'Patient histories, credit balance, reminders',
      path: '/customers',
      icon: Users,
      permission: 'customers:read',
    },
    {
      title: 'Purchases & Inward GRN',
      description: 'Vendor bills, supplier credit notes, orders',
      path: '/purchases',
      icon: Truck,
      permission: 'purchases:read',
    },
    {
      title: 'Ledgers & Cash Register',
      description: 'Daybook reconciliation, payment receipts',
      path: '/ledger',
      icon: BookOpen,
      permission: 'ledger:read',
    },
    {
      title: 'Reports & GST Analytics',
      description: 'GSTR-1, GSTR-3B, margin, daily revenue',
      path: '/reports',
      icon: BarChart3,
      permission: 'reports:read',
    },
    {
      title: 'Store Settings & Invoice Details',
      description: 'Store name, GSTIN, Drug Licence 20B/21B, printers',
      path: '/settings',
      icon: Settings,
      permission: 'settings:manage',
    },
    {
      title: 'Audit Logs & Security Trail',
      description: 'Immutable record of staff activities & modifications',
      path: '/audit-logs',
      icon: Shield,
      permission: 'audit:read',
    },
  ];

  const filteredActions = actions.filter(a => {
    if (a.permission && !hasPermission(a.permission)) return false;
    if (!query) return true;
    return a.title.toLowerCase().includes(query.toLowerCase()) ||
           a.description.toLowerCase().includes(query.toLowerCase());
  });

  const handleSelect = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6 md:p-20 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div 
        className="mx-auto max-w-2xl transform divide-y divide-slate-100 overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-black/5 transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative flex items-center px-4 py-3">
          <Search className="h-5 w-5 text-slate-400 mr-3" />
          <input
            type="text"
            className="h-10 w-full bg-transparent border-0 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0 sm:text-sm font-medium"
            placeholder="Type a screen, shortcut, or search action... (Press Esc to close)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <button 
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Items List */}
        <div className="max-h-96 scroll-py-2 overflow-y-auto p-2">
          <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Quick Navigation
          </div>
          {filteredActions.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No matching actions or screens found for "{query}".
            </div>
          ) : (
            filteredActions.map((item, idx) => (
              <button
                key={idx}
                onClick={() => handleSelect(item.path)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm hover:bg-sky-50 transition-colors group"
              >
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-slate-100 group-hover:bg-sky-100 rounded-md text-slate-600 group-hover:text-sky-700 transition-colors">
                    <item.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-medium text-slate-800 group-hover:text-sky-900">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.description}
                    </div>
                  </div>
                </div>
                {item.badge && (
                  <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                    {item.badge}
                  </span>
                )}
              </button>
            ))
          )}

          {/* Switch Branch Section */}
          {branches.length > 1 && (
            <>
              <div className="mt-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Switch Branch Counter
              </div>
              {branches.map(b => (
                <button
                  key={b.id}
                  onClick={() => {
                    setActiveBranch(b);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-sm hover:bg-slate-50 text-slate-700"
                >
                  <div className="flex items-center space-x-3">
                    <Store className="w-4 h-4 text-slate-400" />
                    <span className="font-medium">{b.name}</span>
                    <span className="text-xs font-mono px-1.5 py-0.5 bg-slate-100 rounded text-slate-500">
                      {b.code}
                    </span>
                  </div>
                </button>
              ))}
            </>
          )}

          {/* Logout Action */}
          <div className="mt-2 pt-2 border-t border-slate-100">
            <button
              onClick={() => {
                logout();
                onClose();
              }}
              className="w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-left text-sm text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="w-4 h-4" />
              <span className="font-medium">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Footer shortcuts helper */}
        <div className="flex items-center justify-between px-4 py-2 bg-slate-50 text-xs text-slate-500">
          <span>Tip: Press <kbd className="px-1.5 py-0.5 font-mono bg-white border border-slate-200 rounded">Ctrl+K</kbd> anywhere to open</span>
          <span>Shree Vinayaka Medicals</span>
        </div>
      </div>
    </div>
  );
};

