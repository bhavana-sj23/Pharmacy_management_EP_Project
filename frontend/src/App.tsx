import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { OfflineProvider } from './context/OfflineContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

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
import { CustomersPage } from './pages/CustomersPage';
import { LedgerPage } from './pages/LedgerPage';
import { ReportsPage } from './pages/ReportsPage';
import { TransfersPage } from './pages/TransfersPage';
import { PublicInvoicePage } from './pages/PublicInvoicePage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <OfflineProvider>
          <Routes>
            {/* Public Login Route */}
            <Route path="/login" element={<LoginPage />} />

            {/* Public E-Invoice Route (Scannable QR Download) */}
            <Route path="/invoice/:id" element={<PublicInvoicePage />} />

            {/* Protected Application Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              {/* Dashboard */}
              <Route index element={<DashboardPage />} />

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

              {/* Customers & Patients */}
              <Route
                path="customers"
                element={
                  <ProtectedRoute requiredPermission="customers:read">
                    <CustomersPage />
                  </ProtectedRoute>
                }
              />

              {/* Financial Ledgers & Cash Daybook */}
              <Route
                path="ledger"
                element={
                  <ProtectedRoute requiredPermission="ledger:read">
                    <LedgerPage />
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
