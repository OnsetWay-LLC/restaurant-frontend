import type {
  ReactNode,
} from "react";

import {
  AlarmClock,
  ArrowRightLeft,
  CalendarRange,
  Gift,
  MessageSquareWarning,
  Repeat,
  ScrollText,
  TrendingDown,
} from "lucide-react";

import {
  formatMonth,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  formatDays,
} from "../../leaves/leave-logic";

import {
  DISCIPLINE_TONE,
} from "../discipline-logic";

import type {
  Discipline,
  DisciplineCategory,
  DisciplineStatus,
} from "../discipline.types";

/*
 * ==========================================
 * PENALTIES & INCENTIVES — SHARED BITS
 * ==========================================
 *
 * Used by the HR screens, the employee file
 * and «My account» (same look, same words).
 */
const CATEGORY_ICON: Record<DisciplineCategory, ReactNode> = {
  warning: <MessageSquareWarning />,
  written_warning: <ScrollText />,
  deduction: <TrendingDown />,
  bonus: <Gift />,
};

const CATEGORY_TILE: Record<DisciplineCategory, string> = {
  warning: "bg-warning/12 text-warning",
  written_warning: "bg-warning/12 text-warning",
  deduction: "bg-danger/12 text-danger",
  bonus: "bg-success/12 text-success",
};

export function useDisciplineLocale() {
  return i18n.resolvedLanguage ?? "en";
}

/*
 * "Payroll month: October 2026".
 */
export function periodText(period: string, locale: string): string {
  return formatMonth(`${period}-01`, locale);
}

export function DisciplineStatusBadge({
  status,
}: {
  status: DisciplineStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  return (
    <StatusBadge status={DISCIPLINE_TONE[status]}>
      {t(`statuses.${status}`)}
    </StatusBadge>
  );
}

export function CategoryIcon({
  category,
  className = "size-10",
}: {
  category: DisciplineCategory;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-xl [&>svg]:size-5 ${CATEGORY_TILE[category]} ${className}`}
    >
      {CATEGORY_ICON[category]}
    </span>
  );
}

/*
 * "− 20" / "+ 40" / "− half a day" / "+ 2 days";
 * nothing for a warning.
 */
export function DisciplineValue({
  row,
}: {
  row: Pick<Discipline, "type" | "amount" | "days">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const locale =
    useDisciplineLocale();

  /*
   * The sign stays glued to the number in
   * every direction ("+25", "−0.5"): an LTR
   * isolate around both.
   */
  const signed = (value: string) =>
    `⁦${row.type === "incentive" ? "+" : "−"}${value}⁩`;

  const pill = `inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 type-body-sm font-bold tabular-nums ${
    row.type === "incentive" ? "bg-success/12 text-success" : "bg-danger/12 text-danger"
  }`;

  if (row.amount !== null) {
    return (
      <span className={pill}>
        {signed(new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(row.amount))}
        <span className="type-caption font-medium">{t("card.amountUnit")}</span>
      </span>
    );
  }

  if (row.days !== null) {
    return (
      <span className={pill}>
        {t("card.days", { count: row.days, days: signed(formatDays(row.days, locale)) })}
      </span>
    );
  }

  return null;
}

/*
 * Moved from a closed month / recurring /
 * made by the lateness policy.
 */
export function DisciplineTags({
  row,
}: {
  row: Pick<Discipline, "movedFrom" | "recurring" | "source" | "latenessCount">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const locale =
    useDisciplineLocale();

  const tag = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 type-caption font-medium [&>svg]:size-3.5";

  return (
    <>
      {row.recurring && (
        <span className={`${tag} bg-success/10 text-success`}>
          <Repeat aria-hidden="true" />
          {t("card.recurring")}
        </span>
      )}
      {row.source === "lateness_policy" && (
        <span className={`${tag} bg-warning/10 text-warning`}>
          <AlarmClock aria-hidden="true" />
          {row.latenessCount ? t("card.fromLateness", { count: row.latenessCount }) : t("card.fromLatenessShort")}
        </span>
      )}
      {row.movedFrom && (
        <span className={`${tag} bg-info/10 text-info`}>
          <ArrowRightLeft aria-hidden="true" />
          {t("card.movedFrom", { month: periodText(row.movedFrom, locale) })}
        </span>
      )}
    </>
  );
}

/*
 * One penalty or incentive: what (with its
 * colour), the value, the payroll month, the
 * reason, the status — and the buttons the
 * page allows.
 */
export function DisciplineCard({
  row,
  showEmployee = false,
  actions,
  onOpen,
}: {
  row: Discipline;
  showEmployee?: boolean;
  actions?: ReactNode;
  onOpen?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const locale =
    useDisciplineLocale();

  const title = t(`categories.${row.category}`);

  return (
    <li className={`space-y-3 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none ${row.status === "cancelled" ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-3">
        <CategoryIcon category={row.category} />
        <div className="min-w-0 flex-1 space-y-0.5">
          {showEmployee && (
            <p className="type-caption text-fg-muted">
              <bdi className="font-semibold text-fg-secondary">{row.employeeName}</bdi>
              {" · "}
              <bdi
                dir="ltr"
                className="whitespace-nowrap"
              >
                {row.employeeCode}
              </bdi>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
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
            <DisciplineValue row={row} />
          </div>
        </div>
        <DisciplineStatusBadge status={row.status} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 type-body-sm text-fg-secondary">
        <span className="inline-flex items-center gap-1.5">
          <CalendarRange
            aria-hidden="true"
            className="size-4 text-fg-muted"
          />
          {t("card.period", { month: periodText(row.period, locale) })}
        </span>
        <DisciplineTags row={row} />
      </div>

      {row.reason && (
        <p
          dir="auto"
          className="rounded-xl bg-surface-muted px-3 py-2 type-body-sm text-fg-secondary"
        >
          {row.reason}
        </p>
      )}

      {row.status === "rejected" && row.rejectionReason && (
        <p className="type-caption text-danger">
          {t("card.rejectedBecause", { reason: row.rejectionReason })}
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
