import type {
  ComponentPropsWithRef,
} from "react";

import {
  cn,
} from "../../lib/cn";

import {
  textareaVariants,
  type TextareaVariantProps,
} from "./input.variants";

export type TextareaProps =
  ComponentPropsWithRef<"textarea">
  &
  Omit<
    TextareaVariantProps,
    "invalid"
  >
  & {
    isInvalid?: boolean;
  };

export function Textarea({
  className,
  size,
  isInvalid = false,
  ref,
  ...props
}: TextareaProps) {
  return (
    <textarea
      ref={ref}
      aria-invalid={
        isInvalid || undefined
      }
      className={cn(
        textareaVariants({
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
