import type {
  ComponentPropsWithRef,
  ReactNode,
} from "react";

import {
  LoaderCircle,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  buttonVariants,
  type ButtonVariantProps,
} from "./button.variants";

export type ButtonProps =
  ComponentPropsWithRef<"button"> &
  ButtonVariantProps & {
    isLoading?: boolean;
    loadingText?: ReactNode;
  };

export function Button({
  className,
  variant,
  size,
  isLoading = false,
  loadingText,
  disabled,
  children,
  type = "button",
  ref,
  ...props
}: ButtonProps) {
  const isDisabled =
    disabled || isLoading;

  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        buttonVariants({
          variant,
          size,
        }),
        className,
      )}
      disabled={isDisabled}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading && (
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin"
        />
      )}

      {isLoading
        ? loadingText ?? children
        : children}
    </button>
  );
}