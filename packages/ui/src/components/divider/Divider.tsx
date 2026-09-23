import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

export interface DividerProps {
  orientation?:
    | "horizontal"
    | "vertical";

  label?: ReactNode;

  className?: string;
}

export function Divider({
  orientation =
    "horizontal",

  label,

  className,
}: DividerProps) {
  if (
    orientation ===
    "vertical"
  ) {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cn(
          `
            h-full
            min-h-6
            w-px
            bg-border
          `,
          className,
        )}
      />
    );
  }

  if (!label) {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        className={cn(
          `
            h-px
            w-full
            bg-border
          `,
          className,
        )}
      />
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      className={cn(
        `
          flex
          w-full
          items-center
          gap-3
        `,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="
          h-px
          flex-1
          bg-border
        "
      />

      <span
        className="
          type-caption
          text-fg-muted
        "
      >
        {label}
      </span>

      <div
        aria-hidden="true"
        className="
          h-px
          flex-1
          bg-border
        "
      />
    </div>
  );
}