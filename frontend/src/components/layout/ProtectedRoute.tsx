import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactElement;
  requiredPermission?: string;
  requiredRole?: string;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requiredPermission,
  requiredRole,
}) => {
  const { isAuthenticated, isLoading, hasPermission, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-sky-600 border-t-transparent mx-auto"></div>
          <p className="mt-4 text-sm font-medium text-slate-600">Loading AI-Powered Multi-Branch Pharmacy Management System...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <div className="p-4 bg-amber-50 rounded-full border border-amber-200 mb-4">
          <ShieldAlert className="w-12 h-12 text-amber-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Access Restricted</h2>
        <p className="mt-2 text-slate-600 max-w-md">
          Your role does not have authorization for this module. Required permission code:
          <span className="font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded ml-1 text-sm border border-slate-200">
            {requiredPermission}
          </span>
        </p>
        <p className="mt-4 text-xs text-slate-500">Contact your store administrator or owner to request access.</p>
      </div>
    );
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-8 text-center">
        <div className="p-4 bg-amber-50 rounded-full border border-amber-200 mb-4">
          <ShieldAlert className="w-12 h-12 text-amber-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Role Restriction</h2>
        <p className="mt-2 text-slate-600 max-w-md">
          This operation is restricted to the <strong className="capitalize">{requiredRole}</strong> role.
        </p>
      </div>
    );
  }

  return children;
};

