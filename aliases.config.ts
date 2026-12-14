import { fileURLToPath } from "node:url";

/**
 * Import aliases for the renderer only (owner decision, Phase 4):
 * `@/` → src/renderer/src and `@shared/` → src/shared. Vite, Vitest and
 * ESLint read this map; `paths` in tsconfig.web.json repeats it for `tsc`.
 *
 * main, preload and shared keep relative imports: scripts run them under
 * Node's type stripping (O4), which resolves no aliases. tsconfig.node.json
 * has no `paths`, so `tsc` fails if one of them uses an alias. The aliases
 * reach only the renderer and shared, which is everything the renderer may
 * import, so they cannot hide a process-boundary violation.
 */
export const RENDERER_ALIASES = {
  "@": fileURLToPath(new URL("./src/renderer/src", import.meta.url)),
  "@shared": fileURLToPath(new URL("./src/shared", import.meta.url)),
} as const;
