import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useMemo } from "react";
import { DayPicker, getDefaultClassNames } from "react-day-picker";

import { buttonVariants } from "@/lib/button-variants.ts";
import { cn } from "@/lib/utils.ts";

import type { ComponentProps } from "react";
import type { ChevronProps } from "react-day-picker";

/** Props of {@link Calendar}: React DayPicker's, plus the UI language. */
export type CalendarProps = ComponentProps<typeof DayPicker> & {
  /**
   * The language of the month and weekday names, a BCP 47 tag. The first
   * day of the week comes from the OS regional format instead
   * (`weekStartsOn`, MASTERPLAN 4.7).
   */
  readonly language: string;
};

function Chevron({ className, orientation }: ChevronProps): React.JSX.Element {
  const Icon = orientation === "left" ? ChevronLeftIcon : ChevronRightIcon;
  return (
    <Icon
      aria-hidden="true"
      className={cn("size-4", className)}
    />
  );
}

/**
 * A month calendar (origin-ui 1.3.1 `calendar`, on React DayPicker 10:
 * `table` became `month_grid`). Names of months and days are formatted by
 * `Intl` in the UI language, never by hand (MASTERPLAN 4.9). The
 * dropdown caption and the "Today" button are not copied.
 */
export function Calendar({
  className,
  classNames,
  language,
  showOutsideDays = true,
  ...props
}: CalendarProps): React.JSX.Element {
  const defaults = getDefaultClassNames();
  const formatters = useMemo(() => {
    const caption = new Intl.DateTimeFormat(language, {
      month: "long",
      year: "numeric",
    });
    const weekday = new Intl.DateTimeFormat(language, { weekday: "narrow" });
    const day = new Intl.NumberFormat(language);
    return {
      formatCaption: (month: Date) => caption.format(month),
      formatWeekdayName: (date: Date) => weekday.format(date),
      formatDay: (date: Date) => day.format(date.getDate()),
    };
  }, [language]);
  const navButton = cn(
    buttonVariants({ variant: "ghost" }),
    "size-(--cell-size) p-0 select-none aria-disabled:opacity-50"
  );
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "group/calendar bg-background p-2 [--cell-radius:var(--radius-md)] [--cell-size:--spacing(8)] in-data-[slot=popover-content]:bg-transparent",
        className
      )}
      formatters={formatters}
      classNames={{
        root: cn("w-fit", defaults.root),
        months: cn("relative flex flex-col gap-4", defaults.months),
        month: cn("flex w-full flex-col gap-4", defaults.month),
        nav: cn(
          "absolute inset-x-0 top-0 flex w-full items-center justify-between gap-1",
          defaults.nav
        ),
        button_previous: cn(navButton, defaults.button_previous),
        button_next: cn(navButton, defaults.button_next),
        month_caption: cn(
          "flex h-(--cell-size) w-full items-center justify-center px-(--cell-size)",
          defaults.month_caption
        ),
        caption_label: cn(
          "text-sm font-medium select-none",
          defaults.caption_label
        ),
        month_grid: "w-full border-collapse",
        weekdays: cn("flex", defaults.weekdays),
        weekday: cn(
          "flex-1 rounded-(--cell-radius) text-[0.8rem] font-normal text-muted-foreground select-none",
          defaults.weekday
        ),
        week: cn("mt-2 flex w-full", defaults.week),
        day: cn(
          "group/day relative aspect-square h-full w-full rounded-(--cell-radius) p-0 text-center select-none",
          defaults.day
        ),
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "flex aspect-square size-auto w-full min-w-(--cell-size) p-0 font-normal group-data-[selected=true]/day:bg-primary group-data-[selected=true]/day:text-primary-foreground",
          defaults.day_button
        ),
        today: cn(
          "rounded-(--cell-radius) bg-muted text-foreground",
          defaults.today
        ),
        outside: cn("text-muted-foreground", defaults.outside),
        disabled: cn("text-muted-foreground opacity-50", defaults.disabled),
        hidden: cn("invisible", defaults.hidden),
        ...classNames,
      }}
      components={{ Chevron }}
      {...props}
    />
  );
}
