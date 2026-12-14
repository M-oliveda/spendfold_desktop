import { describe, expect, it } from "vitest";

import { createAppHandlers } from "./handlers.ts";
import { createAppService } from "./service.ts";

import type { ICallContext } from "../../ipc/router.ts";
import type { IAppServiceDeps } from "./service.ts";

const DEPS: IAppServiceDeps = {
  version: "0.1.0",
  appEnv: "development",
  platform: "win32",
  savedLanguage: () => undefined,
  preferredLanguages: () => ["pt-BR", "en-US"],
  regionalLocale: () => "pt-BR",
};

describe("createAppService", () => {
  it("reports the app and uses the OS language until one is saved", () => {
    expect(createAppService(DEPS).getInfo()).toStrictEqual({
      version: "0.1.0",
      env: "development",
      platform: "win32",
      language: "pt",
      regionalLocale: "pt-BR",
    });
  });

  it("prefers the saved language", () => {
    const service = createAppService({ ...DEPS, savedLanguage: () => "fr" });
    expect(service.getInfo().language).toBe("fr");
  });

  it("reads the preferences on every call, so a change applies at once", () => {
    const store: { saved?: "es" } = {};
    const service = createAppService({
      ...DEPS,
      savedLanguage: () => store.saved,
    });
    expect(service.getInfo().language).toBe("pt");
    store.saved = "es";
    expect(service.getInfo().language).toBe("es");
  });
});

describe("regional locale", () => {
  it("cleans a POSIX locale and falls back to the UI language", () => {
    const info = (raw: string): string =>
      createAppService({ ...DEPS, regionalLocale: () => raw }).getInfo()
        .regionalLocale;
    expect(info("en-US@posix")).toBe("en-US");
    expect(info("C")).toBe("pt");
  });
});

describe("createAppHandlers", () => {
  it("serves app:getInfo from the service", async () => {
    const handlers = createAppHandlers(createAppService(DEPS));
    const context = {} as ICallContext;
    await expect(
      Promise.resolve(handlers["app:getInfo"](undefined, context))
    ).resolves.toMatchObject({ version: "0.1.0" });
  });
});
