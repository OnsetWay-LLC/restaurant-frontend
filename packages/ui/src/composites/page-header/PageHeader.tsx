import {
  useContext,
  type ReactNode,
} from "react";

import {
  PageGuideContext,
} from "../page-guide/PageGuide";

import {
  cn,
} from "../../lib/cn";

export interface PageHeaderProps {
  title: ReactNode;

  description?: ReactNode;

  eyebrow?: ReactNode;

  meta?: ReactNode;

  actions?: ReactNode;

  /*
   * The page's (?) guide button (PageGuide),
   * shown beside the title.
   */
  guide?: ReactNode;

  className?: string;
}

export function PageHeader({
  title,
  description,
  eyebrow,
  meta,
  actions,
  guide,
  className,
}: PageHeaderProps) {
  const routeGuide =
    useContext(PageGuideContext);

  return (
    <header
      className={cn(
        `
          page-header-box
          flex
          flex-col
          gap-4
          rounded-card
          px-4
          py-4

          sm:px-6
          sm:py-5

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

        <div className="flex items-center gap-2">
          <h1
            className="
              type-page-title
              font-semibold
              text-fg
            "
          >
            {title}
          </h1>

          {guide ?? routeGuide}
        </div>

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