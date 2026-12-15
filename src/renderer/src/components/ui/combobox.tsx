import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils.ts";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "./input-group.tsx";

// origin-ui 1.3.1 `combobox`, on Base UI's Combobox: the parts the class
// picker uses (input, grouped list, empty state). Chips and separators are
// not copied (Phase 4 decision: only the components the app needs).

/** The combobox root (Base UI's `Combobox.Root`). */
export const Combobox = ComboboxPrimitive.Root;

/** Props of {@link ComboboxInput}. */
export type ComboboxInputProps = Omit<
  ComboboxPrimitive.Input.Props,
  "className"
> & {
  /** Classes of the input group around the input. */
  readonly className?: string;
  /** The translated name of the button that opens the list. */
  readonly triggerLabel: string;
  /** The translated name of the clear button; no clear button without it. */
  readonly clearLabel?: string | undefined;
};

/** The text input, with a button that opens the list and an optional clear. */
export function ComboboxInput({
  className,
  disabled = false,
  triggerLabel,
  clearLabel,
  ...props
}: ComboboxInputProps): React.JSX.Element {
  return (
    <InputGroup className={className}>
      <ComboboxPrimitive.Input
        render={<InputGroupInput disabled={disabled} />}
        {...props}
      />
      <InputGroupAddon align="inline-end">
        {clearLabel === undefined ? null : (
          <ComboboxPrimitive.Clear
            data-slot="combobox-clear"
            aria-label={clearLabel}
            disabled={disabled}
            render={<InputGroupButton size="icon-sm" />}
          >
            <XIcon
              aria-hidden="true"
              className="pointer-events-none"
            />
          </ComboboxPrimitive.Clear>
        )}
        <ComboboxPrimitive.Trigger
          data-slot="combobox-trigger"
          aria-label={triggerLabel}
          disabled={disabled}
          render={<InputGroupButton size="icon-sm" />}
        >
          <ChevronDownIcon
            aria-hidden="true"
            className="pointer-events-none size-4 text-muted-foreground"
          />
        </ComboboxPrimitive.Trigger>
      </InputGroupAddon>
    </InputGroup>
  );
}

/** The popup, sized to the input. */
export function ComboboxContent({
  className,
  ...props
}: ComboboxPrimitive.Popup.Props): React.JSX.Element {
  return (
    <ComboboxPrimitive.Portal>
      <ComboboxPrimitive.Positioner
        side="bottom"
        sideOffset={6}
        align="start"
        className="isolate z-50"
      >
        <ComboboxPrimitive.Popup
          data-slot="combobox-content"
          className={cn(
            "group/combobox-content relative max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+--spacing(7))] origin-(--transform-origin) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className
          )}
          {...props}
        />
      </ComboboxPrimitive.Positioner>
    </ComboboxPrimitive.Portal>
  );
}

/** The scrolling list of items or groups. */
export function ComboboxList({
  className,
  ...props
}: ComboboxPrimitive.List.Props): React.JSX.Element {
  return (
    <ComboboxPrimitive.List
      data-slot="combobox-list"
      className={cn(
        "no-scrollbar max-h-[min(calc(--spacing(72)---spacing(9)),calc(var(--available-height)---spacing(9)))] scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0",
        className
      )}
      {...props}
    />
  );
}

/** One choice, with a check when selected. */
export function ComboboxItem({
  className,
  children,
  ...props
}: ComboboxPrimitive.Item.Props): React.JSX.Element {
  return (
    <ComboboxPrimitive.Item
      data-slot="combobox-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxPrimitive.ItemIndicator
        render={
          <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center" />
        }
      >
        <CheckIcon
          aria-hidden="true"
          className="pointer-events-none size-4"
        />
      </ComboboxPrimitive.ItemIndicator>
    </ComboboxPrimitive.Item>
  );
}

/** A group of items under a {@link ComboboxLabel}. */
export function ComboboxGroup(
  props: ComboboxPrimitive.Group.Props
): React.JSX.Element {
  return (
    <ComboboxPrimitive.Group
      data-slot="combobox-group"
      {...props}
    />
  );
}

/** A group's heading. */
export function ComboboxLabel({
  className,
  ...props
}: ComboboxPrimitive.GroupLabel.Props): React.JSX.Element {
  return (
    <ComboboxPrimitive.GroupLabel
      data-slot="combobox-label"
      className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}

/** Renders a group's items. */
export const ComboboxCollection = ComboboxPrimitive.Collection;

/** Shown when nothing matches the typed text. */
export function ComboboxEmpty({
  className,
  ...props
}: ComboboxPrimitive.Empty.Props): React.JSX.Element {
  return (
    <ComboboxPrimitive.Empty
      data-slot="combobox-empty"
      className={cn(
        "hidden w-full justify-center py-2 text-center text-sm text-muted-foreground group-data-empty/combobox-content:flex",
        className
      )}
      {...props}
    />
  );
}
