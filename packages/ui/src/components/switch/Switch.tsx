import type {
  ComponentPropsWithRef,
} from "react";

import * as SwitchPrimitive
  from "@radix-ui/react-switch";

import {
  cn,
} from "../../lib/cn";

export type SwitchProps =
  ComponentPropsWithRef<
    typeof SwitchPrimitive.Root
  >;

export function Switch({
  className,
  ref,
  ...props
}: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        `
          flex
          h-6
          w-11
          shrink-0
          items-center

          rounded-chip

          border
          border-transparent

          bg-border-strong

          p-0.5

          outline-none

          transition-colors

          data-[state=checked]:bg-brand-primary

          focus-visible:ring-2
          focus-visible:ring-focus-ring
          focus-visible:ring-offset-2
          focus-visible:ring-offset-app-bg

          disabled:cursor-not-allowed
          disabled:opacity-50
        `,
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className="
          block
          size-5

          rounded-full

          bg-surface

          shadow-sm

          transition-transform

          data-[state=unchecked]:translate-x-0

          ltr:data-[state=checked]:translate-x-5
          rtl:data-[state=checked]:-translate-x-5
        "
      />
    </SwitchPrimitive.Root>
  );
}