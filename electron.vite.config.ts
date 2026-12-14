import { randomBytes } from "node:crypto";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

import { RENDERER_ALIASES } from "./aliases.config.ts";
import { createDevContentSecurityPolicy } from "./src/main/app/dev-csp.ts";

// Entry points use electron-vite's defaults: src/main/index.ts,
// src/preload/index.ts and src/renderer/index.html (MASTERPLAN section 5).
export default defineConfig(({ command }) => {
  // `npm run dev` only: a fresh nonce per dev server start, which Vite puts
  // on every script and style it injects, and the dev CSP that allows it
  // (src/main/app/dev-csp.ts). Builds keep the app:// policy and no nonce.
  const devNonce =
    command === "serve" ? randomBytes(18).toString("base64") : undefined;

  return {
    main: {
      define: {
        // The build environment (MASTERPLAN 10.3), fixed at build time so an
        // installed app cannot be switched by its environment. Read by
        // src/main/index.ts through parseAppEnv; empty means local.
        __APP_ENV__: JSON.stringify(process.env.APP_ENV ?? ""),
      },
    },
    preload: {
      build: {
        // Sandboxed preloads cannot be ES modules and cannot `require`
        // anything but `electron` and a few Node built-ins, so the preload is
        // one self-contained CommonJS file (out/preload/index.cjs). See
        // https://electron-vite.org/guide/dev#limitations-of-sandboxing
        externalizeDeps: false,
        rolldownOptions: {
          output: { format: "cjs" },
        },
      },
    },
    renderer: {
      plugins: [react(), tailwindcss()],
      resolve: { alias: RENDERER_ALIASES },
      ...(devNonce === undefined
        ? {}
        : {
            html: { cspNonce: devNonce },
            server: {
              headers: {
                "Content-Security-Policy":
                  createDevContentSecurityPolicy(devNonce),
              },
            },
          }),
    },
  };
});
