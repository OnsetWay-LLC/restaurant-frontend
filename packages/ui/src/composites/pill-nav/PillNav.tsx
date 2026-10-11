import {
  useEffect,
  useRef,
} from "react";

import {
  cn,
} from "../../lib/cn";

import {
  followInApp,
  type BrandNavigate,
  type BrandNavItem,
} from "./nav-types";

/*
 * ==========================================
 * PILL NAV
 * ==========================================
 *
 *  ( ⌂ Home | ▦ Schedule | ✉ Requests | … )
 *
 * One rounded bar of destinations; the open
 * one sits on a soft brand pill. Too many for
 * the width (phones)? The bar scrolls sideways
 * and keeps the open one in view. Adding a
 * destination is one more item — nothing else
 * to change.
 */
export interface PillNavProps {
  items: BrandNavItem[];
  ariaLabel: string;
  onNavigate?: BrandNavigate;
  className?: string;
}

export function PillNav({
  items,
  ariaLabel,
  onNavigate,
  className,
}: PillNavProps) {
  const activeRef =
    useRef<HTMLAnchorElement | null>(null);

  const activeKey =
    items.find((item) => item.active)?.key;

  /*
   * Phones: bring the open section into view.
   */
  useEffect(() => {
    activeRef.current?.scrollIntoView?.({
      block: "nearest",
      inline: "center",
    });
  }, [activeKey]);

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "scrollbar-none max-w-full overflow-x-auto rounded-full border border-border bg-surface p-1 shadow-xs dark:shadow-none",
        className,
      )}
    >
      <ul className="flex w-max items-center gap-1">
        {items.map((item) => (
          <li key={item.key}>
            <a
              ref={item.active ? activeRef : undefined}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              onClick={(event) => {
                if (onNavigate && followInApp(event)) {
                  event.preventDefault();
                  onNavigate(item, event);
                }
              }}
              className={cn(
                "inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 type-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring [&>svg]:size-4 [&>svg]:shrink-0",
                item.active
                  ? "bg-brand-soft text-brand-primary"
                  : "text-fg-secondary hover:bg-surface-muted hover:text-fg",
              )}
            >
              <span
                aria-hidden="true"
                className="inline-flex [&>svg]:size-4"
              >
                {item.icon}
              </span>
              {item.label}
              {item.badge}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
