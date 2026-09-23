import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

export interface PageHeaderProps {
  title: ReactNode;

  description?: ReactNode;

  eyebrow?: ReactNode;

  meta?: ReactNode;

  actions?: ReactNode;

  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        `
          flex
          flex-col
          gap-4

          lg:flex-row
          lg:items-start
          lg:justify-between
        `,
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <div
            className="
              mb-1
              type-label
              font-medium
              text-brand-primary
            "
          >
            {eyebrow}
          </div>
        )}

        <h1
          className="
            type-page-title
            font-semibold
            text-fg
          "
        >
          {title}
        </h1>

        {description && (
          <p
            className="
              mt-2
              max-w-3xl
              type-body
              text-fg-secondary
            "
          >
            {description}
          </p>
        )}

        {meta && (
          <div className="mt-3">
            {meta}
          </div>
        )}
      </div>

      {actions && (
        <div
          className="
            flex
            shrink-0
            flex-wrap
            items-center
            gap-2
          "
        >
          {actions}
        </div>
      )}
    </header>
  );
}