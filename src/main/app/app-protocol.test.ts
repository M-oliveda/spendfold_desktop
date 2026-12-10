import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  APP_ENTRY_URL,
  CONTENT_SECURITY_POLICY,
  contentTypeFor,
  createAppResponse,
  resolveAppPath,
} from "./app-protocol.ts";

const ROOT = resolve("/srv/renderer");

describe("CONTENT_SECURITY_POLICY", () => {
  it("matches MASTERPLAN 4.1 exactly", () => {
    expect(CONTENT_SECURITY_POLICY).toBe(
      "default-src 'self'; script-src 'self'; style-src 'self'; " +
        "img-src 'self' blob: data:; font-src 'self'; connect-src 'none'; " +
        "object-src 'none'; frame-ancestors 'none'; base-uri 'none'; " +
        "form-action 'none'"
    );
  });

  it("never allows inline code or eval", () => {
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/unsafe-(inline|eval)/);
  });
});

describe("APP_ENTRY_URL", () => {
  it("points at the renderer entry page", () => {
    expect(APP_ENTRY_URL).toBe("app://spendfold/index.html");
  });
});

describe("resolveAppPath", () => {
  it.each([
    ["app://spendfold/", "index.html"],
    ["app://spendfold/index.html", "index.html"],
    ["app://spendfold/assets/index-abc.js", join("assets", "index-abc.js")],
    ["app://spendfold/a%20b.css", "a b.css"],
    ["app://spendfold/index.html?x=1#/route", "index.html"],
    // The URL parser removes dot segments (plain or %2e) before the handler
    // sees the path, so they are clamped to the root instead of escaping.
    ["app://spendfold/../../etc/passwd", join("etc", "passwd")],
    ["app://spendfold/%2e%2e/%2e%2e/etc/passwd", join("etc", "passwd")],
    ["app://spendfold/.", "index.html"],
  ])("maps %s inside the root", (url, file) => {
    expect(resolveAppPath(url, ROOT)).toBe(join(ROOT, file));
  });

  it.each([
    ["another host", "app://evil/index.html"],
    ["another scheme", "file:///etc/passwd"],
    ["encoded slashes", "app://spendfold/..%2f..%2fetc%2fpasswd"],
    ["encoded backslashes", "app://spendfold/..%5c..%5csecret"],
    ["a null byte", "app://spendfold/index.html%00.png"],
    ["malformed escapes", "app://spendfold/%E0%A4%A"],
    ["the root folder itself", "app://spendfold/assets%2f.."],
    ["not a URL", "not a url"],
  ])("rejects %s", (_name, url) => {
    expect(resolveAppPath(url, ROOT)).toBeNull();
  });
});

describe("contentTypeFor", () => {
  it.each([
    ["index.html", "text/html; charset=utf-8"],
    ["a.JS", "text/javascript; charset=utf-8"],
    ["a.mjs", "text/javascript; charset=utf-8"],
    ["a.css", "text/css; charset=utf-8"],
    ["a.json", "application/json; charset=utf-8"],
    ["a.js.map", "application/json; charset=utf-8"],
    ["a.svg", "image/svg+xml"],
    ["a.png", "image/png"],
    ["a.jpg", "image/jpeg"],
    ["a.jpeg", "image/jpeg"],
    ["a.webp", "image/webp"],
    ["a.ico", "image/x-icon"],
    ["a.woff", "font/woff"],
    ["a.woff2", "font/woff2"],
    ["a.bin", "application/octet-stream"],
    ["no-extension", "application/octet-stream"],
  ])("%s is %s", (file, type) => {
    expect(contentTypeFor(file)).toBe(type);
  });
});

describe("createAppResponse", () => {
  let rootDir: string;

  beforeAll(async () => {
    rootDir = await mkdtemp(join(tmpdir(), "spendfold-protocol-"));
    await writeFile(join(rootDir, "index.html"), "<!doctype html>");
    await mkdir(join(rootDir, "assets"));
  });

  afterAll(async () => {
    await rm(rootDir, { recursive: true, force: true });
  });

  const read = (path: string): Promise<Uint8Array<ArrayBuffer>> =>
    readFile(path);

  it("serves a file with its type, the CSP and nosniff", async () => {
    const response = await createAppResponse(
      { method: "GET", url: "app://spendfold/" },
      rootDir,
      read
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe(
      "text/html; charset=utf-8"
    );
    expect(response.headers.get("Content-Security-Policy")).toBe(
      CONTENT_SECURITY_POLICY
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    await expect(response.text()).resolves.toBe("<!doctype html>");
  });

  it("answers HEAD without a body", async () => {
    const response = await createAppResponse(
      { method: "HEAD", url: "app://spendfold/index.html" },
      rootDir,
      read
    );

    expect(response.status).toBe(200);
    await expect(response.text()).resolves.toBe("");
  });

  it("rejects other methods with 405 and the CSP", async () => {
    const response = await createAppResponse(
      { method: "POST", url: "app://spendfold/index.html" },
      rootDir,
      read
    );

    expect(response.status).toBe(405);
    expect(response.headers.get("Content-Security-Policy")).toBe(
      CONTENT_SECURITY_POLICY
    );
  });

  it.each([
    ["a path outside the root", "app://spendfold/..%2fsecret"],
    ["a missing file", "app://spendfold/missing.js"],
    ["a directory", "app://spendfold/assets"],
  ])("answers 404 for %s", async (_name, url) => {
    const response = await createAppResponse(
      { method: "GET", url },
      rootDir,
      read
    );

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Security-Policy")).toBe(
      CONTENT_SECURITY_POLICY
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});
