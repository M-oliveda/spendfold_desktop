import { createHashRouter } from "react-router";

import { AppShell } from "@/components/layout/app-shell.tsx";
import { DashboardPage } from "@/features/dashboard/dashboard-page.tsx";
import { AboutPage } from "@/features/help/about-page.tsx";

import { NotFoundPage } from "./not-found-page.tsx";
import { RouteError } from "./route-error.tsx";

import type { IRouteHandle } from "@/components/layout/app-breadcrumbs.tsx";
import type { DataRouter } from "react-router";

const DASHBOARD: IRouteHandle = { crumb: "dashboard" };
const ABOUT: IRouteHandle = { crumb: "about" };

/**
 * Creates the app router. Hash history works under the Vite dev server and
 * under `app://spendfold/` alike, without a fallback in the protocol handler.
 * Paths match `src/shared/navigation.ts`; each phase adds its screens.
 */
export function createAppRouter(): DataRouter {
  return createHashRouter([
    {
      element: <AppShell />,
      errorElement: <RouteError />,
      children: [
        { index: true, element: <DashboardPage />, handle: DASHBOARD },
        { path: "help/about", element: <AboutPage />, handle: ABOUT },
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ]);
}
