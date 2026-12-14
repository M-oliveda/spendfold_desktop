import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import prettier from "eslint-config-prettier/flat";
import boundaries from "eslint-plugin-boundaries";
import { createNodeResolver, importX } from "eslint-plugin-import-x";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

import { RENDERER_ALIASES } from "./aliases.config.ts";

const TS_FILES = ["**/*.{ts,tsx,mts,cts}"];
const RENDERER_FILES = ["src/renderer/**/*.{ts,tsx}"];
const NODE_FILES = [
  "src/main/**/*.ts",
  "src/preload/**/*.ts",
  "e2e/**/*.ts",
  "scripts/**/*.ts",
  "*.config.{ts,mts}",
];
const TEST_FILES = ["**/*.test.{ts,tsx}", "e2e/**", "src/renderer/src/test/**"];

// Zod must run jitless under the CSP (MASTERPLAN 4.1), so `z` always comes
// from src/shared/zod.ts. Repeated in every `no-restricted-imports` below,
// because a later config's options replace an earlier one's.
const ZOD_IMPORT_RESTRICTION = {
  name: "zod",
  message: "Import `z` from src/shared/zod.ts, which turns on jitless mode.",
};

// eslint-plugin-react types its flat configs as an optional record entry.
const reactRecommended = react.configs.flat.recommended;
const reactJsxRuntime = react.configs.flat["jsx-runtime"];
if (reactRecommended === undefined || reactJsxRuntime === undefined) {
  throw new Error("eslint-plugin-react no longer ships its flat configs.");
}

export default defineConfig([
  js.configs.recommended,

  // Type-checked rules for TypeScript (MASTERPLAN section 6).
  {
    files: TS_FILES,
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/explicit-function-return-type": [
        "error",
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "interface"],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "interface",
          format: ["PascalCase"],
          prefix: ["I"],
          // Global augmentation must reuse the DOM's interface name
          // (src/renderer/src/env.d.ts).
          filter: { regex: "^Window$", match: false },
        },
        {
          selector: "typeLike",
          format: ["PascalCase"],
        },
      ],
    },
  },

  // Imports: ordered, resolvable, no cycles. import-x's built-in resolver
  // with TypeScript extensions (no extra resolver package).
  {
    files: TS_FILES,
    extends: [importX.flatConfigs.recommended],
    settings: {
      "import-x/resolver-next": [
        createNodeResolver({
          extensions: [".ts", ".tsx", ".mts", ".js", ".mjs", ".cjs", ".json"],
          conditionNames: ["types", "import", "require", "node", "default"],
          // The renderer's `@/` and `@shared/` (aliases.config.ts).
          alias: Object.fromEntries(
            Object.entries(RENDERER_ALIASES).map(([key, dir]) => [key, [dir]])
          ),
        }),
      ],
      // Aliased imports sort with the project's own, before relative ones.
      "import-x/internal-regex": "^@(shared)?/",
    },
    rules: {
      // The TypeScript compiler already checks these, with full type info.
      "import-x/named": "off",
      "import-x/namespace": "off",
      "import-x/default": "off",
      "import-x/no-named-as-default-member": "off",
      "import-x/no-cycle": "error",
      // O4: Node's type stripping resolves no extensionless relative
      // imports, so every relative import names its file (`./foo.ts`).
      "import-x/extensions": [
        "error",
        "always",
        { ignorePackages: true, checkTypeImports: true },
      ],
      "import-x/no-default-export": "error",
      "import-x/order": [
        "error",
        {
          groups: [
            "builtin",
            "external",
            "internal",
            ["parent", "sibling", "index"],
            "type",
          ],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
    },
  },
  {
    // Tool configs must export a default object, and module declarations
    // mirror a package's own default export.
    files: ["*.config.{ts,mts}", "types/**/*.d.ts"],
    rules: { "import-x/no-default-export": "off" },
  },

  // Project-wide rules.
  {
    rules: {
      "no-console": ["error", { allow: ["warn", "error"] }],
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "no-param-reassign": "error",
      "prefer-const": "error",
      "no-var": "error",
      "object-shorthand": "error",
      "no-restricted-imports": ["error", { paths: [ZOD_IMPORT_RESTRICTION] }],
    },
  },
  {
    files: ["src/shared/zod.ts"],
    rules: { "no-restricted-imports": "off" },
  },

  // Node.js globals for the main process, preload, end-to-end tests and
  // configs; DOM globals for the renderer.
  {
    files: NODE_FILES,
    languageOptions: { globals: globals.node },
  },
  {
    files: RENDERER_FILES,
    languageOptions: { globals: globals.browser },
  },

  // React (renderer only).
  {
    files: ["src/renderer/**/*.tsx"],
    extends: [
      reactRecommended,
      reactJsxRuntime,
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.strict,
    ],
    settings: { react: { version: "detect" } },
    rules: {
      "react/function-component-definition": [
        "error",
        { namedComponents: "function-declaration" },
      ],
    },
  },

  // Every user-facing string goes through i18next (AGENTS.md "i18n").
  {
    files: ["src/renderer/**/*.tsx"],
    ignores: TEST_FILES,
    rules: {
      "react/jsx-no-literals": [
        "error",
        { noStrings: true, ignoreProps: true },
      ],
    },
  },

  // Process boundaries (MASTERPLAN section 5): renderer → shared only;
  // preload → shared and electron; main → shared; shared → nothing.
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { boundaries },
    settings: {
      // boundaries resolves imports with eslint-import-resolver-node (its own
      // dependency); without the TypeScript extensions, imports of .ts files
      // would stay unclassified and pass unchecked. This resolver does not
      // know the renderer's `@/` and `@shared/` aliases; they point only to
      // the renderer and shared, the renderer's allowed targets, and every
      // import into main or preload is relative (aliases.config.ts).
      "import/resolver": {
        node: { extensions: [".ts", ".tsx", ".mts", ".js", ".mjs", ".json"] },
      },
      "boundaries/legacy-templates": false,
      "boundaries/elements": [
        // Listed before `main`: the first matching element wins.
        { type: "seed", pattern: "src/main/dev", partialMatch: false },
        { type: "shared", pattern: "src/shared", partialMatch: false },
        { type: "preload", pattern: "src/preload", partialMatch: false },
        { type: "renderer", pattern: "src/renderer", partialMatch: false },
        { type: "main", pattern: "src/main", partialMatch: false },
      ],
    },
    rules: {
      "boundaries/dependencies": [
        "error",
        {
          checkAllOrigins: true,
          default: "allow",
          policies: [
            {
              from: { element: { type: "shared" } },
              disallow: {
                to: [
                  { element: { types: ["preload", "renderer", "main"] } },
                  { module: { origin: "core" } },
                  { module: { source: "electron" } },
                ],
              },
              message:
                "src/shared imports nothing from main, preload or renderer, and no Node.js or Electron APIs.",
            },
            {
              from: { element: { type: "renderer" } },
              disallow: {
                to: [
                  { element: { types: ["preload", "main"] } },
                  { module: { origin: "core" } },
                  { module: { source: "electron" } },
                ],
              },
              message:
                "The renderer imports only src/shared; it reaches main through window.spendfold.",
            },
            {
              from: { element: { type: "preload" } },
              disallow: {
                to: { element: { types: ["renderer", "main"] } },
              },
              message: "The preload imports only src/shared and electron.",
            },
            {
              from: { element: { type: "main" } },
              disallow: {
                to: { element: { types: ["renderer", "preload", "seed"] } },
              },
              message:
                "The main process imports only src/main and src/shared, never the development seed.",
            },
            // MASTERPLAN 8.1: the seed may use main and shared, and nothing
            // imports the seed, so it never reaches a build.
            {
              from: { element: { types: ["shared", "preload", "renderer"] } },
              disallow: { to: { element: { type: "seed" } } },
              message: "Nothing imports the development seed (src/main/dev).",
            },
            {
              from: { element: { type: "seed" } },
              disallow: {
                to: { element: { types: ["renderer", "preload"] } },
              },
              message: "The seed imports only src/main and src/shared.",
            },
          ],
        },
      ],
    },
  },

  // Layers inside main (MASTERPLAN section 5): handlers → service →
  // repository → db. Services never import Electron, so they run in plain
  // Node tests.
  {
    files: ["src/main/features/*/handlers.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [ZOD_IMPORT_RESTRICTION],
          patterns: [
            {
              group: ["**/repository.ts", "**/db/**"],
              message:
                "Handlers call services, never repositories or the database.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/main/features/*/service.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "electron",
              message: "Services never import Electron (AGENTS.md).",
            },
            ZOD_IMPORT_RESTRICTION,
          ],
          patterns: [
            {
              group: ["**/handlers.ts", "**/db/**"],
              message:
                "Services use repositories, never handlers or the database.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/main/features/*/repository.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [ZOD_IMPORT_RESTRICTION],
          patterns: [
            {
              group: ["**/handlers.ts", "**/service.ts"],
              message: "Repositories use only the database layer.",
            },
          ],
        },
      ],
    },
  },

  // Playwright fixtures must destructure their first argument, even when they
  // use no other fixture (`async ({}, use) => ...`).
  {
    files: ["e2e/**/*.ts"],
    rules: {
      "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
    },
  },

  // Tests: Vitest mocks, fixtures and module boundaries are relaxed.
  {
    files: TEST_FILES,
    rules: {
      "boundaries/dependencies": "off",
      "@typescript-eslint/explicit-function-return-type": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
    },
  },

  prettier,

  globalIgnores([
    "out/**",
    "dist/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "blob-report/**",
    "reports/**",
    ".stryker-tmp/**",
  ]),
]);
