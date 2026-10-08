import {
  cn,
} from "../../lib/cn";

import {
  followInApp,
  type BrandNavigate,
  type BrandNavItem,
} from "../brand-sidebar/nav-types";

/*
 * ==========================================
 * BOTTOM TAB BAR (phones)
 * ==========================================
 *
 * The phone version of BrandSidebar: a
 * floating brand-coloured bar at the bottom,
 * icon + short label, the active tab as a
 * white bubble. Hidden from md up.
 *
 * Leaves room for the phone's home bar
 * (safe-area inset). Give the page bottom
 * padding (pb-28) so nothing hides under it.
 */
export interface BottomTabBarProps {
  ariaLabel: string;
  items: BrandNavItem[];
  onNavigate?: BrandNavigate;
  className?: string;
}

export function BottomTabBar({
  ariaLabel,
  items,
  onNavigate,
  className,
}: BottomTabBarProps) {
  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        "fixed inset-x-3 bottom-3 z-40 md:hidden",
        "pb-[env(safe-area-inset-bottom)]",
        className,
      )}
    >
      <ul className="bg-profile flex items-stretch justify-between gap-1 rounded-3xl p-1.5 text-profile-fg shadow-xl shadow-black/25">
        {items.map((item) => (
          <li
            key={item.key}
            className="min-w-0 flex-1"
          >
            <a
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              onClick={(event) => {
                if (onNavigate && followInApp(event)) {
                  event.preventDefault();
                  onNavigate(item, event);
                }
              }}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
                item.active
                  ? "bg-white text-brand-primary shadow-md"
                  : "text-profile-fg-muted hover:bg-white/10 hover:text-profile-fg",
              )}
            >
              <span
                aria-hidden="true"
                className="inline-flex [&>svg]:size-5"
              >
                {item.icon}
              </span>
              <span className="w-full truncate text-center text-[0.6875rem] font-semibold leading-4">
                {item.label}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
