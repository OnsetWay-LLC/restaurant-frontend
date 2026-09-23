import type {
  ComponentPropsWithoutRef,
} from "react";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  cn,
} from "../../lib/cn";

export const badgeVariants = cva(
  [
    "inline-flex",
    "items-center",
    "rounded-chip",
    "border",
    "px-2.5",
    "py-1",
    "type-caption",
    "font-medium",
    "whitespace-nowrap",
  ],
  {
    variants: {
      variant: {
        neutral: [
          "border-border",
          "bg-surface-muted",
          "text-fg-secondary",
        ],

        primary: [
          "border-brand-primary/20",
          "bg-brand-soft",
          "text-brand-secondary",
        ],

        success: [
          "border-success/20",
          "bg-success/10",
          "text-success",
        ],

        warning: [
          "border-warning/20",
          "bg-warning/10",
          "text-warning",
        ],

        danger: [
          "border-danger/20",
          "bg-danger/10",
          "text-danger",
        ],

        info: [
          "border-info/20",
          "bg-info/10",
          "text-info",
        ],
      },
    },

    defaultVariants: {
      variant: "neutral",
    },
  },
);

export type BadgeProps =
  ComponentPropsWithoutRef<"span">
  &
  VariantProps<
    typeof badgeVariants
  >;

export function Badge({
  variant,
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        badgeVariants({
          variant,
        }),
        className,
      )}
      {...props}
    />
  );
}