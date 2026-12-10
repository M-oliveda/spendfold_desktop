# 0008. Use Docker for checks only; package natively on each OS

- Status: accepted
- Date: 2026-12-10
- Source: `MASTERPLAN.md` D33 and section 8; `AGENTS.md` Mandatory Rule 2

## Context

The charter runs every check in Docker Compose so results do not depend on the developer's machine. Spendfold is a desktop app, not a server: there is no runtime image to ship, the window has to open on the developer's own screen, and installers for Windows and macOS can only be built and tested on those systems.

Native modules make it harder. Tests run under Node.js, while the app runs under Electron, which has a different native ABI. The same `node_modules` folder cannot serve both.

## Decision

Docker Compose runs the checks only:

- The `dev` service runs format, lint, typecheck, unit and integration tests with coverage, and the build. It keeps a Linux `node_modules`, built for Node.js, in a named volume.
- The `e2e` profile runs the Linux end-to-end tests under Xvfb with the Electron system libraries.
- The single multi-stage `Dockerfile` has the targets `base`, `deps`, `dev` and `e2e`, on Debian (glibc) because Electron and prebuilt native binaries need it. There is no runtime image.

Host-only exceptions: `npm run dev` (opens the window), `npm run package*` (installers are native per OS), end-to-end tests on Windows and macOS, the Git hooks, `docker compose` itself and read-only `git` and `gh` commands. The host's `node_modules` is built for Electron and is never copied into a container.

CI follows the same split: the `quality` job and the Linux end-to-end job use the same commands, while the Windows and macOS end-to-end jobs run on their own runners. The macOS job is advisory: it runs on pushes only and does not gate `CI passed`, because GitHub's arm64 macOS runners often have no capacity and a job no runner picks up is cancelled after about 15 minutes. macOS is verified locally on the owner's Mac (MASTERPLAN D35).

## Consequences

- A check gives the same result on any developer machine and in CI.
- The `dev` and `e2e` volumes go stale after a lockfile change: `docker compose down -v && docker compose build`.
- Chromium's renderer sandbox creates user, PID and network namespaces. Docker's default seccomp profile allows `clone` with namespace flags, `unshare` and `setns` only to containers with `CAP_SYS_ADMIN`, so Electron's zygote dies at startup. The owner chose a custom profile over `CAP_SYS_ADMIN` or `seccomp=unconfined`: `docker/seccomp-electron.json` is Docker's default profile (`moby/profiles` commit `9ee3204f`, Apache-2.0) plus one rule allowing those three calls; `clone3` keeps returning `ENOSYS`. The `e2e` service uses it through `security_opt`. When Docker updates its default profile, regenerate the file from the new upstream and re-add the rule.
- The containers run as `node` (UID 1000) with the checkout bind-mounted on `/app`, and the build writes there. On a Linux host the checkout must be writable by UID 1000; the Linux end-to-end job in CI hands it to that UID first (the runner's user is UID 1001). Docker Desktop on macOS and Windows maps ownership, so it needs nothing.
- Electron's setuid `chrome-sandbox` helper is not used: it needs `CAP_SYS_ADMIN` too, which the container does not have.
- Playwright's `_electron.launch` adds `--no-sandbox` unless `chromiumSandbox: true` is passed (`e2e/fixtures/electron-app.ts`). The end-to-end test "runs the renderer in an OS-level sandbox" fails if the renderer is not sandboxed: on Linux it checks that the renderer has its own PID namespace, and on macOS and Windows it checks `ProcessMetric.sandboxed`. Tests never run with `--no-sandbox`.
- Implemented in `Dockerfile`, `docker-compose.yaml`, `.github/workflows/ci.yml` and the README section "Docker operations".
