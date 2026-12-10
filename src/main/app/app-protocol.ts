import { extname, isAbsolute, relative, resolve } from "node:path";

/** The privileged scheme the renderer is served from (MASTERPLAN 4.1). */
export const APP_SCHEME = "app";

/** The only host the `app://` handler answers for. */
export const APP_HOST = "spendfold";

/** The renderer's entry page. */
export const APP_ENTRY_URL = `${APP_SCHEME}://${APP_HOST}/index.html`;

/**
 * Content-Security-Policy sent with every `app://` response, exactly as in
 * MASTERPLAN 4.1. Never add `'unsafe-inline'`, `'unsafe-eval'`, remote
 * origins or `connect-src` entries (ADR 0005).
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const MIME_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const FALLBACK_MIME_TYPE = "application/octet-stream";

/** Reads a file's bytes; rejects when the file cannot be read. */
export type ReadFile = (path: string) => Promise<Uint8Array<ArrayBuffer>>;

/**
 * Maps an `app://spendfold/...` URL to a file inside `rootDir`.
 *
 * @returns The absolute file path, or `null` when the URL is for another
 *   scheme or host, is malformed, or would resolve outside `rootDir`.
 */
export function resolveAppPath(url: string, rootDir: string): string | null {
  let parsed: URL;
  let pathname: string;
  try {
    parsed = new URL(url);
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  if (parsed.protocol !== `${APP_SCHEME}:` || parsed.host !== APP_HOST) {
    return null;
  }
  if (pathname.includes("\0")) {
    return null;
  }
  const root = resolve(rootDir);
  const target = resolve(
    root,
    `.${pathname === "/" ? "/index.html" : pathname}`
  );
  const inside = relative(root, target);
  if (inside === "" || inside.startsWith("..") || isAbsolute(inside)) {
    return null;
  }
  return target;
}

/** Returns the `Content-Type` for a file path, by extension. */
export function contentTypeFor(path: string): string {
  return MIME_TYPES[extname(path).toLowerCase()] ?? FALLBACK_MIME_TYPE;
}

function errorResponse(status: number): Response {
  return new Response(null, {
    status,
    headers: {
      "Content-Security-Policy": CONTENT_SECURITY_POLICY,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Answers one `app://` request with a file from `rootDir`, always with the
 * Content-Security-Policy. Only `GET` and `HEAD` are served; anything outside
 * `rootDir` or missing is a 404, so paths never leak the file system.
 */
export async function createAppResponse(
  request: Pick<Request, "method" | "url">,
  rootDir: string,
  readFile: ReadFile
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return errorResponse(405);
  }
  const filePath = resolveAppPath(request.url, rootDir);
  if (filePath === null) {
    return errorResponse(404);
  }
  let body: Uint8Array<ArrayBuffer>;
  try {
    body = await readFile(filePath);
  } catch {
    return errorResponse(404);
  }
  return new Response(request.method === "HEAD" ? null : body, {
    status: 200,
    headers: {
      "Content-Type": contentTypeFor(filePath),
      "Content-Security-Policy": CONTENT_SECURITY_POLICY,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
