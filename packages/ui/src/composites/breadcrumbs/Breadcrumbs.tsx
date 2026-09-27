import type {
  ReactNode,
} from "react";

import {
  ChevronRight,
  House,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * BREADCRUMBS
 * ==========================================
 *
 *  🏠 Dashboard  ›  Organization  ›  Branches
 *                                   (primary)
 *
 * - the current page (last item) is in the
 *   brand primary color, aria-current="page"
 * - the first item can show a home icon
 * - `compact`: below xl only the current
 *   page shows (narrow headers)
 * - router-free: pass `renderLink` to use a
 *   router <Link>; default is a plain <a>
 * - chevrons mirror in RTL
 */
export interface BreadcrumbEntry {
  label: ReactNode;

  /*
   * Omit for non-link items (e.g. a section
   * name) and for the current page.
   */
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbEntry[];

  ariaLabel: string;

  homeIcon?: boolean;

  compact?: boolean;

  renderLink?: (
    href: string,
    children: ReactNode,
    className: string,
  ) => ReactNode;

  className?: string;
}

const LINK_CLASS =
  "inline-flex min-w-0 items-center gap-1.5 truncate text-fg-secondary transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded-sm";

export function Breadcrumbs({
  items,
  ariaLabel,
  homeIcon = false,
  compact = false,
  renderLink = (href, children, className) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  className,
}: BreadcrumbsProps) {
  return (
    <nav aria-label={ariaLabel} className={cn("min-w-0", className)}>
      <ol className="flex min-w-0 items-center gap-1.5 type-body-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          const content = (
            <>
              {homeIcon && index === 0 && (
                <House aria-hidden="true" className="size-4 shrink-0" />
              )}
              <span className="truncate">{item.label}</span>
            </>
          );

          return (
            <li
              key={index}
              className={cn(
                "min-w-0 items-center gap-1.5",
                compact && !isLast ? "hidden xl:flex" : "flex",
              )}
            >
              {index > 0 && (
                <ChevronRight
                  aria-hidden="true"
                  className={cn(
                    "size-4 shrink-0 text-fg-muted rtl:rotate-180",
                    compact && isLast && "hidden xl:block",
                  )}
                />
              )}

              {isLast ? (
                <span
                  aria-current="page"
                  className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-brand-primary"
                >
                  {content}
                </span>
              ) : item.href ? (
                renderLink(item.href, content, LINK_CLASS)
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-fg-secondary">
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
