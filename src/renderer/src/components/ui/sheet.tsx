import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils.ts";

import { Button } from "./button.tsx";

import type { ComponentProps } from "react";

/**
 * A side sheet (origin-ui 1.3.1): a modal panel that slides in from the
 * right, for the expense form (MASTERPLAN 4.6). Only the right side is
 * copied; the app uses no other.
 */
export function Sheet(props: SheetPrimitive.Root.Props): React.JSX.Element {
  return (
    <SheetPrimitive.Root
      data-slot="sheet"
      {...props}
    />
  );
}

/** Props of {@link SheetContent}. */
export type SheetContentProps = SheetPrimitive.Popup.Props & {
  /** The translated name of the corner close button. */
  readonly closeLabel: string;
};

/** The sheet's panel, with its backdrop and a close button. */
export function SheetContent({
  className,
  children,
  closeLabel,
  ...props
}: SheetContentProps): React.JSX.Element {
  return (
    <SheetPrimitive.Portal data-slot="sheet-portal">
      <SheetPrimitive.Backdrop
        data-slot="sheet-overlay"
        className="fixed inset-0 z-50 bg-black/50 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs"
      />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side="right"
        className={cn(
          "fixed inset-y-0 right-0 z-50 flex h-full w-3/4 flex-col gap-4 border-l bg-background bg-clip-padding text-sm shadow-xl transition duration-350 ease-in-out outline-none data-ending-style:translate-x-10 data-ending-style:opacity-0 data-starting-style:translate-x-10 data-starting-style:opacity-0 sm:max-w-sm",
          className
        )}
        {...props}
      >
        {children}
        <SheetPrimitive.Close
          data-slot="sheet-close"
          aria-label={closeLabel}
          render={
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-3 right-3"
            />
          }
        >
          <XIcon aria-hidden="true" />
        </SheetPrimitive.Close>
      </SheetPrimitive.Popup>
    </SheetPrimitive.Portal>
  );
}

/** The title and description block of {@link SheetContent}. */
export function SheetHeader({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 p-4 pr-12", className)}
      {...props}
    />
  );
}

/** The buttons at the bottom of {@link SheetContent}. */
export function SheetFooter({
  className,
  ...props
}: ComponentProps<"div">): React.JSX.Element {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex flex-col gap-2 p-4", className)}
      {...props}
    />
  );
}

/** The title of {@link SheetContent}. */
export function SheetTitle({
  className,
  ...props
}: SheetPrimitive.Title.Props): React.JSX.Element {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "font-heading text-base font-medium text-foreground",
        className
      )}
      {...props}
    />
  );
}

/** The description of {@link SheetContent}. */
export function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props): React.JSX.Element {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** A button that closes the sheet; render it as a {@link Button}. */
export function SheetClose(
  props: SheetPrimitive.Close.Props
): React.JSX.Element {
  return (
    <SheetPrimitive.Close
      data-slot="sheet-close"
      {...props}
    />
  );
}
