# 0005. Serve the renderer from app:// with a strict CSP, and lock the window down

- Status: accepted
- Date: 2026-12-10
- Source: `MASTERPLAN.md` section 4.1; Phase 1 protocol; Phase 2 hardening and dev CSP decision; Phase 3 Fuses

## Context

The renderer shows the user's financial data and is the part of an Electron app most exposed to injected content. Electron's security checklist ([v45](https://github.com/electron/electron/blob/v45.2.3/docs/tutorial/security.md)) asks for a custom protocol instead of `file://`, a Content-Security-Policy, locked navigation and popups, denied permissions and validated IPC senders.

## Decision

- The renderer loads from `app://spendfold/` (`protocol.handle`), with the section 4.1 CSP on every response (Phase 1, `src/main/app/app-protocol.ts`).
- Every `WebContents` is hardened when it is created (`src/main/app/security.ts`): `will-navigate` and `will-redirect` are cancelled outside the app's origin (and the dev server's when unpackaged); every popup is denied; `<webview>` cannot attach; only links under `https://github.com/M-oliveda/spendfold_desktop` open in the system browser. Every permission request and check is denied.
- The IPC sender guard compares the frame's **origin**, as the checklist advises, and accepts only the main window's top frame (`src/main/ipc/sender-guard.ts`).
- One instance runs per data folder (`requestSingleInstanceLock`). With `SPENDFOLD_DATA_DIR`, Electron's profile moves into that folder, so the lock means "one writer per data folder".
- **Development CSP (owner decision, Phase 2):** `npm run dev` serves the renderer from the Vite dev server with the production policy plus a nonce: `script-src` and `style-src` allow `'nonce-<random>'`, and `connect-src` is `'self'` for the hot-reload socket. Vite's `html.cspNonce` puts the nonce on every script and style it injects ([Vite: CSP](https://vite.dev/guide/features#content-security-policy-csp)). The nonce is new for each dev server start. There is no `'unsafe-inline'` or `'unsafe-eval'`. Builds carry no nonce and no dev policy (`electron.vite.config.ts`, `src/main/app/dev-csp.ts`).

## Consequences

- Node's `URL` reports the origin of `app://` URLs as `"null"` (it does not know the scheme Electron registers as standard), so the navigation check rebuilds the origin from the protocol and host (`originOf`). Chromium's `frame.origin` is correct, so the IPC guard is unaffected.
- Verified 2026-12-10 on macOS with `npm run dev`: the dev policy is sent with the nonce, Vite's injected styles apply, the page reaches main over IPC, and an injected inline script is blocked. End-to-end tests (`e2e/hardening.spec.ts`) check blocked navigation, denied popups and permissions, window state and the second instance.
- Zod runs jitless (`src/shared/zod.ts`): the spike confirmed that the page's own code cannot compile strings (`new Function` throws under `script-src 'self'`). Playwright's `evaluate` is exempt from the page's CSP, so tests must check eval from app code, not from `evaluate`.
- **UI libraries under the production CSP** (spike on the throwaway branch `spike/csp-ui`, 2026-12-10, `@base-ui/react` 1.9.0, `recharts` 3.11.3, `sonner` 2.0.8; Dialog, Popover, Tooltip, Menu, Select, ScrollArea, Slider, Switch, Checkbox, Tabs, Accordion, NumberField, line, bar and pie charts, and a toast, with a `securitypolicyviolation` listener loaded first):
  - Recharts: no violation. Its inline styles are set through the CSSOM, which `style-src` allows.
  - Base UI: one `<style>` element (it hides the ScrollArea scrollbar) is blocked. Wrapping the app in `<CSPProvider disableStyleElements>` removes it; that CSS (`.base-ui-disable-scrollbar`) must then come from the app's stylesheet. Base UI positions popups through the CSSOM, which is allowed.
  - `sonner`: it injects its CSS with a `<style>` element when imported, which is always blocked (two violations per launch). Toasts still render and are styled when `sonner/dist/styles.css` is bundled, but every launch logs a blocked style.
  - **Decided in Phase 4 (owner, 2026-12-14):** toasts use Base UI's own Toast (`@base-ui/react/toast`, no style injection); `sonner` is not a dependency. Base UI's default region label ("Notifications") is English, so the app passes a translated one. Base UI keeps a toast's close button `aria-hidden` until the stack expands on hover or focus (`ToastClose`), by design.
- **Phase 4 findings (2026-12-14):**
  - origin-ui's `command.tsx` uses `cmdk`, which depends on four `@radix-ui/*` packages that the project does not allow. The command palette is built on Base UI's Dialog and Autocomplete instead, following Base UI 1.9.0's "Command palette" example.
  - origin-ui's `globals.css` imports `shadcn/tailwind.css`; its variants and `no-scrollbar` utility are copied into `src/renderer/src/styles/globals.css` instead of adding the shadcn CLI package. The font is bundled with `@fontsource-variable/space-grotesk` (`font-src 'self'`), not `next/font`.
  - `nativeTheme.themeSource` does not switch the page's `prefers-color-scheme` on Electron 45.7.0 under Linux (Xvfb, observed in the e2e container), although [Electron's docs](https://github.com/electron/electron/blob/v45.2.3/docs/api/native-theme.md) say it does. Main still sets it for native menus and dialogs; the renderer applies the saved theme itself and follows the media query only for `system` (`src/renderer/src/app/theme.ts`).
  - The end-to-end test `e2e/shell.spec.ts` checks that loading the shell and using the palette, menus and theme switch logs no CSP violation.
- **Electron Fuses (Phase 3, 2026-12-12):** electron-builder's `electronFuses` sets them after packing and before signing (`electron-builder.yml`): `RunAsNode`, `EnableNodeOptionsEnvironmentVariable`, `EnableNodeCliInspectArguments`, `LoadBrowserProcessSpecificV8Snapshot` and `GrantFileProtocolExtraPrivileges` off (the last is not in the original section 4.1 list: the renderer never uses `file://`); `EnableCookieEncryption`, `EnableEmbeddedAsarIntegrityValidation` and `OnlyLoadAppFromAsar` on. ASAR integrity is enforced on macOS and Windows only ([Electron: ASAR integrity](https://github.com/electron/electron/blob/v45.2.3/docs/tutorial/asar-integrity.md)). The packaged smoke test reads the Fuses back from every build and fails on any difference (`scripts/smoke-packaged.ts`); verified on macOS arm64, including a negative test with one Fuse flipped.
- With `EnableNodeCliInspectArguments` off, Playwright cannot drive a packaged app. Owner decision (Phase 3): the packaged smoke test runs the app without Playwright and observes its log; end-to-end tests stay on the unfused electron-vite build. The Fuse is never weakened for a test (ADR 0007).
- The app quits through Electron's normal path on SIGTERM, SIGINT and SIGHUP (`src/main/app/process-events.ts`), so `will-quit` runs (logs flushed, the database closed once it exists).
