import { createHashRouter } from "react-router";

import type { DataRouter } from "react-router";

/** The blank start page; screens arrive from Phase 4 on. */
export function BlankPage(): React.JSX.Element {
  return <main className="min-h-screen" />;
}

/**
 * Creates the app router. Hash history works under the Vite dev server and
 * under `app://spendfold/` alike, without a fallback in the protocol handler.
 */
export function createAppRouter(): DataRouter {
  return createHashRouter([{ path: "/", element: <BlankPage /> }]);
}
