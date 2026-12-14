import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { createMemoryRouter, Link } from "react-router";
import { RouterProvider } from "react-router/dom";
import { afterEach, describe, expect, it } from "vitest";

import { AboutPage } from "@/features/help/about-page.tsx";
import { useUiStore } from "@/stores/ui.ts";
import {
  stubSpendfold,
  TEST_APP_INFO,
  TEST_PREFERENCES,
} from "@/test/fake-api.ts";
import { renderApp, renderWithProviders } from "@/test/render-app.tsx";

import { AppBreadcrumbs } from "./app-breadcrumbs.tsx";
import { UnsavedChangesGuard } from "./unsaved-changes-guard.tsx";

afterEach(() => {
  window.location.hash = "";
  act(() => {
    useUiStore.getState().setCommandPaletteOpen(false);
  });
});

function sidebar(): HTMLElement {
  const element = document.querySelector<HTMLElement>('[data-slot="sidebar"]');
  if (element === null) {
    throw new Error("No sidebar");
  }
  return element;
}

describe("AppHeader and CommandPalette", () => {
  it("opens the palette from the header and goes to a screen", async () => {
    const user = userEvent.setup();
    renderApp("/");
    await user.click(
      await screen.findByRole("button", { name: /Search commands/u })
    );
    const palette = await screen.findByRole("dialog", {
      name: "Command palette",
    });
    await user.type(
      within(palette).getByRole("combobox", { name: "Command palette" }),
      "abo"
    );
    await user.click(within(palette).getByRole("option", { name: "About" }));
    expect(
      await screen.findByRole("heading", { name: "Spendfold" })
    ).toBeInTheDocument();
    expect(useUiStore.getState().commandPaletteOpen).toBe(false);
  });

  it("shows the shortcut for the platform", async () => {
    renderApp("/");
    expect(
      await screen.findByRole("button", { name: /Search commands/u })
    ).toHaveTextContent("Ctrl+K");
  });

  it("says when nothing matches", async () => {
    const user = userEvent.setup();
    renderApp("/");
    act(() => {
      useUiStore.getState().setCommandPaletteOpen(true);
    });
    const palette = await screen.findByRole("dialog");
    await user.type(within(palette).getByRole("combobox"), "zzzz");
    expect(within(palette).getByText("No results found.")).toBeVisible();
  });

  it("switches theme and language and toggles the sidebar", async () => {
    const user = userEvent.setup();
    const { fake } = renderApp("/");
    await screen.findByRole("heading", { name: "Dashboard" });

    const run = async (label: string | RegExp): Promise<void> => {
      act(() => {
        useUiStore.getState().setCommandPaletteOpen(true);
      });
      const palette = await screen.findByRole("dialog");
      await user.click(within(palette).getByRole("option", { name: label }));
    };

    await run("Theme: Dark");
    expect(fake.api.preferences.update).toHaveBeenLastCalledWith({
      theme: "dark",
    });
    await run(/^Toggle Sidebar/u);
    expect(fake.api.preferences.update).toHaveBeenLastCalledWith({
      sidebarCollapsed: true,
    });
    await run("Français");
    expect(
      await screen.findByRole("heading", { name: "Tableau de bord" })
    ).toBeInTheDocument();
  });

  it("leaves out the shortcuts while the app info is unknown", async () => {
    renderApp("/", stubSpendfold(), { cacheAppInfo: false });
    expect(
      await screen.findByRole("button", { name: /Search commands/u })
    ).not.toHaveTextContent("Ctrl+K");
    act(() => {
      useUiStore.getState().setCommandPaletteOpen(true);
    });
    const palette = await screen.findByRole("dialog");
    expect(
      within(palette).getByRole("option", { name: "Toggle Sidebar" })
    ).not.toHaveTextContent("Ctrl+B");
  });
});

describe("PreferencesMenu", () => {
  it("saves the theme and language chosen in the header", async () => {
    const user = userEvent.setup();
    const { fake } = renderApp("/");
    const trigger = await screen.findByRole("button", {
      name: "Theme and language",
    });

    await user.click(trigger);
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Light" })
    );
    await waitFor(() => {
      expect(fake.api.preferences.update).toHaveBeenLastCalledWith({
        theme: "light",
      });
    });
    // Radio items keep the menu open, so the language is chosen right away.
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Português" })
    );
    expect(
      await screen.findByRole("heading", { name: "Painel" })
    ).toBeInTheDocument();
  });

  it("marks the current choices", async () => {
    const user = userEvent.setup();
    renderApp(
      "/",
      stubSpendfold({
        preferences: { ...TEST_PREFERENCES, theme: "dark" },
      })
    );
    await user.click(
      await screen.findByRole("button", { name: "Theme and language" })
    );
    expect(
      await screen.findByRole("menuitemradio", { name: "Dark" })
    ).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("menuitemradio", { name: "English" })
    ).toHaveAttribute("aria-checked", "true");
  });
});

describe("menu commands", () => {
  it("opens the palette, toggles the sidebar and navigates", async () => {
    const { fake } = renderApp("/");
    await screen.findByRole("heading", { name: "Dashboard" });

    act(() => {
      fake.emitMenuCommand({ command: "openCommandPalette" });
    });
    expect(await screen.findByRole("dialog")).toBeVisible();
    act(() => {
      useUiStore.getState().setCommandPaletteOpen(false);
    });

    act(() => {
      fake.emitMenuCommand({ command: "toggleSidebar" });
    });
    await waitFor(() => {
      expect(sidebar()).toHaveAttribute("data-state", "collapsed");
    });

    act(() => {
      fake.emitMenuCommand({ command: "navigate", route: "about" });
    });
    expect(
      await screen.findByRole("heading", { name: "Spendfold" })
    ).toBeInTheDocument();
  });
});

describe("AppSidebar", () => {
  it("collapses from the header button and restores a saved state", async () => {
    const user = userEvent.setup();
    const { fake } = renderApp(
      "/",
      stubSpendfold({
        preferences: { ...TEST_PREFERENCES, sidebarCollapsed: true },
      })
    );
    const toggle = await screen.findByRole("button", {
      name: "Toggle Sidebar",
    });
    expect(sidebar()).toHaveAttribute("data-state", "collapsed");

    await user.click(toggle);
    await waitFor(() => {
      expect(sidebar()).toHaveAttribute("data-state", "expanded");
    });
    expect(fake.api.preferences.update).toHaveBeenCalledWith({
      sidebarCollapsed: false,
    });
  });

  it("uses the app info for the version shown on About", async () => {
    renderApp(
      "/help/about",
      stubSpendfold({
        appInfo: { ...TEST_APP_INFO, version: "2.3.4" },
      })
    );
    expect(await screen.findByText(/Version/u)).toBeInTheDocument();
  });
});

describe("UnsavedChangesGuard", () => {
  function Form(): React.JSX.Element {
    const [dirty, setDirty] = useState(true);
    return (
      <>
        <UnsavedChangesGuard when={dirty} />
        <Link to="/other">Leave</Link>
        <button
          type="button"
          onClick={() => {
            setDirty(false);
          }}
        >
          Save
        </button>
      </>
    );
  }

  function renderForm() {
    const router = createMemoryRouter([
      { path: "/", element: <Form /> },
      { path: "/other", element: <p>Other screen</p> },
    ]);
    renderWithProviders(<RouterProvider router={router} />);
  }

  it("asks before leaving and stays when told to", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("link", { name: "Leave" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "You have unsaved changes",
    });
    await user.click(within(dialog).getByRole("button", { name: "Stay" }));
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Leave" })).toBeInTheDocument();
  });

  it("leaves without saving when confirmed", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("link", { name: "Leave" }));
    await user.click(
      await screen.findByRole("button", { name: "Leave without saving" })
    );
    expect(await screen.findByText("Other screen")).toBeInTheDocument();
  });

  it("holds closing the window only while there are changes", async () => {
    const user = userEvent.setup();
    renderForm();
    const dirtyEvent = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);

    await user.click(screen.getByRole("button", { name: "Save" }));
    const cleanEvent = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);

    await user.click(screen.getByRole("link", { name: "Leave" }));
    expect(await screen.findByText("Other screen")).toBeInTheDocument();
  });
});

describe("AppBreadcrumbs", () => {
  it("links every step but the last and skips routes without a crumb", async () => {
    const router = createMemoryRouter(
      [
        {
          path: "/",
          handle: { crumb: "dashboard" },
          children: [
            {
              path: "help",
              handle: { other: true },
              children: [
                {
                  path: "about",
                  handle: { crumb: "about" },
                  element: <AppBreadcrumbs />,
                },
              ],
            },
          ],
        },
      ],
      { initialEntries: ["/help/about"] }
    );
    renderWithProviders(<RouterProvider router={router} />);
    const trail = await screen.findByRole("navigation", { name: "Breadcrumb" });
    expect(
      within(trail).getByRole("link", { name: "Dashboard" })
    ).toHaveAttribute("href", "/");
    expect(within(trail).getByText("About")).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(within(trail).getAllByRole("listitem")).toHaveLength(2);
  });
});

describe("AboutPage", () => {
  it("leaves out the version until the app info arrives", () => {
    renderWithProviders(<AboutPage />, stubSpendfold(), {
      cacheAppInfo: false,
    });
    expect(screen.queryByText(/Version/u)).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Source code on GitHub/u })
    ).toHaveAttribute("target", "_blank");
  });
});
