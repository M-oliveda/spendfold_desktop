import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

// Entry points use electron-vite's defaults: src/main/index.ts,
// src/preload/index.ts and src/renderer/index.html (MASTERPLAN section 5).
export default defineConfig({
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
      // Sandboxed preloads cannot be ES modules and cannot `require` anything
      // but `electron` and a few Node built-ins, so the preload is one
      // self-contained CommonJS file (out/preload/index.cjs). See
      // https://electron-vite.org/guide/dev#limitations-of-sandboxing
      externalizeDeps: false,
      rolldownOptions: {
        output: { format: "cjs" },
      },
    },
  },
  renderer: {
    plugins: [react(), tailwindcss()],
  },
});
