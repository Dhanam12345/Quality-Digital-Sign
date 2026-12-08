import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "../components/Layout";
import { AppProvider, useApp } from "../context/AppContext";
import { FinancialGate, AccessRestricted } from "./FinancialGate";
import Dashboard from "../features/dashboard/Dashboard";
import JobsPage from "../features/jobs/JobsPage";
import JobFormPage from "../features/jobs/JobFormPage";
import JobDetailPage from "../features/jobs/JobDetailPage";
import TrackJobPage from "../features/jobs/TrackJobPage";
import CustomersPage from "../features/customers/CustomersPage";
import CustomerDetailPage from "../features/customers/CustomerDetailPage";
import InventoryPage from "../features/inventory/InventoryPage";
import BillingPage from "../features/billing/BillingPage";
import PeriodicBillingPage from "../features/periodic/PeriodicBillingPage";
import TallyPage from "../features/tally/TallyPage";
import PrintersPage from "../features/printers/PrintersPage";
import ReportsPage from "../features/reports/ReportsPage";
import UsersPage from "../features/users/UsersPage";
import AuditPage from "../features/audit/AuditPage";
import SettingsPage from "../features/settings/SettingsPage";
import { ToastHost } from "../components/UI";
import LoginPage from "../features/auth/LoginPage";
import InvoicePreviewPage from "../features/billing/InvoicePreviewPage";

function RoleRoute({ roles, financial = false, children }) {
  const { state } = useApp();
  if (financial)
    return <FinancialGate role={state.role}>{children}</FinancialGate>;
  if (roles && !roles.includes(state.role)) return <AccessRestricted />;
  return children;
}

function AppRoutes() {
  const { state } = useApp();
  if (!state.currentUserId) {
    return (
      <>
        <Routes>
          <Route path="*" element={<LoginPage />} />
        </Routes>
        <ToastHost />
      </>
    );
  }

  return (
    <>
      <Routes>
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route
            path="jobs/new"
            element={
              <RoleRoute roles={["Super Admin", "Admin"]}>
                <JobFormPage />
              </RoleRoute>
            }
          />
          <Route path="jobs/:jobId" element={<JobDetailPage />} />
          <Route path="track" element={<TrackJobPage />} />
          <Route
            path="customers"
            element={
              <RoleRoute roles={["Super Admin", "Admin"]}>
                <CustomersPage />
              </RoleRoute>
            }
          />
          <Route
            path="customers/:customerId"
            element={
              <RoleRoute roles={["Super Admin", "Admin"]}>
                <CustomerDetailPage />
              </RoleRoute>
            }
          />
          <Route
            path="inventory"
            element={
              <RoleRoute roles={["Super Admin", "Admin"]}>
                <InventoryPage />
              </RoleRoute>
            }
          />
          <Route
            path="delivery"
            element={
              <RoleRoute roles={["Super Admin", "Admin", "Delivery Staff"]}>
                <JobsPage deliveryOnly />
              </RoleRoute>
            }
          />
          <Route
            path="billing"
            element={
              <RoleRoute financial>
                <BillingPage />
              </RoleRoute>
            }
          />
          <Route
            path="billing/:invoiceId"
            element={
              <RoleRoute financial>
                <InvoicePreviewPage />
              </RoleRoute>
            }
          />
          <Route
            path="periodic"
            element={
              <RoleRoute financial>
                <PeriodicBillingPage />
              </RoleRoute>
            }
          />
          <Route
            path="tally"
            element={
              <RoleRoute financial>
                <TallyPage />
              </RoleRoute>
            }
          />
          <Route
            path="printers"
            element={
              <RoleRoute roles={["Super Admin", "Admin"]}>
                <PrintersPage />
              </RoleRoute>
            }
          />
          <Route
            path="reports"
            element={
              <RoleRoute roles={["Super Admin", "Admin"]}>
                <ReportsPage />
              </RoleRoute>
            }
          />
          <Route
            path="users"
            element={
              <RoleRoute financial>
                <UsersPage />
              </RoleRoute>
            }
          />
          <Route
            path="audit"
            element={
              <RoleRoute financial>
                <AuditPage />
              </RoleRoute>
            }
          />
          <Route
            path="settings"
            element={
              <RoleRoute financial>
                <SettingsPage />
              </RoleRoute>
            }
          />
          <Route path="restricted" element={<AccessRestricted />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <ToastHost />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
