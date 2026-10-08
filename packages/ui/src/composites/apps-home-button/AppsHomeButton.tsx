import {
  ArrowLeft,
  LayoutGrid,
} from "lucide-react";

import {
  Tooltip,
} from "../../components/tooltip";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * APPS HOME BUTTON
 * ==========================================
 *
 * The way back to the apps page, from
 * anywhere. Each app is its own site, so it
 * is a plain link (full page load).
 *
 * appearance:
 * - icon   → ⊞ only, label in a tooltip and for
 *            screen readers (tight headers)
 * - button → ⊞ + label; label hides on phones
 * - back   → ← ⊞ label (top of a page reached
 *            from the apps page)
 *
 * The arrow turns with the reading direction.
 */
export interface AppsHomeButtonProps {
  href: string;
  label: string;
  appearance?: "icon" | "button" | "back";
  className?: string;
}

const BASE =
  "inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-button type-body-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring";

export function AppsHomeButton({
  href,
  label,
  appearance = "button",
  className,
}: AppsHomeButtonProps) {
  if (appearance === "icon") {
    return (
      <Tooltip
        content={label}
        side="bottom"
      >
        <a
          href={href}
          aria-label={label}
          className={cn(BASE, "size-10 min-h-10", className)}
        >
          <LayoutGrid
            aria-hidden="true"
            className="size-5"
          />
        </a>
      </Tooltip>
    );
  }

  if (appearance === "back") {
    return (
      <a
        href={href}
        className={cn(BASE, "px-2", className)}
      >
        <ArrowLeft
          aria-hidden="true"
          className="size-4 rtl:rotate-180"
        />
        <LayoutGrid
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        {label}
      </a>
    );
  }

  return (
    <a
      href={href}
      aria-label={label}
      className={cn(BASE, "border border-border px-2.5 sm:px-3", className)}
    >
      <LayoutGrid
        aria-hidden="true"
        className="size-4 text-brand-primary"
      />
      <span
        aria-hidden="true"
        className="hidden sm:inline"
      >
        {label}
      </span>
    </a>
  );
}
