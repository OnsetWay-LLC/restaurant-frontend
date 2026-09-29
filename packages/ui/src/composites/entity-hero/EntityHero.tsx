import type {
  ReactNode,
} from "react";

import {
  IconTile,
} from "../../components/icon-tile";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * ENTITY HERO
 * ==========================================
 *
 *  ┌──────────────────────────────────────┐
 *  │ ( 🏢 )  RESTAURANT NAME              │
 *  │         Onset Way Restaurant         │
 *  │         ─────────────                │
 *  │         LEGAL NAME                   │
 *  │         Onset Restaurant Demo        │
 *  │ [Country] [Currency] [Zone] [Updated]│
 *  └──────────────────────────────────────┘
 *
 * The summary card at the top of a profile
 * page: a big icon, a title and a subtitle
 * (each with a small upper-case label), and
 * key facts as StatTiles underneath.
 *
 * A warm brand glow in the corner; tokens
 * keep it right in light and dark.
 */
export interface EntityHeroProps {
  icon: ReactNode;

  titleLabel: ReactNode;

  title: ReactNode;

  subtitleLabel?: ReactNode;

  /*
   * Hidden when empty.
   */
  subtitle?: ReactNode;

  /*
   * StatTile elements.
   */
  stats?: ReactNode;

  className?: string;
}

export function EntityHero({
  icon,
  titleLabel,
  title,
  subtitleLabel,
  subtitle,
  stats,
  className,
}: EntityHeroProps) {
  return (
    <section
      className={cn(
        `
          relative
          overflow-hidden
          rounded-card
          border
          border-border
          bg-surface
          p-5
          shadow-sm
          sm:p-6
          dark:border-brand-primary/25
          dark:shadow-none
        `,
        className,
      )}
    >
      {/* Warm corner glow (decorative). */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          inset-0
          bg-[radial-gradient(ellipse_at_top_right,var(--color-brand-soft)_0%,transparent_65%)]
          rtl:bg-[radial-gradient(ellipse_at_top_left,var(--color-brand-soft)_0%,transparent_65%)]
          dark:bg-[radial-gradient(ellipse_at_top_right,rgb(217_119_6/0.16)_0%,transparent_60%)]
          dark:rtl:bg-[radial-gradient(ellipse_at_top_left,rgb(217_119_6/0.16)_0%,transparent_60%)]
        "
      />

      <div className="relative space-y-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <IconTile
            icon={icon}
            size="xl"
            shape="circle"
          />

          <div className="min-w-0 flex-1">
            <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
              {titleLabel}
            </p>
            <h2 className="mt-1 break-words text-2xl font-bold leading-tight text-fg sm:text-[1.75rem]">
              {title}
            </h2>

            {subtitle && (
              <div className="mt-4 max-w-md border-t border-border pt-3">
                {subtitleLabel && (
                  <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
                    {subtitleLabel}
                  </p>
                )}
                <p className="mt-1 break-words type-body font-medium text-fg">
                  {subtitle}
                </p>
              </div>
            )}
          </div>
        </div>

        {stats && (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats}
          </div>
        )}
      </div>
    </section>
  );
}
