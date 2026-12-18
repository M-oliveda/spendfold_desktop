import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

import { RENDERER_ALIASES } from "./aliases.config.ts";
import { thirdPartyNoticesPlugin } from "./scripts/lib/notices.ts";

export default defineConfig({
  test: {
    restoreMocks: true,
    unstubGlobals: true,
    // Two environments (MASTERPLAN section 7): main, preload and shared run in
    // plain Node; the renderer runs in jsdom with Testing Library.
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: [
            "src/main/**/*.test.ts",
            "src/preload/**/*.test.ts",
            "src/shared/**/*.test.ts",
            // Build and release tooling logic (MASTERPLAN section 10).
            "scripts/lib/**/*.test.ts",
          ],
        },
      },
      {
        extends: true,
        plugins: [react(), thirdPartyNoticesPlugin(import.meta.dirname)],
        resolve: { alias: RENDERER_ALIASES },
        test: {
          name: "renderer",
          environment: "jsdom",
          include: ["src/renderer/**/*.test.{ts,tsx}"],
          setupFiles: ["./src/renderer/src/test/setup.ts"],
          // Vite's CSS pipeline is not needed to test components.
          css: false,
        },
      },
    ],
    exclude: [...configDefaults.exclude, "e2e/**", "out/**"],
    coverage: {
      provider: "v8",
      // scripts/ entry points stay thin; their logic lives in scripts/lib/.
      include: ["src/**/*.{ts,tsx}", "scripts/lib/**/*.ts"],
      // File-level exclusions only (MASTERPLAN section 7). Every entry says
      // why; never add one to reach 100%, and never use inline ignores.
      exclude: [
        // Tests and test-only helpers.
        "src/**/*.test.{ts,tsx}",
        "scripts/lib/**/*.test.ts",
        "src/renderer/src/test/**",
        // Main-process test fixtures (temporary data folders); never in the app.
        "src/main/test/**",
        // Type-only modules: nothing runs.
        "src/**/*.d.ts",
        // Electron bootstrap glue that needs a real Electron runtime (app
        // lifecycle, BrowserWindow). The logic it calls is unit tested; the
        // end-to-end tests in e2e/ launch the app and exercise these files.
        "src/main/index.ts",
        "src/main/app/window.ts",
        // The hidden print window (owner decision, Phase 8): BrowserWindow,
        // print and printToPDF; its logic is in src/main/print/print-job.ts.
        "src/main/print/print-window.ts",
      ],
      reporter: ["text", "html", "lcov", "json-summary"],
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
    },
  },
});
