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

export const chipVariants = cva(
  [
    "inline-flex",
    "items-center",
    "gap-1.5",

    "rounded-chip",

    "border",

    "px-3",
    "py-1.5",

    "type-label",

    "whitespace-nowrap",
  ],
  {
    variants: {
      tone: {
        neutral: [
          "border-border",
          "bg-surface-muted",
          "text-fg",
        ],

        brand: [
          "border-brand-primary/20",
          "bg-brand-soft",
          "text-brand-secondary",
        ],
      },
    },

    defaultVariants: {
      tone: "neutral",
    },
  },
);

export type ChipProps =
  ComponentPropsWithoutRef<"span">
  &
  VariantProps<
    typeof chipVariants
  >;

export function Chip({
  tone,
  className,
  ...props
}: ChipProps) {
  return (
    <span
      className={cn(
        chipVariants({
          tone,
        }),
        className,
      )}
      {...props}
    />
  );
}