import {
  Minus,
  Plus,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * STEPPER
 * ==========================================
 *
 * A small whole number changed one at a time
 * (how many, at least / at most…): minus,
 * the value, plus. The buttons switch off at
 * the ends of the range.
 *
 * <Stepper aria-label="At most" min={1} max={6}
 *   value={max} onValueChange={setMax}
 *   decreaseLabel="Less" increaseLabel="More" />
 */
export interface StepperProps {
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  disabled?: boolean;
  "aria-label": string;
  decreaseLabel: string;
  increaseLabel: string;
  className?: string;
}

export function Stepper({ value, onValueChange, min, max, disabled = false, "aria-label": ariaLabel, decreaseLabel, increaseLabel, className }: StepperProps) {
  const button =
    "flex size-8 items-center justify-center rounded-full text-fg-secondary transition-colors hover:bg-brand-soft hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:pointer-events-none disabled:opacity-35 [&>svg]:size-3.5";

  return (
    <div role="group" aria-label={ariaLabel} className={cn("inline-flex items-center gap-0.5 rounded-full border border-border bg-surface p-0.5", disabled && "opacity-60", className)}>
      <button type="button" aria-label={decreaseLabel} disabled={disabled || value <= min} onClick={() => onValueChange(Math.max(min, value - 1))} className={button}>
        <Minus aria-hidden="true" />
      </button>
      <output aria-live="polite" className="min-w-6 text-center type-label font-semibold text-fg tabular-nums">
        {value}
      </output>
      <button type="button" aria-label={increaseLabel} disabled={disabled || value >= max} onClick={() => onValueChange(Math.min(max, value + 1))} className={button}>
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}
