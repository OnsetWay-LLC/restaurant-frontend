import type {
  ComponentPropsWithRef,
} from "react";

import * as RadioPrimitive
  from "@radix-ui/react-radio-group";

import {
  cn,
} from "../../lib/cn";

export type RadioGroupProps =
  ComponentPropsWithRef<
    typeof RadioPrimitive.Root
  >;

export function RadioGroup({
  className,
  ref,
  ...props
}: RadioGroupProps) {
  return (
    <RadioPrimitive.Root
      ref={ref}
      className={cn(
        "grid gap-3",
        className,
      )}
      {...props}
    />
  );
}

export type RadioGroupItemProps =
  ComponentPropsWithRef<
    typeof RadioPrimitive.Item
  >;

export function RadioGroupItem({
  className,
  ref,
  ...props
}: RadioGroupItemProps) {
  return (
    <RadioPrimitive.Item
      ref={ref}
      className={cn(
        `
          inline-flex
          size-5
          shrink-0
          items-center
          justify-center

          rounded-full

          border
          border-border-strong

          bg-surface

          outline-none

          transition-colors

          focus-visible:ring-2
          focus-visible:ring-focus-ring
          focus-visible:ring-offset-2
          focus-visible:ring-offset-app-bg

          data-[state=checked]:border-brand-primary

          disabled:cursor-not-allowed
          disabled:opacity-50
        `,
        className,
      )}
      {...props}
    >
      <RadioPrimitive.Indicator
        className="
          size-2.5
          rounded-full
          bg-brand-primary
        "
      />
    </RadioPrimitive.Item>
  );
}