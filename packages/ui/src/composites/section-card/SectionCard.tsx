import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * SECTION CARD
 * ==========================================
 *
 *  ┌──────────────────────────────────────┐
 *  │ (◷) Today's punches    [+ New] See all│
 *  │──────────────────────────────────────│
 *  │ …content…                            │
 *  └──────────────────────────────────────┘
 *
 * A dashboard card: brand icon + title on the
 * start side, small actions on the end side
 * (a "See all" link, a button), then the
 * content. Rounded and airy for personal
 * dashboards («My account»).
 */
export interface SectionCardProps {
  title: ReactNode;
  icon?: ReactNode;
  /*
   * Small links / buttons, end side.
   */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function SectionCard({
  title,
  icon,
  actions,
  children,
  className,
  bodyClassName,
}: SectionCardProps) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col rounded-[1.25rem] border border-border bg-surface shadow-xs dark:shadow-none",
        className,
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
        <h2 className="flex items-center gap-2.5 type-body font-bold text-fg">
          {icon && (
            <span
              aria-hidden="true"
              className="inline-flex size-8 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4"
            >
              {icon}
            </span>
          )}
          {title}
        </h2>
        {actions && (
          <div className="flex items-center gap-2">
            {actions}
          </div>
        )}
      </header>
      <div className={cn("flex-1 px-5 pb-5 pt-3", bodyClassName)}>
        {children}
      </div>
    </section>
  );
}
