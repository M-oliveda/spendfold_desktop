import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Transport from "winston-transport";

import {
  createFileTransport,
  createLogger,
  FLUSH_TIMEOUT_MS,
  flushTransport,
  REDACTED,
  redact,
  resolveLogLevel,
} from "./logger.ts";

/** Collects what reaches a transport, after every format ran. */
class MemoryTransport extends Transport {
  readonly entries: Record<string, unknown>[] = [];

  override log(info: Record<string, unknown>, next: () => void): void {
    this.entries.push(info);
    next();
  }
}

function setup(level: "info" | "debug" = "info"): {
  memory: MemoryTransport;
  handle: ReturnType<typeof createLogger>;
} {
  const memory = new MemoryTransport();
  const handle = createLogger({
    level,
    appEnv: "local",
    version: "0.1.0",
    transports: [memory],
  });
  return { memory, handle };
}

describe("redact", () => {
  it("replaces sensitive values at any depth", () => {
    expect(
      redact({
        userId: 7,
        password: "hunter2",
        nested: { amountMinor: 1234, newPassword: "x", note: "rent" },
        list: [{ recoveryKey: "ABCD" }, { fileName: "receipt.png" }],
      })
    ).toStrictEqual({
      userId: 7,
      password: REDACTED,
      nested: { amountMinor: REDACTED, newPassword: REDACTED, note: REDACTED },
      list: [{ recoveryKey: REDACTED }, { fileName: "receipt.png" }],
    });
  });

  it.each([
    ["username"],
    ["dek"],
    ["salt"],
    ["iv"],
    ["wrappedKey"],
    ["content"],
    ["token"],
  ])("treats %s as sensitive", (key) => {
    expect(redact({ [key]: "value" })).toStrictEqual({ [key]: REDACTED });
  });

  it("keeps an error's name and stack frames but not its message", () => {
    const error = new TypeError("value 'secret@example.com' is invalid");
    const result = redact(error) as Record<string, unknown>;
    expect(result.name).toBe("TypeError");
    expect(JSON.stringify(result)).not.toContain("secret@example.com");
    expect(result.frames).toMatch(/at /u);
  });

  it("logs only the name of an error without a stack", () => {
    const error = new Error("x");
    Object.defineProperty(error, "stack", { value: undefined });
    expect(redact(error)).toStrictEqual({ name: "Error" });
  });

  it("stops at a fixed depth, so cycles cannot hang", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(JSON.stringify(redact(cyclic))).toContain(REDACTED);
  });

  it("leaves primitives and class instances alone", () => {
    const date = new Date(0);
    expect(redact(3)).toBe(3);
    expect(redact(null)).toBeNull();
    expect(redact(date)).toBe(date);
    expect(redact(Object.create(null))).toStrictEqual({});
  });
});

describe("resolveLogLevel", () => {
  it.each([
    [undefined, "local", "debug"],
    [undefined, "production", "info"],
    ["WARN", "production", "warn"],
    [" error ", "local", "error"],
    ["verbose", "staging", "info"],
  ] as const)("LOG_LEVEL %j in %s gives %s", (value, appEnv, expected) => {
    expect(resolveLogLevel(value, appEnv)).toBe(expected);
  });
});

describe("createLogger", () => {
  it("writes redacted JSON with the default metadata", async () => {
    const { memory, handle } = setup();
    handle.logger.info("signed in", { userId: 3, username: "ana" });
    await handle.close();

    expect(memory.entries).toHaveLength(1);
    expect(memory.entries[0]).toMatchObject({
      level: "info",
      message: "signed in",
      service: "spendfold",
      version: "0.1.0",
      env: "local",
      userId: 3,
      username: REDACTED,
    });
    expect(memory.entries[0]?.timestamp).toEqual(expect.any(String));
  });

  it("redacts the metadata of child loggers too", async () => {
    const { memory, handle } = setup();
    handle.logger.child({ correlationId: "c1" }).warn("bad", { key: "k" });
    await handle.close();
    expect(memory.entries[0]).toMatchObject({
      correlationId: "c1",
      key: REDACTED,
    });
  });

  it("drops entries below the level", async () => {
    const { memory, handle } = setup("info");
    handle.logger.debug("noise");
    handle.logger.error("kept");
    await handle.close();
    expect(memory.entries.map((entry) => entry.message)).toStrictEqual([
      "kept",
    ]);
  });
});

describe("createFileTransport", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "spendfold-logs-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("writes JSON lines to a dated file in the folder", async () => {
    const handle = createLogger({
      level: "info",
      appEnv: "production",
      version: "1.0.0",
      transports: [createFileTransport(dir)],
    });
    handle.logger.info("started", { password: "never" });
    await handle.close();

    const files = (await readdir(dir)).filter((name) => name.endsWith(".log"));
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^spendfold-\d{4}-\d{2}-\d{2}\.log$/u);
    const content = await readFile(join(dir, files[0] ?? ""), "utf8");
    const entry = JSON.parse(content.trim()) as Record<string, unknown>;
    expect(entry).toMatchObject({ message: "started", password: REDACTED });
    expect(content).not.toContain("never");
  });
});

describe("flushTransport", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves at once for a transport without close()", async () => {
    await expect(
      flushTransport(new MemoryTransport())
    ).resolves.toBeUndefined();
  });

  it("waits for the transport's finish after close()", async () => {
    const transport = new MemoryTransport();
    const close = vi.fn(() => {
      setTimeout(() => transport.emit("finish"), 5);
    });
    transport.close = close;
    await flushTransport(transport);
    expect(close).toHaveBeenCalledOnce();
  });

  it("gives up after the timeout when the transport never finishes", async () => {
    vi.useFakeTimers();
    const transport = new MemoryTransport();
    transport.close = vi.fn();
    const flushed = vi.fn();
    const flushing = flushTransport(transport).then(flushed);

    await vi.advanceTimersByTimeAsync(FLUSH_TIMEOUT_MS - 1);
    expect(flushed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await flushing;
    expect(flushed).toHaveBeenCalledOnce();
  });
});
