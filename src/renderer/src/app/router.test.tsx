import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { renderApp } from "@/test/render-app.tsx";

describe("createAppRouter", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("opens the dashboard in the shell", async () => {
    renderApp("/");
    expect(
      await screen.findByRole("heading", { name: "Dashboard" })
    ).toBeInTheDocument();
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(trail).getByText("Dashboard")).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "data-active"
    );
  });

  it("navigates from the sidebar to About", async () => {
    const user = userEvent.setup();
    renderApp("/");
    await user.click(await screen.findByRole("link", { name: "About" }));
    expect(
      await screen.findByRole("heading", { name: "Spendfold" })
    ).toBeInTheDocument();
    expect(screen.getByText("Version 0.1.0")).toBeInTheDocument();
    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(trail).getByText("About")).toBeInTheDocument();
  });

  it("shows a not-found screen with a way back", async () => {
    const user = userEvent.setup();
    renderApp("/nowhere");
    expect(
      await screen.findByRole("heading", { name: "Page not found" })
    ).toBeInTheDocument();
    await user.click(screen.getByRole("link", { name: "Go to the dashboard" }));
    expect(
      await screen.findByRole("heading", { name: "Dashboard" })
    ).toBeInTheDocument();
  });

  it("moves focus to the main content from the skip link", async () => {
    const user = userEvent.setup();
    renderApp("/");
    await user.click(
      await screen.findByRole("link", { name: "Skip to content" })
    );
    await waitFor(() => {
      expect(screen.getByRole("main")).toHaveFocus();
    });
  });
});
