import type {
  ReactNode,
} from "react";

import {
  Button,
} from "../../components/button";

import {
  cn,
} from "../../lib/cn";

export interface FilterBarProps {
  children: ReactNode;

  label?: ReactNode;

  activeCount?: number;

  clearLabel?: ReactNode;

  onClear?: () => void;

  actions?: ReactNode;

  ariaLabel?: string;

  className?: string;
}

export function FilterBar({
  children,
  label,
  activeCount = 0,
  clearLabel,
  onClear,
  actions,
  ariaLabel,
  className,
}: FilterBarProps) {
  return (
    <section
      aria-label={
        ariaLabel
      }
      className={cn(
        `
          flex
          flex-col
          gap-3

          rounded-card

          border
          border-border

          bg-surface

          p-4

          lg:flex-row
          lg:items-center
          lg:justify-between
        `,
        className,
      )}
    >
      <div
        className="
          flex
          min-w-0
          flex-1
          flex-wrap
          items-center
          gap-3
        "
      >
        {label && (
          <div
            className="
              flex
              items-center
              gap-2

              type-label
              font-semibold
              text-fg
            "
          >
            {label}

            {activeCount > 0 && (
              <span
                className="
                  inline-flex
                  min-w-5
                  items-center
                  justify-center

                  rounded-chip

                  bg-brand-soft

                  px-1.5

                  type-caption
                  text-brand-secondary
                "
              >
                {activeCount}
              </span>
            )}
          </div>
        )}

        {children}
      </div>

      {(onClear || actions) && (
        <div
          className="
            flex
            shrink-0
            items-center
            gap-2
          "
        >
          {onClear &&
            clearLabel && (
              <Button
                variant="ghost"
                size="sm"
                onClick={
                  onClear
                }
              >
                {clearLabel}
              </Button>
            )}

          {actions}
        </div>
      )}
    </section>
  );
}