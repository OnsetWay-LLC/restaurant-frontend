import {
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import {
  Star,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * RATING (1–5 stars)
 * ==========================================
 *
 * RatingInput: pick 1–5. A radio group — Tab
 * enters it once, arrows move (mirrored in
 * RTL), Home / End jump, clicking the chosen
 * star again clears it. Each star is read out
 * with its word ("4 — Very good"); the word of
 * the star under the pointer (or the chosen
 * one) shows next to the stars.
 *
 * RatingStars: show a score, fractions too
 * (4.25 fills a quarter of the fifth star),
 * filling from the start side in any
 * direction.
 */
const SIZE = {
  sm: "size-4",
  md: "size-6",
  lg: "size-8",
} as const;

export type RatingSize = keyof typeof SIZE;

export interface RatingInputProps {
  /*
   * 0 / null = not scored yet.
   */
  value: number | null;

  onChange: (value: number) => void;

  /*
   * 5 words, index 0 = 1 star ("Poor" …
   * "Excellent").
   */
  labels: readonly string[];

  "aria-label": string;

  /*
   * Read before a not-scored group.
   */
  emptyLabel?: string;

  dir?: "ltr" | "rtl";

  size?: RatingSize;

  isInvalid?: boolean;

  disabled?: boolean;

  className?: string;
}

export function RatingInput({
  value,
  onChange,
  labels,
  emptyLabel,
  dir = "ltr",
  size = "lg",
  isInvalid = false,
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: RatingInputProps) {
  const current = value && value >= 1 ? Math.min(5, value) : 0;

  const [
    hover,
    setHover,
  ] =
    useState(0);

  const refs =
    useRef<(HTMLButtonElement | null)[]>([]);

  const shown =
    hover || current;

  const move = (next: number) => {
    const clamped = Math.min(5, Math.max(1, next));

    onChange(clamped);
    refs.current[clamped - 1]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const forward = dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const back = dir === "rtl" ? "ArrowRight" : "ArrowLeft";
    const from = current || 0;

    if (event.key === forward || event.key === "ArrowUp") {
      event.preventDefault();
      move(from + 1);
    } else if (event.key === back || event.key === "ArrowDown") {
      event.preventDefault();
      move(from - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      move(1);
    } else if (event.key === "End") {
      event.preventDefault();
      move(5);
    }
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        aria-invalid={isInvalid || undefined}
        aria-description={current ? undefined : emptyLabel}
        dir={dir}
        className={cn(
          "inline-flex items-center gap-0.5 rounded-input p-0.5",
          isInvalid && "outline outline-1 outline-offset-2 outline-danger",
        )}
        onPointerLeave={() => setHover(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= shown;
          const checked = star === current;

          return (
            <button
              key={star}
              ref={(node) => {
                refs.current[star - 1] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={`${star} — ${labels[star - 1] ?? ""}`}
              tabIndex={checked || (!current && star === 1) ? 0 : -1}
              disabled={disabled}
              onPointerEnter={() => !disabled && setHover(star)}
              onClick={() => onChange(checked ? 0 : star)}
              onKeyDown={onKeyDown}
              className={cn(
                "inline-flex items-center justify-center rounded-full p-1 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60",
                !disabled && "hover:scale-110",
              )}
            >
              <Star
                aria-hidden="true"
                className={cn(
                  SIZE[size],
                  "transition-colors",
                  filled ? "fill-warning text-warning" : "fill-transparent text-border-strong",
                )}
              />
            </button>
          );
        })}
      </div>

      <span
        aria-hidden="true"
        className={cn(
          "min-w-[5.5rem] type-body-sm font-semibold",
          shown ? "text-fg" : "text-fg-muted",
        )}
      >
        {shown ? labels[shown - 1] : emptyLabel}
      </span>
    </div>
  );
}

export interface RatingStarsProps {
  /*
   * 0–5, fractions allowed.
   */
  value: number | null;

  /*
   * What a screen reader hears ("4.25 out
   * of 5").
   */
  label: string;

  size?: RatingSize;

  className?: string;
}

export function RatingStars({
  value,
  label,
  size = "sm",
  className,
}: RatingStarsProps) {
  const score = Math.min(5, Math.max(0, value ?? 0));

  return (
    <span
      role="img"
      aria-label={label}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = Math.min(1, Math.max(0, score - (star - 1)));

        return (
          <span
            key={star}
            aria-hidden="true"
            className="relative inline-flex"
          >
            <Star className={cn(SIZE[size], "fill-transparent text-border-strong")} />
            {fill > 0 && (
              <span
                className="absolute inset-y-0 start-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star className={cn(SIZE[size], "fill-warning text-warning")} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
