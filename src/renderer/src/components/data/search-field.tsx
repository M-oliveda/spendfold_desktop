import { SearchIcon } from "lucide-react";
import { useEffect, useEffectEvent, useId, useState } from "react";

import { Input } from "@/components/ui/input.tsx";
import { cn } from "@/lib/utils.ts";
import { SEARCH_MAX_LENGTH } from "@shared/schemas/paging.ts";

/** How long typing must pause before the list searches, in ms. */
export const SEARCH_DELAY_MS = 250;

/** Props of {@link SearchField}. */
export interface ISearchFieldProps {
  /** The visible label is the icon; this names the field. */
  readonly label: string;
  readonly value: string;
  /** Called once typing pauses for {@link SEARCH_DELAY_MS}. */
  readonly onSearch: (value: string) => void;
  /** Replaces the default width (at most `max-w-xs`). */
  readonly className?: string;
}

/**
 * A search box for a list. It keeps what is typed and searches after a
 * short pause, so each key press does not query the database.
 */
export function SearchField({
  label,
  value,
  onSearch,
  className,
}: ISearchFieldProps): React.JSX.Element {
  const id = useId();
  const [text, setText] = useState(value);
  // Follows the list when its search changes elsewhere (Back, a link):
  // React's pattern for state that resets when a prop changes.
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setText(value);
  }
  // The latest handler, without restarting the timer when it changes.
  const search = useEffectEvent(onSearch);

  useEffect(() => {
    if (text === value) {
      return undefined;
    }
    const timer = setTimeout(() => {
      search(text);
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value]);

  return (
    <div className={cn("relative w-full max-w-xs", className)}>
      <label
        htmlFor={id}
        className="sr-only"
      >
        {label}
      </label>
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        id={id}
        type="search"
        value={text}
        maxLength={SEARCH_MAX_LENGTH}
        autoComplete="off"
        className="pl-8"
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
    </div>
  );
}
