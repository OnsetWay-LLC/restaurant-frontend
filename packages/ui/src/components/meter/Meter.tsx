import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * METER
 * ==========================================
 *
 *  ███████████░░░░░░  64%
 *
 * A thin bar for "how much of the whole":
 * an item's stock per warehouse, a capacity.
 * value / max; clamped to 0–100%.
 *
 * role="meter" with the label, so screen
 * readers hear "Abdoun store, 64%".
 */
export const meterFillVariants = cva(
  "h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none",
  {
    variants: {
      tone: {
        brand: "bg-brand-primary",
        success: "bg-success",
        warning: "bg-warning",
        danger: "bg-danger",
        info: "bg-info",
        neutral: "bg-fg-muted",
      },
    },
    defaultVariants: {
      tone: "brand",
    },
  },
);

export interface MeterProps
  extends VariantProps<typeof meterFillVariants> {
  value: number;

  max: number;

  /*
   * What the bar measures (read aloud).
   */
  label: string;

  className?: string;
}

export function Meter({
  value,
  max,
  label,
  tone,
  className,
}: MeterProps) {
  const percent =
    max > 0
      ? Math.min(100, Math.max(0, (value / max) * 100))
      : 0;

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-border/60",
        className,
      )}
    >
      <div
        className={meterFillVariants({ tone })}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
