import {
  useEffect,
  useId,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Pipette,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * COLOR FIELD
 * ==========================================
 *
 * A big swatch you can tap (opens the
 * device's color picker) + the hex code to
 * type or paste. The swatch fades to the new
 * color instead of snapping. A half-typed
 * code doesn't reach the parent; a broken
 * one shows red until fixed.
 */
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

function toHex(value: string): string | null {
  const match = HEX.exec(value.trim());

  if (!match) {
    return null;
  }

  const digits = match[1].length === 3 ? match[1].split("").map((d) => d + d).join("") : match[1];

  return `#${digits.toUpperCase()}`;
}

export interface ColorFieldProps {
  value: string;
  onChange: (hex: string) => void;
  label: ReactNode;

  /*
   * What this color paints ("Buttons and
   * titles").
   */
  description?: ReactNode;

  /*
   * Slot under the code: a readability badge,
   * a "fix" button…
   */
  status?: ReactNode;
  pickLabel: string;
  invalidLabel: string;
  disabled?: boolean;
  className?: string;
}

export function ColorField({ value, onChange, label, description, status, pickLabel, invalidLabel, disabled = false, className }: ColorFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);

  // a new value from outside (preset, fix) replaces the typing
  if (seen !== value) {
    setSeen(value);
    setDraft(value);
  }

  const invalid = toHex(draft) === null;

  useEffect(() => {
    const hex = toHex(draft);

    if (hex && hex !== value) {
      onChange(hex);
    }
    // only the typing drives this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-xs", disabled && "opacity-60", className)}>
      <label
        htmlFor={`${id}-picker`}
        className={cn("group relative block h-24 cursor-pointer transition-[background-color] duration-700 ease-out", disabled && "cursor-not-allowed")}
        style={{ backgroundColor: toHex(draft) ?? value }}
      >
        <span className="sr-only">{pickLabel}</span>
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/15"
        />
        <span
          aria-hidden="true"
          className="absolute end-2.5 bottom-2.5 inline-flex size-8 items-center justify-center rounded-full bg-white/85 text-neutral-800 shadow-sm opacity-90 transition group-hover:scale-110 group-hover:opacity-100"
        >
          <Pipette className="size-4" />
        </span>
        <input
          id={`${id}-picker`}
          type="color"
          value={toHex(draft) ?? value}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value.toUpperCase())}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </label>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <p className="type-label font-semibold text-fg">{label}</p>
          {description && <p className="type-caption text-fg-muted">{description}</p>}
        </div>

        <div
          className={cn(
            "flex h-9 items-center rounded-input border bg-surface ps-2 pe-1 transition-colors focus-within:ring-2 focus-within:ring-focus-ring",
            invalid ? "border-danger" : "border-border",
          )}
        >
          <span aria-hidden="true" className="me-1.5 size-4 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: toHex(draft) ?? value }} />
          <input
            id={id}
            dir="ltr"
            value={draft}
            disabled={disabled}
            spellCheck={false}
            maxLength={7}
            aria-invalid={invalid}
            aria-describedby={invalid ? `${id}-error` : undefined}
            onChange={(event) => setDraft(event.target.value.startsWith("#") || event.target.value === "" ? event.target.value : `#${event.target.value}`)}
            onBlur={() => setDraft(toHex(draft) ?? value)}
            className="min-w-0 flex-1 bg-transparent font-mono type-body-sm uppercase text-fg outline-none"
          />
        </div>
        {invalid && (
          <p id={`${id}-error`} className="type-caption text-danger">
            {invalidLabel}
          </p>
        )}
        {status}
      </div>
    </div>
  );
}
