import { act, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TOAST_MANAGER } from "@/components/ui/toast.tsx";
import { createRendererI18n } from "@/i18n/index.ts";
import { createQueryClient } from "@/lib/query-client.ts";
import {
  stubSpendfold,
  TEST_APP_INFO,
  TEST_PREFERENCES,
} from "@/test/fake-api.ts";
import { renderWithProviders } from "@/test/render-app.tsx";

import {
  applyPreferences,
  fetchPreferences,
  PREFERENCES_QUERY_KEY,
  usePreferences,
  useUpdatePreferences,
} from "./preferences.ts";
import { APP_INFO_QUERY_KEY } from "./use-app-info.ts";

/** The visible toast; Base UI also repeats its text in a live region. */
function toastElement(): Element | null {
  return document.querySelector('[data-slot="toast"]');
}

afterEach(() => {
  TOAST_MANAGER.close();
  document.documentElement.lang = "";
});

describe("fetchPreferences", () => {
  it("reads the preferences from main", async () => {
    stubSpendfold();
    await expect(fetchPreferences()).resolves.toStrictEqual(TEST_PREFERENCES);
  });
});

describe("applyPreferences", () => {
  it("updates the cache, the language and <html lang>", async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(APP_INFO_QUERY_KEY, TEST_APP_INFO);
    const i18n = createRendererI18n("en");
    const next = { ...TEST_PREFERENCES, language: "fr" } as const;

    applyPreferences(queryClient, i18n, next);

    expect(queryClient.getQueryData(PREFERENCES_QUERY_KEY)).toStrictEqual(next);
    expect(queryClient.getQueryData(APP_INFO_QUERY_KEY)).toMatchObject({
      language: "fr",
    });
    expect(document.documentElement.lang).toBe("fr");
    await waitFor(() => {
      expect(i18n.language).toBe("fr");
    });
  });

  it("leaves a missing app info alone and keeps an unchanged language", () => {
    const queryClient = createQueryClient();
    const i18n = createRendererI18n("en");
    const changeLanguage = vi.spyOn(i18n, "changeLanguage");

    applyPreferences(queryClient, i18n, TEST_PREFERENCES);

    expect(queryClient.getQueryData(APP_INFO_QUERY_KEY)).toBeUndefined();
    expect(changeLanguage).not.toHaveBeenCalled();
  });
});

describe("usePreferences and useUpdatePreferences", () => {
  function Probe(): React.JSX.Element {
    const { data } = usePreferences();
    const update = useUpdatePreferences();
    return (
      <button
        type="button"
        onClick={() => {
          update.mutate({ theme: "dark" });
        }}
      >
        {data?.theme}
      </button>
    );
  }

  it("saves a change and shows it", async () => {
    const { fake } = renderWithProviders(<Probe />);
    const button = screen.getByRole("button", { name: "system" });
    act(() => {
      button.click();
    });
    expect(await screen.findByRole("button", { name: "dark" })).toBeVisible();
    expect(fake.api.preferences.update).toHaveBeenCalledWith({
      theme: "dark",
    });
  });

  it("shows a translated error toast when main refuses", async () => {
    const fake = stubSpendfold();
    vi.mocked(fake.api.preferences.update).mockResolvedValue({
      ok: false,
      error: { code: "SPF-2001" },
    });
    renderWithProviders(<Probe />, fake);
    act(() => {
      screen.getByRole("button").click();
    });
    await waitFor(() => {
      expect(toastElement()).toHaveTextContent(
        "The preference could not be saved"
      );
    });
    expect(toastElement()).toHaveTextContent(
      "Some fields are not valid. Check them and try again."
    );
  });

  it("falls back to the unexpected-error message for other failures", async () => {
    const fake = stubSpendfold();
    vi.mocked(fake.api.preferences.update).mockRejectedValue(new Error("gone"));
    renderWithProviders(<Probe />, fake);
    act(() => {
      screen.getByRole("button").click();
    });
    await waitFor(() => {
      expect(toastElement()).toHaveTextContent(
        /Something unexpected went wrong/u
      );
    });
  });

  it("follows changes made by the native menu", async () => {
    const { fake } = renderWithProviders(<Probe />);
    act(() => {
      fake.emitPreferences({ ...TEST_PREFERENCES, theme: "light" });
    });
    expect(await screen.findByRole("button", { name: "light" })).toBeVisible();
  });

  it("stops listening when unmounted", () => {
    const fake = stubSpendfold();
    const { unmount } = renderWithProviders(<Probe />, fake);
    unmount();
    expect(() => {
      fake.emitPreferences(TEST_PREFERENCES);
    }).not.toThrow();
  });
});
