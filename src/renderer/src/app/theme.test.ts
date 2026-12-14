import { describe, expect, it } from "vitest";

import { PREFERENCES_QUERY_KEY } from "@/app/preferences.ts";
import { createQueryClient } from "@/lib/query-client.ts";
import { stubColorScheme, TEST_PREFERENCES } from "@/test/fake-api.ts";

import { isDarkTheme, syncThemeClass } from "./theme.ts";

describe("isDarkTheme", () => {
  it("fixes light and dark and lets system follow the OS", () => {
    expect(isDarkTheme("dark", false)).toBe(true);
    expect(isDarkTheme("light", true)).toBe(false);
    expect(isDarkTheme("system", true)).toBe(true);
    expect(isDarkTheme("system", false)).toBe(false);
  });
});

describe("syncThemeClass", () => {
  it("follows the saved theme and the OS until stopped", () => {
    const setSystemDark = stubColorScheme(false);
    const queryClient = createQueryClient();
    const root = document.createElement("html");
    const stop = syncThemeClass(queryClient, root);
    expect(root).not.toHaveClass("dark");

    setSystemDark(true);
    expect(root).toHaveClass("dark");

    queryClient.setQueryData(PREFERENCES_QUERY_KEY, {
      ...TEST_PREFERENCES,
      theme: "light",
    });
    expect(root).not.toHaveClass("dark");

    queryClient.setQueryData(PREFERENCES_QUERY_KEY, {
      ...TEST_PREFERENCES,
      theme: "dark",
    });
    expect(root).toHaveClass("dark");

    stop();
    queryClient.setQueryData(PREFERENCES_QUERY_KEY, {
      ...TEST_PREFERENCES,
      theme: "light",
    });
    expect(root).toHaveClass("dark");
  });

  it("uses <html> by default", () => {
    stubColorScheme(true);
    const stop = syncThemeClass(createQueryClient());
    expect(document.documentElement).toHaveClass("dark");
    stop();
    document.documentElement.classList.remove("dark");
  });
});
