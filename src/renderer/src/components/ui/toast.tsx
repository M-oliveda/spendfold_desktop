import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { CircleCheckIcon, InfoIcon, OctagonXIcon, XIcon } from "lucide-react";

import { cn } from "@/lib/utils.ts";

import { Button } from "./button.tsx";

import type { ReactNode } from "react";

/** Kinds of toast; each has its own icon, so color never carries meaning. */
export const TOAST_TYPES = ["success", "error", "info"] as const;

/** A kind of toast. */
export type ToastType = (typeof TOAST_TYPES)[number];

/** What {@link showToast} shows. Texts are already translated. */
export interface IToastOptions {
  readonly title: string;
  readonly description?: string;
  readonly type?: ToastType;
  /** A link under the text, such as an error code's help entry. */
  readonly link?: IToastLink;
}

/** A link shown in a toast; `href` is a hash route, such as `#/help`. */
export interface IToastLink {
  readonly href: string;
  readonly label: string;
}

function isToastLink(value: unknown): value is IToastLink {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "href") === "string" &&
    typeof Reflect.get(value, "label") === "string"
  );
}

/**
 * The app's single toast queue, so code outside React (query and mutation
 * callbacks) can show a toast too.
 */
export const TOAST_MANAGER = ToastPrimitive.createToastManager();

/**
 * Shows a toast (MASTERPLAN 4.6: results of saves and actions). Errors are
 * announced urgently (`role="alert"`), others politely. Returns its id.
 *
 * Base UI's toast replaces origin-ui's `sonner` wrapper, because `sonner`
 * injects a `<style>` element that the CSP blocks (ADR 0005, Phase 4).
 */
export function showToast(options: IToastOptions): string {
  const type = options.type ?? "info";
  return TOAST_MANAGER.add({
    title: options.title,
    description: options.description,
    type,
    priority: type === "error" ? "high" : "low",
    data: options.link,
  });
}

function toastIcon(type: string | undefined): ReactNode {
  if (type === "success") {
    return <CircleCheckIcon className="text-success" />;
  }
  if (type === "error") {
    return <OctagonXIcon className="text-destructive" />;
  }
  return <InfoIcon className="text-muted-foreground" />;
}

function ToastList({
  closeLabel,
}: {
  readonly closeLabel: string;
}): React.JSX.Element[] {
  const { toasts } = ToastPrimitive.useToastManager();
  return toasts.map((toast) => (
    <ToastPrimitive.Root
      key={toast.id}
      toast={toast}
      data-slot="toast"
      className="absolute right-0 bottom-0 left-auto z-[calc(1000-var(--toast-index))] mr-0 h-(--height) w-full origin-bottom [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)-(var(--toast-index)*var(--peek))-(var(--shrink)*var(--height))))_scale(var(--scale))] rounded-lg bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/10 select-none [--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)*-1+calc(var(--toast-index)*var(--gap)*-1)+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))] [transition:transform_0.5s_cubic-bezier(0.22,1,0.36,1),opacity_0.5s,height_0.15s] after:absolute after:top-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-[''] data-ending-style:opacity-0 data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--offset-y)))] data-limited:opacity-0 data-starting-style:[transform:translateY(150%)] [&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(150%)]"
    >
      <ToastPrimitive.Content className="flex items-start gap-3 overflow-hidden p-3 transition-opacity duration-250 data-behind:opacity-0 data-expanded:opacity-100 [&_svg]:size-4 [&_svg]:shrink-0">
        <span
          aria-hidden="true"
          className="mt-0.5"
        >
          {toastIcon(toast.type)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <ToastPrimitive.Title className="text-sm font-medium" />
          <ToastPrimitive.Description className="text-sm text-muted-foreground" />
          {isToastLink(toast.data) ? (
            <a
              href={toast.data.href}
              className="text-sm text-primary underline underline-offset-4 hover:no-underline"
            >
              {toast.data.label}
            </a>
          ) : null}
        </div>
        <ToastPrimitive.Close
          aria-label={closeLabel}
          render={
            <Button
              variant="ghost"
              size="icon"
              className="-mt-1 -mr-1 size-7 sm:size-7 lg:size-7"
            />
          }
        >
          <XIcon aria-hidden="true" />
        </ToastPrimitive.Close>
      </ToastPrimitive.Content>
    </ToastPrimitive.Root>
  ));
}

/** Props of {@link ToastProvider}. */
export interface IToastProviderProps {
  /** The translated name of each toast's close button. */
  readonly closeLabel: string;
  /** The translated name of the toast region (Base UI's is English). */
  readonly regionLabel: string;
  readonly children: ReactNode;
  /** Another queue, for tests; the app uses {@link TOAST_MANAGER}. */
  readonly toastManager?: typeof TOAST_MANAGER;
  readonly className?: string;
}

/** Shows the toasts of the queue in the bottom-right corner. */
export function ToastProvider({
  closeLabel,
  regionLabel,
  children,
  toastManager = TOAST_MANAGER,
  className,
}: IToastProviderProps): React.JSX.Element {
  return (
    <ToastPrimitive.Provider
      toastManager={toastManager}
      limit={3}
    >
      {children}
      <ToastPrimitive.Portal>
        <ToastPrimitive.Viewport
          data-slot="toast-viewport"
          aria-label={regionLabel}
          className={cn(
            "fixed right-8 bottom-8 z-50 w-90 max-w-[calc(100vw-4rem)]",
            className
          )}
        >
          <ToastList closeLabel={closeLabel} />
        </ToastPrimitive.Viewport>
      </ToastPrimitive.Portal>
    </ToastPrimitive.Provider>
  );
}
