import type {
  ComponentPropsWithRef,
  ReactNode,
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

    /*
     * A small icon inside the field, at the
     * start (mail, globe…). The field itself
     * stays the element that gets the id, so a
     * FormField label still points at it.
     */
    startIcon?: ReactNode;
  };

export function Input({
  className,
  size,
  isInvalid = false,
  type = "text",
  startIcon,
  ref,
  ...props
}: InputProps) {
  const field = (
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

        startIcon && "ps-9",

        className,
      )}
      {...props}
    />
  );

  if (!startIcon) {
    return field;
  }

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          start-3
          top-1/2
          flex
          -translate-y-1/2
          text-fg-muted
          [&>svg]:size-4
        "
      >
        {startIcon}
      </span>

      {field}
    </div>
  );
}
