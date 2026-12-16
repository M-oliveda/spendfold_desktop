import { hasRole } from "./roles.ts";

import type { Role } from "./roles.ts";

/**
 * The screens the shell can open (MASTERPLAN 4.6), shared by the sidebar,
 * the command palette and the native "Go" menu so the three never drift.
 * Each phase adds its own screens here when they are built (owner decision,
 * Phase 4): a build never links to an unfinished screen.
 */
export const NAV_ROUTES = [
  { id: "dashboard", path: "/", group: "main", minRole: "VIEWER" },
  { id: "expenses", path: "/expenses", group: "main", minRole: "VIEWER" },
  { id: "families", path: "/families", group: "main", minRole: "VIEWER" },
  { id: "classes", path: "/classes", group: "main", minRole: "VIEWER" },
  { id: "reports", path: "/reports", group: "main", minRole: "VIEWER" },
  { id: "users", path: "/users", group: "admin", minRole: "ADMIN" },
  { id: "audit", path: "/audit", group: "admin", minRole: "ADMIN" },
  { id: "settings", path: "/settings", group: "app", minRole: "VIEWER" },
  { id: "help", path: "/help", group: "help", minRole: "VIEWER" },
  { id: "about", path: "/help/about", group: "help", minRole: "VIEWER" },
] as const satisfies readonly {
  readonly id: string;
  readonly path: string;
  /** `app`: Settings, shown above Help and in its own menu item. */
  readonly group: "main" | "admin" | "app" | "help";
  /** The least role that may open the screen (MASTERPLAN 4.5). */
  readonly minRole: Role;
}[];

/** One screen of {@link NAV_ROUTES}. */
export type NavRoute = (typeof NAV_ROUTES)[number];

/** The id of a screen. */
export type NavRouteId = NavRoute["id"];

/** Every screen id, for Zod enums. */
export const NAV_ROUTE_IDS = NAV_ROUTES.map((route) => route.id) as [
  NavRouteId,
  ...NavRouteId[],
];

/** The translation key of a screen's name (`common:nav.<id>`). */
export function navLabelKey(id: NavRouteId): `nav.${NavRouteId}` {
  return `nav.${id}`;
}

/**
 * Finds a screen by id.
 *
 * @throws Error for an unknown id; ids are constants, so this is a
 *   programming error.
 */
export function navRoute(id: NavRouteId): NavRoute {
  const route = NAV_ROUTES.find((candidate) => candidate.id === id);
  if (route === undefined) {
    throw new Error(`Unknown screen: ${id}`);
  }
  return route;
}

/**
 * The screens an account with `role` may open, in menu order. Without a
 * role (no session yet) only the screens every role sees.
 */
export function visibleRoutes(role: Role | undefined): readonly NavRoute[] {
  return NAV_ROUTES.filter((route) => hasRole(role ?? "VIEWER", route.minRole));
}
