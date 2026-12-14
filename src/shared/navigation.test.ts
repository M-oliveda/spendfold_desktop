import { describe, expect, it } from "vitest";

import {
  NAV_ROUTE_IDS,
  NAV_ROUTES,
  navLabelKey,
  navRoute,
} from "./navigation.ts";

import type { NavRouteId } from "./navigation.ts";

describe("navigation", () => {
  it("lists unique ids and paths", () => {
    expect(new Set(NAV_ROUTE_IDS).size).toBe(NAV_ROUTES.length);
    expect(new Set(NAV_ROUTES.map((route) => route.path)).size).toBe(
      NAV_ROUTES.length
    );
  });

  it("finds a screen and its label key", () => {
    expect(navRoute("about").path).toBe("/help/about");
    expect(navLabelKey("dashboard")).toBe("nav.dashboard");
  });

  it("throws on an unknown screen", () => {
    expect(() => navRoute("nowhere" as NavRouteId)).toThrow(
      "Unknown screen: nowhere"
    );
  });
});
