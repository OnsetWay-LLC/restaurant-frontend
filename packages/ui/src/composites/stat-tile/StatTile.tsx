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
 * STAT TILE
 * ==========================================
 *
 *  ( 📍 )  COUNTRY
 *          Jordan
 *
 * One key fact in a small card: an icon, a
 * small upper-case label and the value.
 * Use a few side by side (see EntityHero).
 */
export interface StatTileProps {
  icon: ReactNode;

  label: ReactNode;

  value: ReactNode;

  /*
   * e.g. "ltr" for codes, time zones.
   */
  valueDir?: "ltr" | "rtl" | "auto";

  className?: string;
}

export function StatTile({
  icon,
  label,
  value,
  valueDir,
  className,
}: StatTileProps) {
  return (
    <div
      className={cn(
        `
          flex
          min-w-0
          items-center
          gap-3.5
          rounded-card
          border
          border-border
          bg-surface
          px-4
          py-3.5
          shadow-xs
          dark:border-border/70
          dark:bg-surface-muted/40
          dark:shadow-none
        `,
        className,
      )}
    >
      <IconTile
        icon={icon}
        size="lg"
        shape="circle"
      />

      <div className="min-w-0">
        <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
          {label}
        </p>
        <p
          dir={valueDir}
          className="mt-0.5 line-clamp-2 break-words type-body font-semibold leading-snug text-fg rtl:text-end"
        >
          {value}
        </p>
      </div>
    </div>
  );
}
