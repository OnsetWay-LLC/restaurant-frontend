import type {
  ReactNode,
} from "react";

import {
  Inbox,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

export interface EmptyStateProps {
  icon?: ReactNode;

  title: ReactNode;

  description?: ReactNode;

  action?: ReactNode;

  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        `
          flex
          flex-col
          items-center
          justify-center

          px-6
          py-12

          text-center
        `,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="
          mb-4

          inline-flex
          size-12
          items-center
          justify-center

          rounded-full

          bg-surface-muted

          text-fg-muted
        "
      >
        {icon ?? (
          <Inbox
            className="size-6"
          />
        )}
      </div>

      <h2
        className="
          type-section-title
          font-semibold
          text-fg
        "
      >
        {title}
      </h2>

      {description && (
        <p
          className="
            mt-2
            max-w-md

            type-body

            text-fg-secondary
          "
        >
          {description}
        </p>
      )}

      {action && (
        <div className="mt-5">
          {action}
        </div>
      )}
    </div>
  );
}