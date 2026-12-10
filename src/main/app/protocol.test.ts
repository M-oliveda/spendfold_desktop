import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { CONTENT_SECURITY_POLICY } from "./app-protocol.ts";
import { handleAppProtocol, registerAppScheme } from "./protocol.ts";

const electron = vi.hoisted(() => ({
  protocol: {
    registerSchemesAsPrivileged: vi.fn(),
    handle: vi.fn(),
  },
}));

vi.mock("electron", () => electron);

describe("registerAppScheme", () => {
  it("registers app:// as a standard, secure scheme", () => {
    registerAppScheme();

    expect(electron.protocol.registerSchemesAsPrivileged).toHaveBeenCalledWith([
      { scheme: "app", privileges: { standard: true, secure: true } },
    ]);
  });
});

describe("handleAppProtocol", () => {
  let rootDir: string | undefined;

  afterEach(async () => {
    if (rootDir !== undefined) {
      await rm(rootDir, { recursive: true, force: true });
    }
  });

  it("serves files from the renderer folder with the CSP", async () => {
    rootDir = await mkdtemp(join(tmpdir(), "spendfold-protocol-"));
    await writeFile(join(rootDir, "index.html"), "ok");

    handleAppProtocol(rootDir);

    expect(electron.protocol.handle).toHaveBeenCalledWith(
      "app",
      expect.any(Function)
    );
    const handler = electron.protocol.handle.mock.calls[0]?.[1] as (
      request: Request
    ) => Promise<Response>;
    const response = await handler(new Request("app://spendfold/index.html"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toBe(
      CONTENT_SECURITY_POLICY
    );
    await expect(response.text()).resolves.toBe("ok");
  });
});
