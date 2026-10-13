import type {
  ReactNode,
} from "react";

import * as RadioGroupPrimitive
  from "@radix-ui/react-radio-group";

import {
  Check,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * SELECTABLE CARD GROUP
 * ==========================================
 *
 * Pick ONE option shown as a card with a
 * title, description and badges — e.g.
 * choosing a role:
 *
 *  ┌──────────────────────────────┐
 *  │ Cashier            [System] ✓│
 *  │ POS cashier role · 12 perms  │
 *  └──────────────────────────────┘
 *
 * Radix RadioGroup: one tab stop, arrow keys
 * move the choice, RTL aware.
 */
export interface SelectableCardOption {
  value: string;
  title: ReactNode;
  description?: ReactNode;
  /*
   * Badges / meta on the right.
   */
  meta?: ReactNode;
  disabled?: boolean;
}

export interface SelectableCardGroupProps {
  options: SelectableCardOption[];

  value?: string;

  onValueChange?: (value: string) => void;

  "aria-label": string;

  dir?: "ltr" | "rtl";

  name?: string;

  isInvalid?: boolean;

  className?: string;
}

export function SelectableCardGroup({
  options,
  value,
  onValueChange,
  dir,
  name,
  isInvalid = false,
  className,
  "aria-label": ariaLabel,
}: SelectableCardGroupProps) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      onValueChange={onValueChange}
      dir={dir}
      name={name}
      aria-label={ariaLabel}
      aria-invalid={isInvalid || undefined}
      /*
       * Inside a <form> Radix adds a hidden radio
       * per card, shifted by its own width — in RTL
       * that pushes it off the page and makes it
       * scroll sideways. Keep it inside the group.
       */
      className={cn("relative grid gap-2 [&>input]:![transform:none]", className)}
    >
      {options.map((option) => (
        <RadioGroupPrimitive.Item
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          className={cn(
            "group relative flex w-full items-start gap-3 rounded-card border bg-surface px-4 py-3 text-start",
            "transition-[border-color,background-color,box-shadow]",
            "hover:border-brand-primary/50",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
            "data-[state=checked]:border-brand-primary data-[state=checked]:bg-brand-soft/50 data-[state=checked]:shadow-sm",
            "disabled:cursor-not-allowed disabled:opacity-50",
            isInvalid ? "border-danger/60" : "border-border",
          )}
        >
          <span className="min-w-0 flex-1">
            <span className="block type-body font-semibold text-fg">{option.title}</span>

            {option.description && (
              <span className="mt-0.5 block type-body-sm text-fg-secondary">
                {option.description}
              </span>
            )}
          </span>

          {option.meta && (
            <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
              {option.meta}
            </span>
          )}

          <span
            aria-hidden="true"
            className="
              mt-0.5
              flex
              size-5
              shrink-0
              items-center
              justify-center
              rounded-full
              border
              border-border-strong
              text-transparent
              transition-colors
              group-data-[state=checked]:border-brand-primary
              group-data-[state=checked]:bg-brand-primary
              group-data-[state=checked]:text-white
            "
          >
            <Check className="size-3.5" />
          </span>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
