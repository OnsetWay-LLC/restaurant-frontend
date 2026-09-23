import type {
  ComponentPropsWithRef,
} from "react";

import {
  cn,
} from "../../lib/cn";

import {
  inputVariants,
  type InputVariantProps,
} from "./input.variants";

export type InputProps =
  Omit<
    ComponentPropsWithRef<"input">,
    "size"
  >
  &
  Omit<
    InputVariantProps,
    "invalid"
  >
  & {
    isInvalid?: boolean;
  };

export function Input({
  className,
  size,
  isInvalid = false,
  type = "text",
  ref,
  ...props
}: InputProps) {
  return (
    <input
      ref={ref}
      type={type}
      aria-invalid={
        isInvalid || undefined
      }
      className={cn(
        inputVariants({
          size,
          invalid:
            isInvalid,
        }),

        className,
      )}
      {...props}
    />
  );
}