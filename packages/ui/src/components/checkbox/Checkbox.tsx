import type {
  ComponentPropsWithRef,
} from "react";

import * as CheckboxPrimitive
  from "@radix-ui/react-checkbox";

import {
  Check,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

export type CheckboxProps =
  ComponentPropsWithRef<
    typeof CheckboxPrimitive.Root
  >;

export function Checkbox({
  className,
  ref,
  ...props
}: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      ref={ref}
      className={cn(
        `
          inline-flex
          size-5
          shrink-0
          items-center
          justify-center

          rounded-[0.375rem]

          border
          border-border-strong

          bg-surface

          text-action-primary-fg

          outline-none

          transition-colors

          focus-visible:ring-2
          focus-visible:ring-focus-ring
          focus-visible:ring-offset-2
          focus-visible:ring-offset-app-bg

          data-[state=checked]:border-brand-primary
          data-[state=checked]:bg-brand-primary

          disabled:cursor-not-allowed
          disabled:opacity-50
        `,
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check
          aria-hidden="true"
          className="size-3.5"
        />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}