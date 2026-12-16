import { randomBytes } from "node:crypto";
import { resolve } from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

import { RENDERER_ALIASES } from "./aliases.config.ts";
import { thirdPartyNoticesPlugin } from "./scripts/lib/notices.ts";
import { createDevContentSecurityPolicy } from "./src/main/app/dev-csp.ts";

// Entry points: src/main/index.ts (electron-vite's default), and two windows
// (MASTERPLAN section 5): the app (src/preload/index.ts,
// src/renderer/index.html) and the hidden print window (src/preload/print.ts,
// src/renderer/print.html, MASTERPLAN 4.8). See
// https://electron-vite.org/guide/dev#multiple-windows-app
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
        // one self-contained CommonJS file per window (out/preload/index.cjs
        // and print.cjs): isolated entries share no chunk. See
        // https://electron-vite.org/guide/dev#limitations-of-sandboxing and
        // https://electron-vite.org/guide/isolated-build
        externalizeDeps: false,
        isolatedEntries: true,
        rolldownOptions: {
          input: {
            index: resolve(import.meta.dirname, "src/preload/index.ts"),
            print: resolve(import.meta.dirname, "src/preload/print.ts"),
          },
          output: { format: "cjs" },
        },
      },
    },
    renderer: {
      // The About page's third-party notices, built from package-lock.json
      // on every build (scripts/lib/notices.ts).
      plugins: [
        react(),
        tailwindcss(),
        thirdPartyNoticesPlugin(import.meta.dirname),
      ],
      resolve: { alias: RENDERER_ALIASES },
      build: {
        rolldownOptions: {
          input: {
            index: resolve(import.meta.dirname, "src/renderer/index.html"),
            print: resolve(import.meta.dirname, "src/renderer/print.html"),
          },
        },
      },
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
