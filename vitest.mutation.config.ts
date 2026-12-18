import { configDefaults, defineConfig } from "vitest/config";

// Mutation testing (MASTERPLAN 7, stryker.config.json) mutates
// src/shared/ and src/main/features/, whose tests run in plain Node. This
// config runs only those tests, so the renderer's jsdom tests do not run
// again for every mutant. The other options match vitest.config.ts.
export default defineConfig({
  test: {
    name: "node",
    environment: "node",
    restoreMocks: true,
    unstubGlobals: true,
    include: ["src/main/**/*.test.ts", "src/shared/**/*.test.ts"],
    exclude: [...configDefaults.exclude, "e2e/**", "out/**"],
  },
});
