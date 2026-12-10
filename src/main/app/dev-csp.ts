import { CONTENT_SECURITY_POLICY } from "./app-protocol.ts";

/**
 * The Content-Security-Policy the Vite dev server sends (owner decision,
 * Phase 2): the production policy (MASTERPLAN 4.1), except that scripts and
 * styles carrying the dev session's nonce are allowed. Vite adds that nonce
 * to every `<script>` and `<style>` it injects (the CSS of hot reload, the
 * React Refresh preamble) when `html.cspNonce` is set:
 * https://github.com/vitejs/vite/blob/v8.3.5/docs/guide/features.md
 * `connect-src 'self'` lets the page reach the dev server's hot-reload
 * socket. There is no `'unsafe-inline'` and no `'unsafe-eval'`.
 *
 * Used only by `electron.vite.config.ts` for `npm run dev`; never by a build.
 *
 * @param nonce - A random value, new for each dev server start.
 * @throws Error when the nonce is not base64, so it cannot break the header.
 */
export function createDevContentSecurityPolicy(nonce: string): string {
  if (!/^[A-Za-z0-9+/]{16,}={0,2}$/u.test(nonce)) {
    throw new Error(
      "The dev CSP nonce must be base64 (16 characters or more)."
    );
  }
  return CONTENT_SECURITY_POLICY.split("; ")
    .map((directive) => {
      if (directive === "script-src 'self'") {
        return `script-src 'self' 'nonce-${nonce}'`;
      }
      if (directive === "style-src 'self'") {
        return `style-src 'self' 'nonce-${nonce}'`;
      }
      if (directive === "connect-src 'none'") {
        return "connect-src 'self'";
      }
      return directive;
    })
    .join("; ");
}
