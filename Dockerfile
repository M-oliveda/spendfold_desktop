# syntax=docker/dockerfile:1

# Checks only (MASTERPLAN section 8, ADR 0008): base → deps → dev, and e2e.
# There is no runtime image; the product is a desktop app built natively on
# each OS. docker-compose.yaml uses the `dev` and `e2e` targets.

# Exact tag plus digest: the tag documents the version, the digest makes the
# build reproducible. Debian (glibc), not Alpine: Electron and the prebuilt
# native modules of later phases need glibc.
ARG NODE_IMAGE=node:26.13.1-trixie-slim@sha256:abe7e5a82b61a8ef67b315b85497c9e65173387ccf2f4a029248184b8e020be5

# ──────────────────────────────────────────────
# base: Node.js and the toolchain native modules build with
# ──────────────────────────────────────────────
FROM ${NODE_IMAGE} AS base
RUN apt-get update \
    && apt-get install --yes --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN chown node:node /app

# ──────────────────────────────────────────────
# deps: dependencies from the lockfile only
# ──────────────────────────────────────────────
FROM base AS deps
USER node
COPY --chown=node:node package.json package-lock.json ./
# Husky's `prepare` finds no Git repository here and skips the hook setup.
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 npm ci

# ──────────────────────────────────────────────
# dev: lint, typecheck, unit and integration tests, coverage, build
# ──────────────────────────────────────────────
FROM deps AS dev
COPY --chown=node:node . .
# docker compose bind-mounts the repository and runs commands with `exec` or
# `run`; this keeps the service alive for `exec`.
CMD ["sleep", "infinity"]

# ──────────────────────────────────────────────
# e2e: deps plus Xvfb, the Electron system libraries and the Electron binary
# ──────────────────────────────────────────────
# Chromium's sandbox runs in user namespaces, which Docker's default seccomp
# profile blocks without CAP_SYS_ADMIN. docker-compose.yaml runs this target
# with docker/seccomp-electron.json, which allows only those calls. The
# renderer stays sandboxed: never run the tests with --no-sandbox.
FROM deps AS e2e
USER root
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        xvfb xauth \
        libgtk-3-0t64 libnss3 libasound2t64 libgbm1 libdrm2 libxkbcommon0 \
        libxss1 libxtst6 libatk-bridge2.0-0t64 libcups2t64 libsecret-1-0 \
    && rm -rf /var/lib/apt/lists/*
USER node
# Electron 45 downloads its binary on first use; fetch it at build time.
RUN node node_modules/electron/install.js
COPY --chown=node:node . .
CMD ["sh", "-c", "npm run build && xvfb-run --auto-servernum npm run test:e2e"]
