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

export const statusIconVariants = cva(
  [
    "relative",
    "mx-auto",
    "flex",
    "size-16",
    "items-center",
    "justify-center",
    "rounded-full",
    "border",
    "[&>svg]:size-7",
  ],
  {
    variants: {
      tone: {
        loading: [
          "border-brand-primary/20",
          "bg-brand-primary/10",
          "text-brand-primary",
          "[&>svg]:animate-spin",
          "motion-reduce:[&>svg]:animate-none",
        ],
        success: [
          "border-success/25",
          "bg-success/10",
          "text-success",
        ],
        warning: [
          "border-warning/25",
          "bg-warning/10",
          "text-warning",
        ],
        danger: [
          "border-danger/25",
          "bg-danger/10",
          "text-danger",
        ],
      },
    },
    defaultVariants: {
      tone: "loading",
    },
  },
);

export interface StatusIconProps
  extends VariantProps<typeof statusIconVariants> {
  icon: ReactNode;

  className?: string;
}

/*
 * ==========================================
 * STATUS ICON
 * ==========================================
 *
 * The big round icon of a one-screen result
 * (verifying… / done / link expired). Purely
 * visual: the page title carries the
 * meaning, so it is aria-hidden. A soft halo
 * pulses on success.
 */
export function StatusIcon({
  icon,
  tone,
  className,
}: StatusIconProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        statusIconVariants({
          tone,
        }),
        className,
      )}
    >
      {tone === "success" && (
        <span
          className="
            absolute
            inset-0
            rounded-full
            bg-success/15
            motion-safe:animate-ping
            [animation-iteration-count:2]
          "
        />
      )}

      {icon}
    </div>
  );
}
