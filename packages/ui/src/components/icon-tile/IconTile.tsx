import type {
  ReactNode,
} from "react";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * ICON TILE
 * ==========================================
 *
 * A brand-tinted square (or circle) holding
 * one icon: section headers, stat tiles, the
 * hero of a profile page. Colours come from
 * tokens, so light / dark follow.
 *
 * Decorative: the icon is aria-hidden, the
 * text next to it says what it is.
 */
export const iconTileVariants = cva(
  [
    "inline-flex",
    "shrink-0",
    "items-center",
    "justify-center",
    "bg-brand-soft",
    "text-brand-primary",
    "ring-1",
    "ring-inset",
    "ring-brand-primary/20",
  ],
  {
    variants: {
      size: {
        sm: "size-8 [&>svg]:size-4",
        md: "size-10 [&>svg]:size-5",
        lg: "size-12 [&>svg]:size-6",
        xl: "size-20 [&>svg]:size-9 sm:size-24 sm:[&>svg]:size-10",
      },
      shape: {
        square: "rounded-button",
        circle: "rounded-full",
      },
    },
    defaultVariants: {
      size: "md",
      shape: "square",
    },
  },
);

export interface IconTileProps
  extends VariantProps<typeof iconTileVariants> {
  icon: ReactNode;

  className?: string;
}

export function IconTile({
  icon,
  size,
  shape,
  className,
}: IconTileProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        iconTileVariants({
          size,
          shape,
        }),
        className,
      )}
    >
      {icon}
    </span>
  );
}
