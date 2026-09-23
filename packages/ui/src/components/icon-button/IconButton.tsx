import type {
  ComponentPropsWithRef,
  ReactNode,
} from "react";

import {
  LoaderCircle,
} from "lucide-react";

import {
  buttonVariants,
  type ButtonVariantProps,
} from "../button";

import {
  cn,
} from "../../lib/cn";

import {
  iconButtonSizeVariants,
  type IconButtonSizeProps,
} from "./icon-button.variants";

export type IconButtonProps =
  Omit<
    ComponentPropsWithRef<"button">,
    "children" | "aria-label"
  >
  &
  Omit<
    ButtonVariantProps,
    "size"
  >
  &
  IconButtonSizeProps
  & {
    icon: ReactNode;

    "aria-label": string;

    isLoading?: boolean;
  };

export function IconButton({
  icon,
  variant = "ghost",
  size = "md",
  isLoading = false,
  disabled,
  className,
  type = "button",
  ref,
  "aria-label": ariaLabel,
  ...props
}: IconButtonProps) {
  const isDisabled =
    disabled || isLoading;

  return (
    <button
      ref={ref}
      type={type}
      aria-label={ariaLabel}
      aria-busy={isLoading}
      disabled={isDisabled}
      className={cn(
        buttonVariants({
          variant,
          size: "icon",
        }),

        iconButtonSizeVariants({
          size,
        }),

        className,
      )}
      {...props}
    >
      {isLoading ? (
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin"
        />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex"
        >
          {icon}
        </span>
      )}
    </button>
  );
}