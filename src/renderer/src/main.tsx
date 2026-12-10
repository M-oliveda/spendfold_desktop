import "./styles/globals.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router/dom";

import { createAppRouter } from "./app/router.tsx";

import type { Root } from "react-dom/client";

/** Mounts the app into `container` and returns the React root. */
export function mountApp(container: HTMLElement): Root {
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <RouterProvider router={createAppRouter()} />
    </StrictMode>
  );
  return root;
}

const container = document.getElementById("root");
if (container === null) {
  throw new Error("The #root element is missing from index.html.");
}
mountApp(container);
