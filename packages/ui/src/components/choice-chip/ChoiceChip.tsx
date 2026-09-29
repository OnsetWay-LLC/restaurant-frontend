import type {
  ComponentPropsWithoutRef,
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * CHOICE CHIP
 * ==========================================
 *
 * A pill you can press: quick filters
 * ("Receive", "Issue"…) or quick answers
 * ("Stock count", "Maintenance"). aria-pressed
 * tells screen readers when it's on.
 *
 * Selected = brand ring + tint (light and
 * dark from tokens).
 */
export interface ChoiceChipProps
  extends Omit<ComponentPropsWithoutRef<"button">, "type"> {
  selected?: boolean;

  icon?: ReactNode;

  /*
   * Small number after the label.
   */
  count?: number;
}

export function ChoiceChip({
  selected = false,
  icon,
  count,
  className,
  children,
  ...props
}: ChoiceChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        `
          inline-flex
          h-8
          items-center
          gap-1.5
          whitespace-nowrap
          rounded-chip
          border
          px-3
          type-label
          font-medium
          transition-colors
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
          disabled:cursor-not-allowed
          disabled:opacity-50
        `,
        selected
          ? "border-brand-primary/50 bg-brand-soft text-brand-primary shadow-xs"
          : "border-border bg-surface text-fg-secondary hover:border-brand-primary/30 hover:text-fg",
        className,
      )}
      {...props}
    >
      {icon && (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 [&>svg]:size-3.5"
        >
          {icon}
        </span>
      )}

      {children}

      {count !== undefined && (
        <span
          className={cn(
            "min-w-5 rounded-chip px-1.5 text-center type-caption font-semibold tabular-nums",
            selected ? "bg-brand-primary/15" : "bg-surface-muted",
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}
