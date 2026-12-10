import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";

// Entry points use electron-vite's defaults: src/main/index.ts,
// src/preload/index.ts and src/renderer/index.html (MASTERPLAN section 5).
export default defineConfig({
  main: {},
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
