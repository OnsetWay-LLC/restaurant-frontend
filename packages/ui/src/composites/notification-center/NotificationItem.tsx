import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

export type NotificationTone = "brand" | "info" | "success" | "warning" | "danger" | "neutral";

const TONE: Record<NotificationTone, string> = {
  brand: "bg-brand-soft text-brand-primary",
  info: "bg-info/12 text-info",
  success: "bg-success/12 text-success",
  warning: "bg-warning/12 text-warning",
  danger: "bg-danger/12 text-danger",
  neutral: "bg-surface-muted text-fg-secondary",
};

/*
 * ==========================================
 * NOTIFICATION ITEM
 * ==========================================
 *
 * One row of a notification list:
 *   • unread dot · tinted icon · title + time
 *     on the end · one line of details · small
 *     tags ("Important", "Done") · ⋯ menu
 *
 * The title and details are one button
 * (opens what it's about); the ⋯ menu sits
 * beside it, never inside it. Unread rows are
 * bold with a dot; done rows are calmer.
 */
export interface NotificationItemProps {
  title: ReactNode;

  description?: ReactNode;

  /*
   * "5 min ago" — `timeTitle` holds the full
   * date for the tooltip.
   */
  time: ReactNode;

  timeTitle?: string;

  icon: ReactNode;

  tone?: NotificationTone;

  unread?: boolean;

  /*
   * For screen readers ("Unread").
   */
  unreadLabel?: string;

  /*
   * The task is done (someone acted on it).
   */
  muted?: boolean;

  tags?: ReactNode;

  onOpen?: () => void;

  /*
   * The ⋯ menu (RowActionsMenu).
   */
  menu?: ReactNode;

  /*
   * Tighter, for the bell's quick panel.
   */
  compact?: boolean;

  className?: string;
}

export function NotificationItem({
  title,
  description,
  time,
  timeTitle,
  icon,
  tone = "brand",
  unread = false,
  unreadLabel,
  muted = false,
  tags,
  onOpen,
  menu,
  compact = false,
  className,
}: NotificationItemProps) {
  const body = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          unread ? "bg-brand-primary" : "bg-transparent",
        )}
      />

      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full [&>svg]:size-[1.15rem]",
          compact ? "size-9" : "size-10",
          TONE[tone],
          muted && "opacity-70",
        )}
      >
        {icon}
      </span>

      <span className="min-w-0 flex-1 space-y-0.5">
        <span className="flex items-start justify-between gap-3">
          <span
            className={cn(
              "min-w-0 type-body-sm text-fg",
              unread ? "font-bold" : "font-medium",
              muted && "text-fg-secondary",
            )}
          >
            {unread && unreadLabel && <span className="sr-only">{unreadLabel}: </span>}
            {title}
          </span>
          <span
            title={timeTitle}
            className="shrink-0 whitespace-nowrap pt-0.5 type-caption tabular-nums text-fg-muted"
          >
            {time}
          </span>
        </span>

        {description && (
          <span
            dir="auto"
            className="line-clamp-2 block text-start type-caption text-fg-secondary"
          >
            {description}
          </span>
        )}

        {tags && <span className="flex flex-wrap items-center gap-1.5 pt-1">{tags}</span>}
      </span>
    </>
  );

  return (
    <div
      className={cn(
        "group relative flex items-start gap-2 rounded-2xl border transition-colors",
        compact ? "px-2 py-2.5" : "px-3 py-3",
        unread ? "border-brand-primary/15 bg-brand-soft/35" : "border-transparent hover:bg-surface-muted/50",
        className,
      )}
    >
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-start gap-3 rounded-xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {body}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-start gap-3">{body}</div>
      )}

      {menu && <div className="shrink-0 pt-0.5">{menu}</div>}
    </div>
  );
}

/*
 * A small pill under the details: "Important"
 * (red), "Waiting for you" (amber), "Done"
 * (green), "Read" (grey).
 */
export function NotificationTag({
  tone = "neutral",
  icon,
  children,
}: {
  tone?: NotificationTone;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 type-caption font-semibold [&>svg]:size-3",
        TONE[tone],
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/*
 * "Today 4" — a day heading over its items.
 */
export function NotificationGroup({
  title,
  count,
  children,
}: {
  title: ReactNode;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="space-y-1.5">
      <h3 className="flex items-center gap-2 px-1 type-caption font-bold text-fg">
        {title}
        {count !== undefined && (
          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-surface-muted px-1.5 type-caption font-semibold tabular-nums text-fg-secondary">
            {count}
          </span>
        )}
      </h3>
      <ul className="space-y-1">{children}</ul>
    </section>
  );
}
