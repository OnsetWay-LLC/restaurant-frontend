import {
  Fragment,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import {
  Check,
  ChevronDown,
  Loader2,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  inputVariants,
} from "../input/input.variants";

export interface ComboboxOption {
  value: string;

  label: string;

  /*
   * Extra words the search matches (a code,
   * the English name…). Not shown.
   */
  keywords?: readonly string[];

  /*
   * Second, smaller line (a SKU, "kg ·
   * Weight"…). Searchable too.
   */
  description?: string;

  /*
   * Options that share a group are listed
   * under one small heading (keep them next
   * to each other).
   */
  group?: string;

  disabled?: boolean;
}

export interface ComboboxProps {
  options: readonly ComboboxOption[];

  value: string;

  onValueChange: (value: string) => void;

  /*
   * Field id (for <label htmlFor>).
   */
  id?: string;

  placeholder?: string;

  /*
   * "No matches" text.
   */
  emptyLabel: ReactNode;

  isInvalid?: boolean;

  disabled?: boolean;

  onBlur?: () => void;

  /*
   * Server search: called as people type
   * (debounce it on your side). The options
   * you pass back are shown as they are —
   * no second filter in the browser.
   */
  onQueryChange?: (query: string) => void;

  /*
   * Server search in progress.
   */
  isLoading?: boolean;

  loadingLabel?: ReactNode;

  /*
   * Text for the chosen value when it is not
   * in `options` (server search moved on).
   */
  selectedLabel?: string;

  "aria-label"?: string;

  "aria-describedby"?: string;

  className?: string;

  /*
   * Extra classes for the open list (e.g. a
   * wider list under a narrow field).
   */
  listClassName?: string;
}

/*
 * Long lists render in slices: typing
 * narrows them, scrolling isn't needed.
 */
const MAX_VISIBLE = 80;

function normalize(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[ً-ٟ̀-ͯ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

/*
 * Esc on an open combobox closes its list
 * only. Radix dialogs / sheets listen for Esc
 * on the document (capture phase, before the
 * input), so they call this and ignore that
 * Esc.
 */
export function isOpenComboboxTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('[role="combobox"][aria-expanded="true"]') !== null
  );
}

export function filterComboboxOptions(
  options: readonly ComboboxOption[],
  query: string,
): ComboboxOption[] {
  const needle = normalize(query.trim());

  if (!needle) {
    return [...options];
  }

  return options.filter((option) =>
    [option.label, option.description ?? "", ...(option.keywords ?? [])].some((text) =>
      normalize(text).includes(needle),
    ),
  );
}

/*
 * ==========================================
 * COMBOBOX (select with search)
 * ==========================================
 *
 * For long lists (countries, currencies, time
 * zones): type to narrow, ↑ ↓ to move, Enter
 * to pick, Esc to close. Search ignores case,
 * accents and Arabic hamza / taa marbuta
 * forms.
 *
 * Follows the WAI-ARIA combobox pattern
 * (input + listbox). Esc inside an open list
 * only closes the list — never the sheet
 * around it.
 */
export function Combobox({
  options,
  value,
  onValueChange,
  id,
  placeholder,
  emptyLabel,
  isInvalid = false,
  disabled = false,
  onBlur,
  onQueryChange,
  isLoading = false,
  loadingLabel,
  selectedLabel,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  className,
  listClassName,
}: ComboboxProps) {
  const isRemote = onQueryChange !== undefined;

  const generatedId = useId();
  const inputId = id ?? `${generatedId}-input`;
  const listId = `${generatedId}-list`;

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = options.find((option) => option.value === value);

  const selectedText = selected?.label ?? (value ? selectedLabel : undefined);

  const matches = useMemo(
    () =>
      (isRemote ? [...options] : filterComboboxOptions(options, query)).slice(
        0,
        MAX_VISIBLE,
      ),
    [options, query, isRemote],
  );

  function changeQuery(next: string) {
    setQuery(next);
    onQueryChange?.(next);
  }

  function openList() {
    if (disabled || open) {
      return;
    }

    changeQuery("");
    setOpen(true);

    const index = options.findIndex((option) => option.value === value);

    setActive(Math.max(0, Math.min(index, MAX_VISIBLE - 1)));

    requestAnimationFrame(() => scrollToActive(Math.max(0, index)));
  }

  function close() {
    setOpen(false);
    setQuery("");
  }

  /*
   * Where a group heading goes: before the
   * first option of each new group.
   */
  const headingBefore = new Set(
    matches
      .map((option, index) =>
        option.group && option.group !== matches[index - 1]?.group ? index : -1,
      )
      .filter((index) => index >= 0),
  );

  function scrollToActive(index: number) {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${index}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }

  function move(delta: number) {
    if (matches.length === 0) {
      return;
    }

    const next = (active + delta + matches.length) % matches.length;

    setActive(next);
    scrollToActive(next);
  }

  function pick(option: ComboboxOption | undefined) {
    if (!option || option.disabled) {
      return;
    }

    onValueChange(option.value);
    close();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (open) {
          move(1);
        } else {
          openList();
        }
        break;

      case "ArrowUp":
        event.preventDefault();
        if (open) {
          move(-1);
        } else {
          openList();
        }
        break;

      case "Enter":
        if (open) {
          event.preventDefault();
          pick(matches[active]);
        }
        break;

      case "Escape":
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        break;

      case "Tab":
        close();
        break;

      default:
        break;
    }
  }

  const activeOption = open ? matches[active] : undefined;

  return (
    <div className={cn("relative", className)}>
      <input
        ref={inputRef}
        id={inputId}
        type="text"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={isInvalid || undefined}
        aria-activedescendant={
          activeOption ? `${listId}-${activeOption.value}` : undefined
        }
        disabled={disabled}
        placeholder={open ? (selectedText ?? placeholder) : placeholder}
        value={open ? query : (selectedText ?? "")}
        onChange={(event) => {
          if (!open) {
            setOpen(true);
          }

          changeQuery(event.target.value);
          setActive(0);
        }}
        onClick={openList}
        onFocus={openList}
        onBlur={() => {
          close();
          onBlur?.();
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          inputVariants({
            invalid: isInvalid,
          }),
          "pe-9 text-start",
        )}
      />

      <ChevronDown
        aria-hidden="true"
        className={cn(
          `
            pointer-events-none
            absolute
            end-3
            top-1/2
            size-4
            -translate-y-1/2
            text-fg-muted
            transition-transform
          `,
          open && "rotate-180",
        )}
      />

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            "absolute inset-x-0 top-full z-50 mt-1.5 max-h-64 overflow-y-auto rounded-input border border-border bg-surface p-1 text-fg shadow-lg",
            listClassName,
          )}
          /*
           * Keep focus in the input while
           * clicking an option.
           */
          onMouseDown={(event) => event.preventDefault()}
        >
          {isLoading && matches.length === 0 ? (
            <li
              role="presentation"
              className="flex items-center gap-2 px-3 py-2 type-body-sm text-fg-muted"
            >
              <Loader2
                aria-hidden="true"
                className="size-4 animate-spin"
              />
              {loadingLabel}
            </li>
          ) : matches.length === 0 ? (
            <li
              role="presentation"
              className="px-3 py-2 type-body-sm text-fg-muted"
            >
              {emptyLabel}
            </li>
          ) : (
            matches.map((option, index) => {
              const isSelected = option.value === value;

              return (
                <Fragment key={option.value}>
                  {headingBefore.has(index) && (
                    <li
                      role="presentation"
                      className="
                        px-3
                        pb-1
                        pt-2.5
                        type-caption
                        font-semibold
                        uppercase
                        tracking-wider
                        text-fg-muted
                        first:pt-1
                      "
                    >
                      {option.group}
                    </li>
                  )}

                  <li
                    id={`${listId}-${option.value}`}
                    role="option"
                    data-index={index}
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => pick(option)}
                    className={cn(
                      `
                        relative
                        flex
                        cursor-pointer
                        select-none
                        flex-col
                        justify-center
                        rounded-button
                        py-2
                        ps-3
                        pe-9
                        type-body-sm
                      `,
                      index === active && "bg-surface-muted",
                      isSelected && "font-medium text-brand-primary",
                      option.disabled && "pointer-events-none opacity-50",
                    )}
                  >
                    <span className="truncate">{option.label}</span>

                    {option.description && (
                      <span className="truncate type-caption font-normal text-fg-muted">
                        {option.description}
                      </span>
                    )}

                    {isSelected && (
                      <Check
                        aria-hidden="true"
                        className="absolute end-3 top-1/2 size-4 -translate-y-1/2"
                      />
                    )}
                  </li>
                </Fragment>
              );
            })
          )}

          {isLoading && matches.length > 0 && (
            <li
              role="presentation"
              className="flex items-center gap-2 px-3 py-1.5 type-caption text-fg-muted"
            >
              <Loader2
                aria-hidden="true"
                className="size-3.5 animate-spin"
              />
              {loadingLabel}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
