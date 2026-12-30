import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OfflineProvider } from './context/OfflineContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { POSPage } from './pages/POSPage';
import { SettingsPage } from './pages/SettingsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { StaffPage } from './pages/StaffPage';
import { InventoryPage } from './pages/InventoryPage';
import { BatchPage } from './pages/BatchPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { PrescriptionsPage } from './pages/PrescriptionsPage';
import { ControlledDrugsPage } from './pages/ControlledDrugsPage';
import { ReportsPage } from './pages/ReportsPage';
import { TransfersPage } from './pages/TransfersPage';
import { PublicInvoicePage } from './pages/PublicInvoicePage';

function RootGate() {
  const { isAuthenticated, isLoading } = useAuth();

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

  return isAuthenticated ? <AppLayout /> : <HomePage />;
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineProvider>
          <Routes>
            {/* Public Home & Login Routes */}
            <Route path="/home" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Public E-Invoice Route (Scannable QR Download) */}
            <Route path="/invoice/:id" element={<PublicInvoicePage />} />

            {/* Root Route: Redirect directly to /login when logged out, Dashboard when logged in */}
            <Route path="/" element={<RootGate />}>
              <Route index element={<DashboardPage />} />
            </Route>

            {/* Protected Application Routes */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              {/* POS Terminal */}
              <Route
                path="pos"
                element={
                  <ProtectedRoute requiredPermission="pos:read">
                    <POSPage />
                  </ProtectedRoute>
                }
              />

              {/* Inventory & Products */}
              <Route
                path="inventory"
                element={
                  <ProtectedRoute requiredPermission="inventory:read">
                    <InventoryPage />
                  </ProtectedRoute>
                }
              />

              {/* Expiry & Batches (FEFO) */}
              <Route
                path="batches"
                element={
                  <ProtectedRoute requiredPermission="inventory:read">
                    <BatchPage />
                  </ProtectedRoute>
                }
              />

              {/* Suppliers & Distributors */}
              <Route
                path="suppliers"
                element={
                  <ProtectedRoute requiredPermission="suppliers:read">
                    <SuppliersPage />
                  </ProtectedRoute>
                }
              />

              {/* Purchases & Goods Receipt Notes */}
              <Route
                path="purchases"
                element={
                  <ProtectedRoute requiredPermission="purchases:read">
                    <PurchasesPage />
                  </ProtectedRoute>
                }
              />

              {/* Inter-Branch Stock Transfers */}
              <Route
                path="transfers"
                element={
                  <ProtectedRoute requiredPermission="inventory:read">
                    <TransfersPage />
                  </ProtectedRoute>
                }
              />

              {/* Prescriptions & Doctor Registry */}
              <Route
                path="prescriptions"
                element={
                  <ProtectedRoute requiredPermission="rx:read">
                    <PrescriptionsPage />
                  </ProtectedRoute>
                }
              />

              {/* Controlled Drugs Register (Schedule H, H1 & X) */}
              <Route
                path="controlled-drugs"
                element={
                  <ProtectedRoute requiredPermission="controlled_drugs:read">
                    <ControlledDrugsPage />
                  </ProtectedRoute>
                }
              />

              {/* Reports & GST Statutory Analytics */}
              <Route
                path="reports"
                element={
                  <ProtectedRoute requiredPermission="reports:read">
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />

              {/* Staff & Roles */}
              <Route
                path="staff"
                element={
                  <ProtectedRoute requiredPermission="users:manage">
                    <StaffPage />
                  </ProtectedRoute>
                }
              />

              {/* Store Settings */}
              <Route
                path="settings"
                element={
                  <ProtectedRoute requiredPermission="settings:manage">
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Security Audit Logs */}
              <Route
                path="audit-logs"
                element={
                  <ProtectedRoute requiredPermission="audit:read">
                    <AuditLogPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </OfflineProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
