import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * TIMELINE
 * ==========================================
 *
 *  11:29 AM  ●  In
 *            │  Main branch
 *  11:30 AM  ●  Out
 *
 * A vertical list of moments: time, a
 * coloured dot on a thin line, a title and an
 * optional line under it. Logical sides, so
 * it mirrors in RTL. Replaced entries are
 * dimmed and struck through.
 */
export type TimelineTone = "success" | "info" | "warning" | "danger" | "neutral";

export interface TimelineItem {
  key: string;
  time: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  tone?: TimelineTone;
  struck?: boolean;
}

export interface TimelineProps {
  items: TimelineItem[];
  className?: string;
}

const DOT: Record<TimelineTone, string> = {
  success: "border-success bg-success/20",
  info: "border-info bg-info/20",
  warning: "border-warning bg-warning/20",
  danger: "border-danger bg-danger/20",
  neutral: "border-border-strong bg-surface-muted",
};

const TITLE: Record<TimelineTone, string> = {
  success: "text-success",
  info: "text-info",
  warning: "text-warning",
  danger: "text-danger",
  neutral: "text-fg",
};

export function Timeline({
  items,
  className,
}: TimelineProps) {
  return (
    <ol className={cn("relative", className)}>
      {items.map((item, index) => {
        const tone =
          item.tone ??
          "neutral";

        return (
          <li
            key={item.key}
            className={cn(
              "grid grid-cols-[minmax(4.5rem,auto)_1.25rem_minmax(0,1fr)] gap-x-2",
              item.struck && "opacity-50",
            )}
          >
            <span className="pt-0.5 text-end type-body-sm font-semibold tabular-nums whitespace-nowrap text-fg">
              {item.time}
            </span>
            <span className="relative flex justify-center">
              {index < items.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute top-4 bottom-0 w-0.5 rounded-full bg-border"
                />
              )}
              <span
                aria-hidden="true"
                className={cn("relative mt-1 size-3.5 rounded-full border-2", DOT[tone])}
              />
            </span>
            <span className="min-w-0 pb-4">
              <span className={cn("block type-body-sm font-semibold", TITLE[tone], item.struck && "line-through")}>
                {item.title}
              </span>
              {item.meta && (
                <span className="block truncate type-caption text-fg-muted">
                  {item.meta}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
