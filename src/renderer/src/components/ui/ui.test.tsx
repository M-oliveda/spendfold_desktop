import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
} from "./alert-dialog.tsx";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "./breadcrumb.tsx";
import { Button } from "./button.tsx";
import { Empty, EmptyMedia } from "./empty.tsx";
import { Kbd } from "./kbd.tsx";
import { Separator } from "./separator.tsx";
import {
  Sidebar,
  SidebarFooter,
  SidebarGroupLabel,
  SidebarMenuButton,
  SidebarProvider,
  useSidebar,
} from "./sidebar.tsx";
import { showToast, TOAST_MANAGER, ToastProvider } from "./toast.tsx";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip.tsx";

afterEach(() => {
  act(() => {
    TOAST_MANAGER.close();
  });
});

describe("Button", () => {
  it("renders the variant and size classes", () => {
    render(
      <Button
        variant="destructive"
        size="sm"
      >
        Delete
      </Button>
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button).toHaveClass("bg-destructive/10", "h-7");
  });
});

describe("Separator, Kbd and Empty", () => {
  it("render their slots", () => {
    render(
      <>
        <Separator orientation="vertical" />
        <Kbd>K</Kbd>
        <Empty>
          <EmptyMedia>icon</EmptyMedia>
        </Empty>
      </>
    );
    expect(document.querySelector('[data-slot="separator"]')).toHaveAttribute(
      "aria-orientation",
      "vertical"
    );
    expect(screen.getByText("K")).toHaveAttribute("data-slot", "kbd");
    expect(screen.getByText("icon")).toHaveAttribute("data-variant", "default");
  });
});

describe("Breadcrumb", () => {
  it("links earlier steps and accepts a custom separator", () => {
    render(
      <Breadcrumb aria-label="Trail">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#/help">Help</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
        </BreadcrumbList>
      </Breadcrumb>
    );
    expect(screen.getByRole("navigation", { name: "Trail" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Help" })).toHaveAttribute(
      "href",
      "#/help"
    );
    expect(screen.getByText("/")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Sidebar", () => {
  it("needs a provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    function Orphan(): null {
      useSidebar();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(
      "useSidebar must be used within a SidebarProvider."
    );
  });

  it("renders a fixed sidebar without collapsing", () => {
    render(
      <SidebarProvider
        open={false}
        onOpenChange={vi.fn()}
      >
        <Sidebar collapsible="none">
          <SidebarFooter>Footer</SidebarFooter>
        </Sidebar>
      </SidebarProvider>
    );
    expect(screen.getByText("Footer").parentElement).toHaveAttribute(
      "data-slot",
      "sidebar"
    );
  });

  it("renders the floating variant and plain menu buttons", () => {
    render(
      <SidebarProvider
        open
        onOpenChange={vi.fn()}
      >
        <Sidebar
          variant="floating"
          side="right"
        >
          <SidebarGroupLabel>Group</SidebarGroupLabel>
          <SidebarMenuButton isActive>Item</SidebarMenuButton>
        </Sidebar>
      </SidebarProvider>
    );
    expect(document.querySelector('[data-slot="sidebar"]')).toHaveAttribute(
      "data-variant",
      "floating"
    );
    expect(screen.getByRole("button", { name: "Item" })).toHaveAttribute(
      "data-active"
    );
    expect(screen.getByText("Group")).toHaveAttribute(
      "data-slot",
      "sidebar-group-label"
    );
  });
});

describe("Tooltip", () => {
  it("shows its content on focus", async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>Info</TooltipTrigger>
          <TooltipContent>More about this</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
    await user.tab();
    expect(await screen.findByText("More about this")).toBeInTheDocument();
  });
});

describe("AlertDialog", () => {
  it("renders the small size", () => {
    render(
      <AlertDialog open>
        <AlertDialogContent size="sm">
          <AlertDialogTitle>Sure?</AlertDialogTitle>
        </AlertDialogContent>
      </AlertDialog>
    );
    expect(screen.getByRole("alertdialog", { name: "Sure?" })).toHaveAttribute(
      "data-size",
      "sm"
    );
  });
});

describe("Toast", () => {
  function toasts(): Element[] {
    return [...document.querySelectorAll('[data-slot="toast"]')];
  }

  it("shows each kind with its icon and closes on request", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider
        closeLabel="Dismiss"
        regionLabel="Alerts"
      >
        <p>App</p>
      </ToastProvider>
    );
    act(() => {
      showToast({ title: "Saved", type: "success" });
      showToast({ title: "Failed", description: "Try again", type: "error" });
      showToast({ title: "Note" });
    });
    await waitFor(() => {
      expect(toasts()).toHaveLength(3);
    });
    expect(screen.getByRole("region", { name: "Alerts" })).toBeVisible();
    const [note, failed, saved] = toasts();
    expect(saved?.querySelector(".text-success")).not.toBeNull();
    expect(failed?.querySelector(".text-destructive")).not.toBeNull();
    expect(failed).toHaveTextContent("Try again");
    expect(note?.querySelector(".text-muted-foreground")).not.toBeNull();

    // Base UI hides the close buttons from assistive tech until the stack
    // expands on hover or keyboard focus (ToastClose: !expanded && !hasFocus).
    const firstClose = note?.querySelector<HTMLElement>(
      'button[aria-label="Dismiss"]'
    );
    if (firstClose === null || firstClose === undefined) {
      throw new Error("No close button");
    }
    await user.click(firstClose);
    await waitFor(() => {
      expect(toasts()).toHaveLength(2);
    });
  });
});
