import { describe, expect, it, vi } from "vitest";

import { releasePageUrl, updatePolicy } from "./policy.ts";
import { startUpdater } from "./updater.ts";

import type { ILogger } from "../lib/logger.ts";
import type { IUpdatePolicyInput } from "./policy.ts";
import type {
  IStartUpdaterDeps,
  IUpdateInfoLike,
  IUpdatePrompt,
  IUpdater,
} from "./updater.ts";

describe("updatePolicy", () => {
  const base: IUpdatePolicyInput = {
    appEnv: "production",
    platform: "win32",
    isPackaged: true,
    isAppImage: false,
    updateCheck: true,
  };

  it("installs on Windows and from an AppImage, notifies elsewhere", () => {
    expect(updatePolicy(base).mode).toBe("auto");
    expect(
      updatePolicy({ ...base, platform: "linux", isAppImage: true }).mode
    ).toBe("auto");
    expect(updatePolicy({ ...base, platform: "linux" }).mode).toBe("notify");
    expect(updatePolicy({ ...base, platform: "darwin" }).mode).toBe("notify");
  });

  it("follows stable releases in production and rc in staging", () => {
    expect(updatePolicy(base)).toEqual({
      mode: "auto",
      channel: "latest",
      allowPrerelease: false,
    });
    expect(updatePolicy({ ...base, appEnv: "staging" })).toEqual({
      mode: "auto",
      channel: "rc",
      allowPrerelease: true,
    });
  });

  it.each([
    { isPackaged: false },
    { updateCheck: false },
    { appEnv: "local" },
    { appEnv: "preview" },
    { appEnv: "development" },
  ] as const)("never checks with %j", (change) => {
    expect(updatePolicy({ ...base, ...change }).mode).toBe("off");
  });
});

describe("releasePageUrl", () => {
  it("links to the release of a published version", () => {
    expect(releasePageUrl("1.2.3")).toBe(
      "https://github.com/M-oliveda/spendfold_desktop/releases/tag/v1.2.3"
    );
    expect(releasePageUrl("0.1.0-rc.2")).toMatch(/\/tag\/v0\.1\.0-rc\.2$/);
  });

  it.each(["", "v1.2.3", "1.2", "1.2.3/../../evil", "1.2.3?x=1"])(
    "refuses the version %j",
    (version) => {
      expect(releasePageUrl(version)).toBeUndefined();
    }
  );
});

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

interface IFakeUpdater extends IUpdater {
  emit: (event: string, value: unknown) => void;
}

function fakeUpdater(check: () => Promise<unknown>): IFakeUpdater {
  const listeners = new Map<string, (value: never) => void>();
  return {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    allowPrerelease: false,
    channel: null,
    logger: "electron-updater's own",
    on: (event: string, listener: (value: never) => void) => {
      listeners.set(event, listener);
    },
    checkForUpdates: vi.fn(check),
    quitAndInstall: vi.fn(),
    emit: (event, value) => {
      (listeners.get(event) as ((value: unknown) => void) | undefined)?.(value);
    },
  };
}

function setup(
  mode: "off" | "auto" | "notify",
  answer: number,
  overrides: Partial<IStartUpdaterDeps> = {}
): {
  deps: IStartUpdaterDeps;
  updater: IFakeUpdater;
  prompts: IUpdatePrompt[];
} {
  const prompts: IUpdatePrompt[] = [];
  const updater = fakeUpdater(() => Promise.resolve(null));
  const deps: IStartUpdaterDeps = {
    getUpdater: vi.fn(() => updater),
    policy: { mode, channel: "rc", allowPrerelease: true },
    ask: (prompt) => {
      prompts.push(prompt);
      return Promise.resolve(answer);
    },
    openExternal: vi.fn(() => Promise.resolve()),
    t: (key, values) =>
      values === undefined ? key : `${key} ${JSON.stringify(values)}`,
    logger: fakeLogger(),
    ...overrides,
  };
  return { deps, updater, prompts };
}

const INFO: IUpdateInfoLike = { version: "0.1.0-rc.2" };

/** Lets the prompt promises and their `then` callbacks run. */
async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("startUpdater", () => {
  it("does nothing when the policy is off", async () => {
    const { deps, updater } = setup("off", 0);
    await startUpdater(deps);
    expect(deps.getUpdater).not.toHaveBeenCalled();
    expect(updater.checkForUpdates).not.toHaveBeenCalled();
    expect(updater.logger).toBe("electron-updater's own");
    expect(deps.logger.info).toHaveBeenCalledWith("update check off");
  });

  it("configures the updater from the policy and checks once", async () => {
    const { deps, updater } = setup("auto", 0);
    await startUpdater(deps);
    expect(updater).toMatchObject({
      logger: null,
      autoDownload: true,
      autoInstallOnAppQuit: false,
      allowPrerelease: true,
      channel: "rc",
    });
    expect(updater.checkForUpdates).toHaveBeenCalledOnce();
  });

  it("installs now when the user restarts", async () => {
    const { deps, updater, prompts } = setup("auto", 0);
    await startUpdater(deps);
    updater.emit("update-available", INFO);
    updater.emit("update-downloaded", INFO);
    await settle();

    expect(prompts).toEqual([
      {
        message: 'updater.downloaded.message {"version":"0.1.0-rc.2"}',
        detail: "updater.downloaded.detail",
        buttons: ["updater.downloaded.restart", "updater.downloaded.onQuit"],
      },
    ]);
    expect(updater.quitAndInstall).toHaveBeenCalledOnce();
  });

  it("installs on quit when the user prefers", async () => {
    const { deps, updater } = setup("auto", 1);
    await startUpdater(deps);
    updater.emit("update-downloaded", INFO);
    await settle();
    expect(updater.quitAndInstall).not.toHaveBeenCalled();
    expect(updater.autoInstallOnAppQuit).toBe(true);
  });

  it("only notifies, and opens the release page on request", async () => {
    const { deps, updater, prompts } = setup("notify", 0);
    await startUpdater(deps);
    expect(updater.autoDownload).toBe(false);
    updater.emit("update-available", INFO);
    await settle();

    expect(prompts[0]?.buttons).toEqual([
      "updater.available.open",
      "updater.later",
    ]);
    expect(deps.openExternal).toHaveBeenCalledWith(
      "https://github.com/M-oliveda/spendfold_desktop/releases/tag/v0.1.0-rc.2"
    );
  });

  it("opens nothing when the user chooses later", async () => {
    const { deps, updater } = setup("notify", 1);
    await startUpdater(deps);
    updater.emit("update-available", INFO);
    await settle();
    expect(deps.openExternal).not.toHaveBeenCalled();
  });

  it("logs a release page that does not open", async () => {
    const error = new Error("no browser");
    const { deps, updater } = setup("notify", 0, {
      openExternal: () => Promise.reject(error),
    });
    await startUpdater(deps);
    updater.emit("update-available", INFO);
    await settle();
    expect(deps.logger.warn).toHaveBeenCalledWith(
      "could not open the release page",
      { error }
    );
  });

  it("ignores a version it would not link to", async () => {
    const { deps, updater, prompts } = setup("notify", 0);
    await startUpdater(deps);
    updater.emit("update-available", { version: "../evil" });
    await settle();
    expect(prompts).toEqual([]);
    expect(deps.logger.warn).toHaveBeenCalledWith(
      "update has an unexpected version",
      { version: "../evil" }
    );
  });

  it("logs failures and never throws", async () => {
    const error = new Error("offline");
    const { deps } = setup("auto", 0);
    const updater = fakeUpdater(() => Promise.reject(error));
    await expect(
      startUpdater({ ...deps, getUpdater: () => updater })
    ).resolves.toBeUndefined();
    updater.emit("error", error);
    expect(deps.logger.warn).toHaveBeenCalledWith("update check failed", {
      error,
    });
  });
});
