/**
 * The screens the shell can open (MASTERPLAN 4.6), shared by the sidebar,
 * the command palette and the native "Go" menu so the three never drift.
 * Each phase adds its own screens here when they are built (owner decision,
 * Phase 4): a build never links to an unfinished screen.
 */
export const NAV_ROUTES = [
  { id: "dashboard", path: "/", group: "main" },
  { id: "about", path: "/help/about", group: "help" },
] as const;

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
