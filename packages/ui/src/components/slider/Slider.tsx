import type {
  CSSProperties,
} from "react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * SLIDER
 * ==========================================
 *
 * A value picked by dragging (sizes, zoom…).
 * Native range input — keyboard, touch and
 * screen readers work out of the box — with
 * the filled part in the brand color and the
 * current value shown beside it.
 *
 * <Slider aria-label="Logo size" min={50} max={200} step={5}
 *   value={scale} onValueChange={setScale} format={(v) => `${v}%`} />
 */
export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  "aria-label": string;

  /*
   * How the value reads beside the track
   * (and to screen readers).
   */
  format?: (value: number) => string;
  className?: string;
}

export function Slider({ value, onValueChange, min, max, step = 1, disabled = false, format = String, className, "aria-label": ariaLabel }: SliderProps) {
  const filled = ((value - min) / (max - min)) * 100;

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-valuetext={format(value)}
        onChange={(event) => onValueChange(Number(event.target.value))}
        style={{ "--fill": `${filled}%` } as CSSProperties}
        className="h-2 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-[linear-gradient(to_right,var(--color-brand-primary)_var(--fill),var(--color-surface-muted)_var(--fill))] accent-brand-primary disabled:cursor-not-allowed disabled:opacity-50 rtl:bg-[linear-gradient(to_left,var(--color-brand-primary)_var(--fill),var(--color-surface-muted)_var(--fill))] [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-surface [&::-moz-range-thumb]:bg-brand-primary [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-brand-primary [&::-webkit-slider-thumb]:shadow"
      />
      <span className="w-12 shrink-0 text-end type-label font-semibold text-fg tabular-nums" dir="ltr">
        {format(value)}
      </span>
    </div>
  );
}
