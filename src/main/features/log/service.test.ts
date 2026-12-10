import { describe, expect, it, vi } from "vitest";

import { createLogHandlers } from "./handlers.ts";
import { createLogService, LOG_BURST } from "./service.ts";

import type { ICallContext } from "../../ipc/router.ts";
import type { ILogger } from "../../lib/logger.ts";

function fakeLogger(): ILogger {
  const logger: ILogger = {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    child: () => logger,
  };
  return logger;
}

function manualClock(): { now: () => Date; advance: (ms: number) => void } {
  let time = 0;
  return {
    now: () => new Date(time),
    advance: (ms) => {
      time += ms;
    },
  };
}

describe("createLogService", () => {
  it("writes at the entry's level, tagged as coming from the renderer", () => {
    const logger = fakeLogger();
    const service = createLogService({ logger, clock: manualClock() });

    expect(
      service.write({ level: "warn", message: "slow", context: { ms: 900 } })
    ).toStrictEqual({ accepted: true });
    service.write({ level: "debug", message: "detail" });

    expect(logger.warn).toHaveBeenCalledWith("slow", {
      source: "renderer",
      context: { ms: 900 },
    });
    expect(logger.debug).toHaveBeenCalledWith("detail", { source: "renderer" });
  });

  it("keeps a burst, then drops entries until tokens refill", () => {
    const logger = fakeLogger();
    const clock = manualClock();
    const service = createLogService({
      logger,
      clock,
      ratePerSecond: 2,
      burst: 2,
    });
    const entry = { level: "info", message: "x" } as const;

    expect(service.write(entry).accepted).toBe(true);
    expect(service.write(entry).accepted).toBe(true);
    expect(service.write(entry).accepted).toBe(false);
    expect(service.write(entry).accepted).toBe(false);

    clock.advance(500);
    expect(service.write(entry).accepted).toBe(true);
    expect(logger.warn).toHaveBeenCalledWith("renderer log entries dropped", {
      count: 2,
    });
    expect(logger.info).toHaveBeenCalledTimes(3);
  });

  it("never stores more tokens than the burst", () => {
    const clock = manualClock();
    const service = createLogService({ logger: fakeLogger(), clock });
    clock.advance(60_000);
    const results = Array.from({ length: LOG_BURST + 1 }, () =>
      service.write({ level: "info", message: "x" })
    );
    expect(results.filter((result) => result.accepted)).toHaveLength(LOG_BURST);
  });
});

describe("createLogHandlers", () => {
  it("serves log:write from the service", async () => {
    const logger = fakeLogger();
    const handlers = createLogHandlers(
      createLogService({ logger, clock: manualClock() })
    );
    await expect(
      Promise.resolve(
        handlers["log:write"](
          { level: "error", message: "boom" },
          {} as ICallContext
        )
      )
    ).resolves.toStrictEqual({ accepted: true });
    expect(logger.error).toHaveBeenCalledOnce();
  });
});
