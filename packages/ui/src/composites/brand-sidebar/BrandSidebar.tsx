import type {
  ReactNode,
} from "react";

import {
  LogOut,
} from "lucide-react";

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
 * BRAND SIDEBAR
 * ==========================================
 *
 * A light, friendly side menu on the brand
 * colour (white text) — for personal spaces
 * like «My account», not the dense admin
 * sidebar.
 *
 *   [ logo ]
 *   ● Home          ← active: white pill
 *     Schedule
 *     …
 *   ─────────
 *     Apps          ← secondary links
 *   (SN) Sara · …   [⎋]
 *
 * Wide screens: icon + label. Tablets (md):
 * icons only, label in a tooltip-like title.
 * Phones: hidden — use BottomTabBar.
 *
 * Logical sides (start / end), so it sits on
 * the right in Arabic and the left in English.
 */
export interface BrandSidebarProps {
  ariaLabel: string;
  /*
   * Logo / product name at the top.
   */
  header: ReactNode;
  items: BrandNavItem[];
  /*
   * Under a divider (e.g. "Apps").
   */
  secondaryItems?: BrandNavItem[];
  onNavigate?: BrandNavigate;
  user?: {
    name: string;
    initials: string;
    subtitle?: string;
  };
  signOutLabel?: string;
  onSignOut?: () => void;
  signingOut?: boolean;
  className?: string;
}

function NavLink({
  item,
  onNavigate,
  quiet = false,
}: {
  item: BrandNavItem;
  onNavigate?: BrandNavigate;
  quiet?: boolean;
}) {
  return (
    <a
      href={item.href}
      title={item.label}
      aria-current={item.active ? "page" : undefined}
      onClick={(event) => {
        if (onNavigate && followInApp(event)) {
          event.preventDefault();
          onNavigate(item, event);
        }
      }}
      className={cn(
        "group flex min-h-11 items-center gap-3 rounded-2xl px-3 font-medium transition-all duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
        "md:justify-center md:px-0 lg:justify-start lg:px-3.5",
        item.active
          ? "bg-white text-brand-primary shadow-lg shadow-black/15 dark:bg-white/95"
          : quiet
            ? "text-profile-fg-muted hover:bg-white/10 hover:text-profile-fg"
            : "text-profile-fg hover:bg-white/12 hover:ps-4 md:hover:ps-0 lg:hover:ps-4",
      )}
    >
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 [&>svg]:size-5"
      >
        {item.icon}
      </span>
      <span className="truncate md:sr-only lg:not-sr-only">
        {item.label}
      </span>
      {item.badge && (
        <span className="ms-auto md:hidden lg:inline">
          {item.badge}
        </span>
      )}
    </a>
  );
}

export function BrandSidebar({
  ariaLabel,
  header,
  items,
  secondaryItems = [],
  onNavigate,
  user,
  signOutLabel,
  onSignOut,
  signingOut = false,
  className,
}: BrandSidebarProps) {
  return (
    <aside
      className={cn(
        "bg-profile sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden text-profile-fg md:flex md:w-20 lg:w-64",
        "rounded-e-[2rem] shadow-xl shadow-black/10",
        className,
      )}
    >
      {/* soft decorative rings */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 top-24 size-48 rounded-full border border-white/15"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -start-20 bottom-28 size-56 rounded-full border border-white/10"
      />

      <div className="relative flex justify-center px-4 pb-4 pt-6 lg:justify-start lg:px-6">
        {header}
      </div>

      <nav
        aria-label={ariaLabel}
        className="relative flex flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-2 lg:px-4"
      >
        {items.map((item) => (
          <NavLink
            key={item.key}
            item={item}
            onNavigate={onNavigate}
          />
        ))}

        {secondaryItems.length > 0 && (
          <>
            <span
              aria-hidden="true"
              className="mx-2 my-3 h-px bg-white/20"
            />
            {secondaryItems.map((item) => (
              <NavLink
                key={item.key}
                item={item}
                onNavigate={onNavigate}
                quiet
              />
            ))}
          </>
        )}
      </nav>

      {(user || onSignOut) && (
        <div className="relative m-3 flex items-center gap-3 rounded-2xl bg-black/15 p-2.5 md:flex-col lg:m-4 lg:flex-row">
          {user && (
            <>
              <span
                aria-hidden="true"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white type-body font-bold text-brand-primary"
              >
                {user.initials}
              </span>
              <span className="min-w-0 flex-1 md:hidden lg:block">
                <span className="block truncate type-body-sm font-semibold">
                  {user.name}
                </span>
                {user.subtitle && (
                  <span className="block truncate type-caption text-profile-fg-muted">
                    {user.subtitle}
                  </span>
                )}
              </span>
            </>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              aria-label={signOutLabel}
              title={signOutLabel}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-profile-fg transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-60"
            >
              <LogOut
                aria-hidden="true"
                className="size-5 rtl:rotate-180"
              />
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
