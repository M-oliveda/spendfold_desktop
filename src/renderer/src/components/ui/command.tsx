import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { SearchIcon } from "lucide-react";
import { useId } from "react";

import { cn } from "@/lib/utils.ts";

import { Kbd } from "./kbd.tsx";

import type { ReactNode } from "react";

/** One command of the palette. Texts are already translated. */
export interface ICommandItem {
  /** Unique across the palette. */
  readonly value: string;
  /** What the user reads and searches. */
  readonly label: string;
  readonly icon?: ReactNode;
  /** The shortcut shown next to the label, such as `⌘B`. */
  readonly shortcut?: string;
  readonly onSelect: () => void;
}

/** A titled group of commands. */
export interface ICommandGroup {
  /** The group's translated title; also its key. */
  readonly value: string;
  readonly items: readonly ICommandItem[];
}

/** Props of {@link CommandDialog}. Every text is translated by the caller. */
export interface ICommandDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly groups: readonly ICommandGroup[];
  /** The dialog's accessible name. */
  readonly title: string;
  readonly placeholder: string;
  /** Shown when nothing matches the search. */
  readonly emptyText: string;
  /** Explains Enter, for screen readers. */
  readonly hint: string;
  readonly className?: string;
}

/**
 * A searchable command palette in the origin-ui Command style, built on
 * Base UI's Dialog and Autocomplete as in Base UI's "Command palette"
 * example (`@base-ui/react` 1.9.0 docs). origin-ui's version uses `cmdk`,
 * which depends on `@radix-ui/*` packages that this project does not allow.
 * Arrow keys move, Enter runs the highlighted command and closes the dialog,
 * Escape closes it.
 */
export function CommandDialog({
  open,
  onOpenChange,
  groups,
  title,
  placeholder,
  emptyText,
  hint,
  className,
}: ICommandDialogProps): React.JSX.Element {
  const hintId = useId();

  function run(item: ICommandItem): void {
    onOpenChange(false);
    item.onSelect();
  }

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={onOpenChange}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 isolate z-50 bg-black/50 duration-100 supports-backdrop-filter:backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          data-slot="command-dialog"
          aria-label={title}
          className={cn(
            "fixed top-1/4 left-1/2 z-50 flex max-h-[min(32rem,calc(100dvh-8rem))] w-full max-w-lg -translate-x-1/2 flex-col overflow-hidden rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            className
          )}
        >
          <Autocomplete.Root
            open
            inline
            items={groups}
            autoHighlight="always"
            keepHighlight
          >
            <div className="p-1 pb-0">
              <Autocomplete.InputGroup className="flex h-9 items-center gap-2 rounded-lg bg-input/30 px-2 ring-ring/50 focus-within:ring-3">
                <SearchIcon
                  aria-hidden="true"
                  className="size-4 shrink-0 opacity-50"
                />
                <Autocomplete.Input
                  data-slot="command-input"
                  aria-label={title}
                  aria-describedby={hintId}
                  placeholder={placeholder}
                  className="w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
                />
              </Autocomplete.InputGroup>
            </div>
            <span
              id={hintId}
              className="sr-only"
            >
              {hint}
            </span>
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
              <Autocomplete.Empty className="empty:hidden">
                <p className="py-6 text-center text-sm">{emptyText}</p>
              </Autocomplete.Empty>
              <Autocomplete.List
                data-slot="command-list"
                className="scroll-py-1 outline-none"
              >
                {(group: ICommandGroup) => (
                  <Autocomplete.Group
                    key={group.value}
                    items={group.items}
                    data-slot="command-group"
                    className="overflow-hidden p-1 text-foreground"
                  >
                    <Autocomplete.GroupLabel className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                      {group.value}
                    </Autocomplete.GroupLabel>
                    <Autocomplete.Collection>
                      {(item: ICommandItem) => (
                        <Autocomplete.Item
                          key={item.value}
                          value={item}
                          data-slot="command-item"
                          onClick={() => {
                            run(item);
                          }}
                          className="relative flex cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-muted data-highlighted:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
                        >
                          {item.icon}
                          <span className="min-w-0 truncate">{item.label}</span>
                          {item.shortcut === undefined ? null : (
                            <Kbd className="ml-auto">{item.shortcut}</Kbd>
                          )}
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.Collection>
                  </Autocomplete.Group>
                )}
              </Autocomplete.List>
            </div>
          </Autocomplete.Root>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
