import type {
  ReactNode,
} from "react";

import * as RadioGroupPrimitive
  from "@radix-ui/react-radio-group";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * SEGMENTED CONTROL
 * ==========================================
 *
 * A few mutually exclusive choices side by
 * side, e.g. "Whole restaurant | Specific
 * branches". Built on Radix RadioGroup:
 * arrow keys move the choice, one tab stop.
 *
 * Options may carry an icon and a one-line
 * description (shown under the label).
 */
export interface SegmentedControlOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;

  /*
   * Small number pill after the label, e.g.
   * how many items a filter would show.
   */
  count?: number;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];

  value?: string;

  defaultValue?: string;

  onValueChange?: (value: string) => void;

  "aria-label": string;

  size?: "sm" | "md";

  disabled?: boolean;

  dir?: "ltr" | "rtl";

  name?: string;

  /*
   * "primary": the chosen option is filled
   * with the brand colour (for a main
   * question, e.g. "Request | Send").
   */
  tone?: "neutral" | "primary";

  className?: string;
}

export function SegmentedControl({
  options,
  value,
  defaultValue,
  onValueChange,
  size = "md",
  disabled,
  dir,
  name,
  tone = "neutral",
  className,
  "aria-label": ariaLabel,
}: SegmentedControlProps) {
  const hasDescriptions = options.some((option) => option.description);

  return (
    <RadioGroupPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
      dir={dir}
      name={name}
      aria-label={ariaLabel}
      orientation="horizontal"
      className={cn(
        "grid gap-1 rounded-button border border-border bg-surface-muted p-1",
        className,
      )}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-[calc(var(--radius-button)-0.25rem)] px-3 text-center",
            "text-fg-secondary transition-[background-color,color,box-shadow]",
            "hover:text-fg",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
            tone === "primary"
              ? "group data-[state=checked]:bg-action-primary data-[state=checked]:text-action-primary-fg data-[state=checked]:shadow-sm"
              : "group data-[state=checked]:bg-surface data-[state=checked]:text-fg data-[state=checked]:shadow-sm data-[state=checked]:ring-1 data-[state=checked]:ring-brand-primary/45",
            "disabled:cursor-not-allowed disabled:opacity-50",
            hasDescriptions ? "py-2.5" : size === "sm" ? "h-8" : "h-10",
          )}
        >
          <span
            className={cn(
              "inline-flex max-w-full items-center gap-2 font-medium",
              size === "sm" ? "type-caption" : "type-body-sm",
            )}
          >
            {option.icon && (
              <span aria-hidden="true" className="inline-flex shrink-0 [&>svg]:size-4">
                {option.icon}
              </span>
            )}

            {/*
              With a description the option is a
              small card: let the title wrap on
              narrow screens instead of cutting it.
            */}
            <span className={hasDescriptions ? "text-balance" : "truncate"}>{option.label}</span>

            {option.count !== undefined && (
              <span
                className="
                  min-w-5
                  shrink-0
                  rounded-chip
                  bg-border/60
                  px-1.5
                  text-center
                  type-caption
                  font-semibold
                  tabular-nums
                  text-fg-secondary
                  transition-colors
                  group-data-[state=checked]:bg-brand-primary/15
                  group-data-[state=checked]:text-brand-primary
                "
              >
                {option.count}
              </span>
            )}
          </span>

          {option.description && (
            <span
              className={cn(
                "type-caption text-fg-muted",
                tone === "primary" && "group-data-[state=checked]:text-action-primary-fg/85",
              )}
            >
              {option.description}
            </span>
          )}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
