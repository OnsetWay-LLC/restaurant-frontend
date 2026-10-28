import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

export type StatusBadgeStatus =
  | "active"
  | "inactive"
  | "pending"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "locked";

export interface StatusBadgeProps {
  status: StatusBadgeStatus;

  children: ReactNode;

  /*
   * Small icon instead of the dot (e.g. a
   * movement type: ↓ receive, ↑ issue).
   */
  icon?: ReactNode;

  className?: string;
}

/*
 * Tinted pill + a matching dot, so the state
 * reads at a glance (colour) and without
 * colour (the text). Tints come from the
 * semantic tokens, so light / dark follow.
 */
const TONE: Record<StatusBadgeStatus, { pill: string; dot: string }> = {
  active: {
    pill: "border-success/25 bg-success/10 text-success",
    dot: "bg-success",
  },
  success: {
    pill: "border-success/25 bg-success/10 text-success",
    dot: "bg-success",
  },
  inactive: {
    pill: "border-border-strong/60 bg-surface-muted text-fg-secondary",
    dot: "bg-fg-muted",
  },
  pending: {
    pill: "border-warning/25 bg-warning/10 text-warning",
    dot: "bg-warning",
  },
  warning: {
    pill: "border-warning/25 bg-warning/10 text-warning",
    dot: "bg-warning",
  },
  error: {
    pill: "border-danger/25 bg-danger/10 text-danger",
    dot: "bg-danger",
  },
  info: {
    pill: "border-info/25 bg-info/10 text-info",
    dot: "bg-info",
  },
  /*
   * Stopped by hand / closed for good (a
   * blocked batch, a locked period): the
   * strongest neutral, not a warning colour.
   */
  locked: {
    pill: "border-fg/30 bg-fg/10 text-fg",
    dot: "bg-fg",
  },
};

export function StatusBadge({
  status,
  children,
  icon,
  className,
}: StatusBadgeProps) {
  /*
   * A tone the caller didn't map (e.g. a new
   * status from the server) reads as neutral
   * instead of breaking the page.
   */
  const tone = TONE[status] ?? TONE.inactive;

  return (
    <span
      className={cn(
        `
          inline-flex
          items-center
          gap-1.5
          whitespace-nowrap
          rounded-chip
          border
          py-1
          ps-2
          pe-2.5
          type-caption
          font-semibold
        `,
        tone.pill,
        className,
      )}
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 [&>svg]:size-3.5"
        >
          {icon}
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={cn("size-1.5 shrink-0 rounded-full", tone.dot)}
        />
      )}
      {children}
    </span>
  );
}
