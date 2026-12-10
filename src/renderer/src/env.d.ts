/// <reference types="vite/client" />

// The preload's API (src/preload/index.ts). Phase 2 replaces this empty type
// with the one derived from the IPC contract in src/shared/.
interface Window {
  readonly spendfold: Readonly<Record<string, never>>;
}
