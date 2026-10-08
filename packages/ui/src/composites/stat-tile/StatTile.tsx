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

  /*
   * A soft colour wash for at-a-glance numbers
   * (e.g. net time green, lateness red).
   * Default: the neutral card.
   */
  tone?: StatTileTone;

  className?: string;
}

export type StatTileTone = "neutral" | "success" | "danger" | "info" | "warning";

const TONE_CARD: Record<StatTileTone, string> = {
  neutral: "",
  success: "border-success/25 bg-success/8 dark:border-success/25 dark:bg-success/10",
  danger: "border-danger/25 bg-danger/8 dark:border-danger/25 dark:bg-danger/10",
  info: "border-info/25 bg-info/8 dark:border-info/25 dark:bg-info/10",
  warning: "border-warning/25 bg-warning/8 dark:border-warning/25 dark:bg-warning/10",
};

const TONE_ICON: Record<StatTileTone, string> = {
  neutral: "",
  success: "bg-success/15 text-success ring-success/25",
  danger: "bg-danger/15 text-danger ring-danger/25",
  info: "bg-info/15 text-info ring-info/25",
  warning: "bg-warning/15 text-warning ring-warning/25",
};

const TONE_LABEL: Record<StatTileTone, string> = {
  neutral: "text-fg-muted",
  success: "text-success",
  danger: "text-danger",
  info: "text-info",
  warning: "text-warning",
};

export function StatTile({
  icon,
  label,
  value,
  valueDir,
  tone = "neutral",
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
        TONE_CARD[tone],
        className,
      )}
    >
      <IconTile
        icon={icon}
        size="lg"
        shape="circle"
        className={TONE_ICON[tone]}
      />

      <div className="min-w-0">
        <p className={cn("type-caption font-semibold uppercase tracking-wider", TONE_LABEL[tone])}>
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
