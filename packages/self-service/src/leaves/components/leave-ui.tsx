import type {
  ReactNode,
} from "react";

import {
  CalendarRange,
  Clock3,
  HandCoins,
  Hourglass,
} from "lucide-react";

import {
  formatDay,
  formatMinutes,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Meter,
  Skeleton,
  StatusBadge,
  useLinkedItem,
} from "@onsetway/ui";

import {
  balancePercent,
  formatDays,
  STATUS_TONE,
} from "../leave-logic";

import type {
  LeaveBalance,
  LeaveRequest,
  LeaveStatus,
  LedgerLine,
  ShortLeave,
} from "../leaves.types";

/*
 * ==========================================
 * LEAVE — SHARED BITS
 * ==========================================
 *
 * Used by «My account» and the manager
 * screens alike (same look, same words).
 */

export function useLeaveLocale() {
  return i18n.resolvedLanguage ?? "en";
}

export function LeaveStatusBadge({
  status,
}: {
  status: LeaveStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  return (
    <StatusBadge status={STATUS_TONE[status]}>
      {t(`statuses.${status}`)}
    </StatusBadge>
  );
}

function CardShell({
  title,
  status,
  lines,
  reason,
  rejection,
  employee,
  actions,
  onOpen,
  linked = false,
}: {
  title: ReactNode;
  status: LeaveStatus;
  lines: ReactNode;
  reason: string | null;
  rejection: string | null;
  employee?: ReactNode;
  actions?: ReactNode;
  onOpen?: () => void;
  linked?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const mark =
    useLinkedItem(linked);

  return (
    <li
      ref={mark.ref}
      className={`space-y-3 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none ${mark.className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          {employee}
          {onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className="text-start font-semibold text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {title}
            </button>
          ) : (
            <p className="font-semibold text-fg">{title}</p>
          )}
        </div>
        <LeaveStatusBadge status={status} />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 type-body-sm text-fg-secondary">
        {lines}
      </div>

      {reason && (
        <p
          dir="auto"
          className="rounded-xl bg-surface-muted px-3 py-2 type-body-sm text-fg-secondary"
        >
          {reason}
        </p>
      )}

      {status === "rejected" && rejection && (
        <p className="type-caption text-danger">
          {t("card.rejectedBecause", {
            reason: rejection,
          })}
        </p>
      )}

      {actions && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          {actions}
        </div>
      )}
    </li>
  );
}

function Employee({
  name,
  code,
}: {
  name: string;
  code: string;
}) {
  return (
    <p className="type-caption text-fg-muted">
      <bdi className="font-semibold text-fg-secondary">{name}</bdi>
      {" · "}
      <bdi>{code}</bdi>
    </p>
  );
}

/*
 * A leave request: type, dates, working
 * days, the part above the balance (salary
 * deduction), reason, status.
 */
export function LeaveRequestCard({
  row,
  showEmployee = false,
  actions,
  onOpen,
}: {
  row: LeaveRequest;
  showEmployee?: boolean;
  actions?: ReactNode;
  onOpen?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    useLeaveLocale();

  const day = (value: string) =>
    formatDay(value, locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

  return (
    <CardShell
      title={row.typeName}
      status={row.status}
      employee={showEmployee ? <Employee name={row.employeeName} code={row.employeeCode} /> : undefined}
      reason={row.reason}
      rejection={row.rejectionReason}
      actions={actions}
      onOpen={onOpen}
      lines={
        <>
          <span className="inline-flex items-center gap-1.5">
            <CalendarRange
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            {row.startDate === row.endDate
              ? day(row.startDate)
              : t("card.range", { from: day(row.startDate), to: day(row.endDate) })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Hourglass
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            {t("card.days", { count: row.days, days: formatDays(row.days, locale) })}
          </span>
          {row.excess > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/12 px-2.5 py-0.5 type-caption font-semibold text-warning">
              <HandCoins
                aria-hidden="true"
                className="size-3.5"
              />
              {t("card.excess", { count: row.excess, days: formatDays(row.excess, locale) })}
            </span>
          )}
          {!row.paid && (
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 type-caption font-medium">
              {t("card.unpaid")}
            </span>
          )}
        </>
      }
    />
  );
}

/*
 * A short leave: the day and the hours.
 */
export function ShortLeaveCard({
  row,
  showEmployee = false,
  actions,
  linked = false,
}: {
  row: ShortLeave;
  showEmployee?: boolean;
  actions?: ReactNode;
  /*
   * Opened from a notification (there's no
   * page for one short leave): scrolled to and
   * highlighted.
   */
  linked?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    useLeaveLocale();

  return (
    <CardShell
      title={t("card.shortTitle")}
      status={row.status}
      employee={showEmployee ? <Employee name={row.employeeName} code={row.employeeCode} /> : undefined}
      reason={row.reason}
      rejection={row.rejectionReason}
      actions={actions}
      linked={linked}
      lines={
        <>
          <span className="inline-flex items-center gap-1.5">
            <CalendarRange
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            {formatDay(row.date, locale, {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Clock3
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            <bdi dir="ltr">{row.startTime} – {row.endTime}</bdi>
            <span className="text-fg-muted">({formatMinutes(row.minutes, locale)})</span>
          </span>
          {row.convertedPeriod && (
            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 type-caption font-medium">
              {t("card.converted", { period: row.convertedPeriod })}
            </span>
          )}
        </>
      }
    />
  );
}

/*
 * One card per leave type: available of
 * allocated, a bar, and what's waiting.
 */
export function BalancesGrid({
  balances,
  loading = false,
  actions,
}: {
  balances: readonly LeaveBalance[];
  loading?: boolean;
  actions?: (balance: LeaveBalance) => ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    useLeaveLocale();

  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton
            key={index}
            className="h-28 rounded-[1.25rem]"
          />
        ))}
      </div>
    );
  }

  if (balances.length === 0) {
    return (
      <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center type-body-sm text-fg-secondary">
        {t("balances.empty")}
      </p>
    );
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {balances.map((balance) => (
        <li
          key={balance.typeId}
          className="flex flex-col gap-2 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-fg">{balance.typeName}</p>
            {!balance.paid && (
              <span className="rounded-full bg-surface-muted px-2 py-0.5 type-caption text-fg-secondary">
                {t("card.unpaid")}
              </span>
            )}
          </div>
          <p className="type-body-sm text-fg-secondary">
            <span className="text-[1.5rem] font-extrabold leading-none tabular-nums text-fg">
              {formatDays(balance.available, locale)}
            </span>{" "}
            {t("balances.of", { total: formatDays(balance.allocated, locale) })}
          </p>
          <Meter
            value={balancePercent(balance)}
            max={100}
            label={t("balances.available")}
          />
          <p className="flex flex-wrap gap-x-3 type-caption text-fg-muted">
            <span>{t("balances.used", { days: formatDays(balance.used, locale) })}</span>
            {balance.pending > 0 && (
              <span className="font-semibold text-warning">
                {t("balances.pending", { days: formatDays(balance.pending, locale) })}
              </span>
            )}
          </p>
          {actions?.(balance)}
        </li>
      ))}
    </ul>
  );
}

/*
 * The balance history: what came in (green)
 * and went out (red), and what was left.
 */
export function LedgerList({
  lines,
}: {
  lines: readonly LedgerLine[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    useLeaveLocale();

  if (lines.length === 0) {
    return (
      <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center type-body-sm text-fg-secondary">
        {t("ledger.empty")}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-table-divider">
      {lines.map((line) => (
        <li
          key={line.id}
          className="flex items-center justify-between gap-3 py-3"
        >
          <div className="min-w-0">
            <p className="type-body-sm font-semibold text-fg">
              {t(`ledger.kinds.${line.kind}`)}
              <span className="font-normal text-fg-muted"> · {line.typeName}</span>
            </p>
            <p className="type-caption text-fg-muted">
              {formatDay(line.at.slice(0, 10), locale, { day: "numeric", month: "short", year: "numeric" })}
              {line.reason && (
                <>
                  {" · "}
                  <bdi>{line.reason}</bdi>
                </>
              )}
            </p>
          </div>
          <div className="text-end">
            <p className={`font-bold tabular-nums ${line.amount >= 0 ? "text-success" : "text-danger"}`}>
              <bdi dir="ltr">
                {line.amount > 0 ? "+" : ""}
                {formatDays(line.amount, locale)}
              </bdi>
            </p>
            <p className="type-caption text-fg-muted">
              {t("ledger.after", { days: formatDays(line.balanceAfter, locale) })}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
