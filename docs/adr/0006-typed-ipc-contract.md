# 0006. Declare every IPC channel in one typed contract with result envelopes

- Status: proposed
- Date: 2026-12-10
- Source: `MASTERPLAN.md` section 4.2; Phase 2

## Context

The renderer is sandboxed and reaches the main process only through IPC. Hand-written channels drift: a channel can exist in main without a preload method, take unchecked input, or leak a field the renderer should never see. Electron also drops custom `Error` properties across IPC, so thrown errors lose their codes.

## Decision

- `src/shared/ipc/contract.ts` declares every channel with a Zod input schema, a Zod output schema and an access level: `PUBLIC` for channels that work while the session is locked (app info, logging, sign-in), or the least role required (owner decision, Phase 2). `src/shared/ipc/channels.ts` holds the names only, so the preload bundle has no Zod; a test checks both lists match.
- The router (`src/main/ipc/router.ts`) registers exactly the contract channels and runs each call in the order of section 4.2: sender check → input validation → session and role → handler with a correlation id → output validation (development and tests) → result envelope `{ ok: true, data } | { ok: false, error: { code, params?, issues? } }`. Anything unexpected becomes `SPF-9001` without its message. Each call logs one line: channel, correlation id, outcome and duration.
- The preload (`src/preload/api.ts`) builds `window.spendfold.<namespace>.<method>()` from the names, plus `on.<event>()` subscriptions; there is no generic `invoke`. The renderer's type for it, `SpendfoldApi`, is derived from the contract (`src/shared/ipc/api.ts`), and `unwrap()` turns an envelope into data or an `IpcError` for TanStack Query.
- One-way events (main → renderer) are declared the same way and validated before they are sent (`src/main/ipc/events.ts`).

## Consequences

- Adding a channel means adding its schemas and name; TypeScript then requires a handler (`ChannelHandlers`) and the renderer gets a typed method.
- Roles come only from the session reader in main (the session store since Phase 5). While locked, only `PUBLIC` channels answer.
- **Password-change gate (Phase 5):** a channel spec may set `allowWhilePasswordChange: true`. While the signed-in account must change a temporary password, every other non-`PUBLIC` channel answers `PASSWORD_CHANGE_REQUIRED` (`SPF-3005`) after the role check; only `auth:changePassword`, `auth:lock` and `session:touch` are allowed.
- `PUBLIC` channels added in Phase 5 (`session:getState`, `setup:*`, `auth:signIn`, `auth:recover`, `clipboard:writeRecoveryKey`) check the data folder's state in their services, because they must work before anyone signs in.
- The first channels are `app:getInfo` and `log:write` (rate-limited, flat context, redacted by the logger).
- **Two windows (Phase 8, owner decision):** a channel spec may set `sender: "print"`. The hidden print window (`MASTERPLAN.md` 4.8) has its own preload, `src/preload/print.ts`, which exposes only `window.spendfoldPrint` with the `printout:*` channels (`PRINT_VIEW_CHANNELS`); the main window's preload leaves them out. The sender check takes the channel's window into account: `printout:*` answer only the current print window's top frame, and every other channel only the main window's, both on the app's origin. The print channels still need an unlocked session, and there is a print frame only while a printout runs.
- Tested in `src/main/ipc/*.test.ts`, `src/preload/*.test.ts`, `src/shared/ipc/ipc.test.ts` and `e2e/ipc.spec.ts`.
