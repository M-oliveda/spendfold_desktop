import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AppProviders } from "@/app/providers.tsx";
import { APP_INFO_QUERY_KEY, useAppInfo } from "@/app/use-app-info.ts";
import { createRendererI18n } from "@/i18n/index.ts";
import { createFakeApi } from "@/test/fake-api.ts";

import { IpcError, unwrap } from "./ipc.ts";
import { createQueryClient } from "./query-client.ts";

import type { SpendfoldApi } from "@shared/ipc/api.ts";
import type { ReactNode } from "react";

const APP_INFO = {
  version: "0.1.0",
  env: "local",
  platform: "darwin",
  language: "fr",
  regionalLocale: "fr-CA",
} as const;

function stubApi(getInfo: SpendfoldApi["app"]["getInfo"]): void {
  const fake = createFakeApi();
  vi.stubGlobal("spendfold", { ...fake.api, app: { getInfo } });
}

describe("unwrap", () => {
  it("resolves with the data of an ok result", async () => {
    await expect(unwrap(Promise.resolve({ ok: true, data: 5 }))).resolves.toBe(
      5
    );
  });

  it("rejects with an IpcError that keeps the code and details", async () => {
    const error = await unwrap(
      Promise.resolve({
        ok: false,
        error: {
          code: "SPF-2001",
          params: { max: 3 },
          issues: [{ path: ["name"], code: "too_big" }],
        },
      } as const)
    ).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(IpcError);
    expect(error).toMatchObject({
      name: "IpcError",
      message: "SPF-2001",
      code: "SPF-2001",
      params: { max: 3 },
      issues: [{ path: ["name"], code: "too_big" }],
    });
  });
});

describe("createQueryClient", () => {
  it("does not retry or refetch on focus", () => {
    const options = createQueryClient().getDefaultOptions();
    expect(options.queries).toMatchObject({
      retry: false,
      refetchOnWindowFocus: false,
    });
    expect(options.mutations).toMatchObject({ retry: false });
  });
});

describe("useAppInfo", () => {
  function wrapper(queryClient = createQueryClient()) {
    return function Wrapper({ children }: { children: ReactNode }) {
      return (
        <AppProviders
          queryClient={queryClient}
          i18n={createRendererI18n("en")}
        >
          {children}
        </AppProviders>
      );
    };
  }

  it("fetches the app info through window.spendfold", async () => {
    const getInfo = vi.fn(() =>
      Promise.resolve({ ok: true as const, data: APP_INFO })
    );
    stubApi(getInfo);
    const { result } = renderHook(() => useAppInfo(), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current.data).toStrictEqual(APP_INFO);
    });
    expect(getInfo).toHaveBeenCalledOnce();
  });

  it("uses cached info without calling main again", () => {
    const getInfo = vi.fn();
    stubApi(getInfo);
    const queryClient = createQueryClient();
    queryClient.setQueryData(APP_INFO_QUERY_KEY, APP_INFO);
    const { result } = renderHook(() => useAppInfo(), {
      wrapper: wrapper(queryClient),
    });
    expect(result.current.data).toStrictEqual(APP_INFO);
    expect(getInfo).not.toHaveBeenCalled();
  });

  it("surfaces a failed call as an IpcError", async () => {
    stubApi(() =>
      Promise.resolve({
        ok: false as const,
        error: { code: "SPF-9001" as const },
      })
    );
    const { result } = renderHook(() => useAppInfo(), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current.error).toBeInstanceOf(IpcError);
    });
  });
});
