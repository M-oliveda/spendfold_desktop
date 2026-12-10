# 0009. Pin TypeScript 6.0 until the lint toolchain supports 7

- Status: accepted
- Date: 2026-12-10
- Source: `MASTERPLAN.md` section 3 (TypeScript note) and Phase 1

## Context

npm's `latest` TypeScript is 7.0.2, the native compiler. `MASTERPLAN.md` section 3 allows 7.x only if `typescript-eslint` and electron-vite support it.

On 2026-12-10, `typescript-eslint@8.75.0` declares the peer range `typescript >=4.8.4 <6.1.0`. The type-checked lint rules (`strictTypeChecked`, `stylisticTypeChecked`) are a required gate, and they would run outside their supported range on 7.x.

For the same reason, ESLint is pinned to 9.39.5 rather than 10.x: `eslint-plugin-react`, which provides the no-JSX-literals rule, and `eslint-plugin-jsx-a11y` both declare peer ranges that stop at ESLint 9. npm marks ESLint 9 as no longer supported, which this pin accepts for now.

## Decision

Pin `typescript@6.0.3` exactly, the latest 6.0 release. electron-vite builds through Vite and esbuild/rolldown, so it does not depend on the TypeScript version.

## Consequences

- `tsc --noEmit` runs per project (`tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json`), all extending `tsconfig.base.json`.
- TypeScript 6 deprecates options that 7 removes (such as `baseUrl`). None of them are used, so the move to 7 should be a version bump.
- Revisit when `typescript-eslint` widens its peer range to 7.x; a new ADR then supersedes this one. Dependabot proposes the upgrades, and they must not be merged before the peer ranges allow them.
