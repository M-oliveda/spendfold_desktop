import { createHashRouter } from "react-router";

import { AppShell } from "@/components/layout/app-shell.tsx";
import { AuditPage } from "@/features/audit/audit-page.tsx";
import { ChangePasswordPage } from "@/features/auth/change-password-page.tsx";
import { LockPage } from "@/features/auth/lock-page.tsx";
import { RecoverPage } from "@/features/auth/recover-page.tsx";
import { ClassesPage } from "@/features/classes/classes-page.tsx";
import { DashboardPage } from "@/features/dashboard/dashboard-page.tsx";
import { ExpensesPage } from "@/features/expenses/expenses-page.tsx";
import { FamiliesPage } from "@/features/families/families-page.tsx";
import { AboutPage } from "@/features/help/about-page.tsx";
import { ReportsPage } from "@/features/reports/reports-page.tsx";
import { SettingsPage } from "@/features/settings/settings-page.tsx";
import { SetupPage } from "@/features/setup/setup-page.tsx";
import { UsersPage } from "@/features/users/users-page.tsx";

import { NotFoundPage } from "./not-found-page.tsx";
import { RequireRole } from "./require-role.tsx";
import { RouteError } from "./route-error.tsx";
import { SessionGate } from "./session-gate.tsx";

import type { IRouteHandle } from "@/components/layout/app-breadcrumbs.tsx";
import type { DataRouter } from "react-router";

const DASHBOARD: IRouteHandle = { crumb: "dashboard" };
const EXPENSES: IRouteHandle = { crumb: "expenses" };
const FAMILIES: IRouteHandle = { crumb: "families" };
const CLASSES: IRouteHandle = { crumb: "classes" };
const REPORTS: IRouteHandle = { crumb: "reports" };
const USERS: IRouteHandle = { crumb: "users" };
const AUDIT: IRouteHandle = { crumb: "audit" };
const SETTINGS: IRouteHandle = { crumb: "settings" };
const ABOUT: IRouteHandle = { crumb: "about" };

/**
 * Creates the app router. Hash history works under the Vite dev server and
 * under `app://spendfold/` alike, without a fallback in the protocol handler.
 * Every route passes the session gate first (setup, lock, forced password
 * change); shell paths match `src/shared/navigation.ts`.
 */
export function createAppRouter(): DataRouter {
  return createHashRouter([
    {
      element: <SessionGate />,
      errorElement: <RouteError />,
      children: [
        { path: "setup", element: <SetupPage /> },
        { path: "lock", element: <LockPage /> },
        { path: "lock/recover", element: <RecoverPage /> },
        { path: "change-password", element: <ChangePasswordPage /> },
        {
          element: <AppShell />,
          children: [
            { index: true, element: <DashboardPage />, handle: DASHBOARD },
            { path: "expenses", element: <ExpensesPage />, handle: EXPENSES },
            { path: "families", element: <FamiliesPage />, handle: FAMILIES },
            { path: "classes", element: <ClassesPage />, handle: CLASSES },
            { path: "reports", element: <ReportsPage />, handle: REPORTS },
            {
              path: "users",
              element: (
                <RequireRole minRole="ADMIN">
                  <UsersPage />
                </RequireRole>
              ),
              handle: USERS,
            },
            {
              path: "audit",
              element: (
                <RequireRole minRole="ADMIN">
                  <AuditPage />
                </RequireRole>
              ),
              handle: AUDIT,
            },
            { path: "settings", element: <SettingsPage />, handle: SETTINGS },
            { path: "help/about", element: <AboutPage />, handle: ABOUT },
            { path: "*", element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ]);
}
