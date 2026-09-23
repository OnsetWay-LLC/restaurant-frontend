import {
  LoaderCircle,
} from "lucide-react";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  cn,
} from "../../lib/cn";

export const spinnerVariants = cva(
  [
    "animate-spin",
  ],
  {
    variants: {
      size: {
        sm: "size-4",
        md: "size-6",
        lg: "size-8",
        touch: "size-10",
      },

      tone: {
        current: "text-current",
        primary:
          "text-brand-primary",
        muted:
          "text-fg-muted",
      },
    },

    defaultVariants: {
      size: "md",
      tone: "primary",
    },
  },
);

export interface SpinnerProps
  extends VariantProps<
    typeof spinnerVariants
  > {
  label: string;
  className?: string;
}

export function Spinner({
  label,
  size,
  tone,
  className,
}: SpinnerProps) {
  return (
    <span
      role="status"
      className="inline-flex"
    >
      <LoaderCircle
        aria-hidden="true"
        className={cn(
          spinnerVariants({
            size,
            tone,
          }),
          className,
        )}
      />

      <span className="sr-only">
        {label}
      </span>
    </span>
  );
}