import type {
  ReactNode,
} from "react";

import {
  CalendarClock,
  CalendarRange,
  HandCoins,
  ShieldAlert,
} from "lucide-react";

import {
  formatDay,
  formatMonth,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Meter,
  StatusBadge,
} from "@onsetway/ui";

import {
  ADVANCE_TONE,
  eligibilityReasonKey,
  repaidPercent,
} from "../advance-logic";

import type {
  Advance,
  AdvanceStatus,
  EligibilityReason,
  Installment,
} from "../advances.types";

/*
 * ==========================================
 * ADVANCES — SHARED BITS
 * ==========================================
 *
 * Used by «My account», the HR list, the
 * advance page and the employee file.
 */
export function useAdvanceLocale() {
  return i18n.resolvedLanguage ?? "en";
}

/*
 * Exact to 4 decimals ("33.3333"), grouped in
 * the user's language.
 */
export function formatAdvanceAmount(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value);
}

export function monthText(period: string, locale: string): string {
  return formatMonth(`${period}-01`, locale);
}

export function AdvanceStatusBadge({
  status,
}: {
  status: AdvanceStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  return (
    <StatusBadge status={ADVANCE_TONE[status]}>
      {t(`statuses.${status}`)}
    </StatusBadge>
  );
}

/*
 * "Repaid 40 of 100 · 60 left" with a bar —
 * once the money was paid out.
 */
export function RepaymentProgress({
  advance,
}: {
  advance: Pick<Advance, "amount" | "remaining">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    useAdvanceLocale();

  const percent =
    repaidPercent(advance);

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 type-caption">
        <span className="text-fg-secondary">
          {t("card.repaid", {
            paid: formatAdvanceAmount(advance.amount - advance.remaining, locale),
            amount: formatAdvanceAmount(advance.amount, locale),
          })}
        </span>
        <span className="font-semibold tabular-nums text-fg">
          {t("card.left", { amount: formatAdvanceAmount(advance.remaining, locale) })}
        </span>
      </div>
      <Meter
        value={percent}
        max={100}
        label={t("card.repaidLabel")}
        tone={percent >= 100 ? "success" : "brand"}
      />
    </div>
  );
}

/*
 * How it's paid back, in a line: "3 monthly
 * installments from October 2026" / "One
 * payment in October 2026" / "Paid back in
 * cash".
 */
export function planText(
  advance: Pick<Advance, "planType" | "installmentsCount" | "firstDueMonth"> & Partial<Pick<Advance, "percentOfSalary" | "percentageBase">>,
  t: (key: string, values?: Record<string, unknown>) => string,
  locale: string,
): string | null {
  if (!advance.planType) return null;

  const month = advance.firstDueMonth ? monthText(advance.firstDueMonth, locale) : "";

  if (advance.planType === "installments") {
    return t("plan.installmentsText", { count: advance.installmentsCount ?? 0, month });
  }

  if (advance.planType === "single_payment") return t("plan.singleText", { month });

  if (advance.planType === "percent_salary") {
    return t(advance.percentageBase === "net" ? "plan.percentNetText" : "plan.percentText", {
      percent: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(advance.percentOfSalary ?? 0),
      month,
    });
  }

  return t("plan.cashText");
}

const LINE_TONE: Record<Installment["status"], "success" | "pending" | "inactive"> = {
  paid: "success",
  upcoming: "pending",
  cancelled: "inactive",
};

/*
 * The repayment schedule: month, expected,
 * paid, left, status. A partly paid
 * installment shows what's still due.
 */
export function InstallmentsTable({
  lines,
  renderRun,
  renderAction,
  isOverdue,
}: {
  lines: readonly Installment[];
  /*
   * W3 §4: a per-line button (defer) on
   * manager screens.
   */
  renderAction?: (line: Installment) => ReactNode;
  /*
   * W3 §3: highlight a line whose month passed
   * without a full deduction.
   */
  isOverdue?: (line: Installment) => boolean;
  /*
   * A link to the payroll run that deducted
   * the installment (manager screens).
   */
  renderRun?: (runId: string) => ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    useAdvanceLocale();

  if (lines.length === 0) {
    return (
      <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center type-body-sm text-fg-secondary">
        {t("installments.none")}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full min-w-[32rem] text-start type-body-sm">
        <thead className="bg-surface-muted/60 type-caption text-fg-secondary">
          <tr>
            <th className="px-3 py-2 text-start font-semibold">#</th>
            <th className="px-3 py-2 text-start font-semibold">{t("installments.month")}</th>
            <th className="px-3 py-2 text-end font-semibold">{t("installments.expected")}</th>
            <th className="px-3 py-2 text-end font-semibold">{t("installments.paid")}</th>
            <th className="px-3 py-2 text-end font-semibold">{t("installments.left")}</th>
            <th className="px-3 py-2 text-start font-semibold">{t("installments.status")}</th>
            {renderAction && <th className="px-3 py-2"><span className="sr-only">{t("installments.status")}</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-table-divider">
          {lines.map((line) => (
            <tr
              key={line.id}
              className={line.status === "cancelled" ? "opacity-60" : isOverdue?.(line) ? "bg-danger/5" : undefined}
            >
              <td className="px-3 py-2.5 tabular-nums text-fg-muted">{line.number}</td>
              <td className="px-3 py-2.5 font-medium text-fg">{monthText(line.month, locale)}</td>
              <td className="px-3 py-2.5 text-end tabular-nums">{formatAdvanceAmount(line.expected, locale)}</td>
              <td className="px-3 py-2.5 text-end tabular-nums text-success">{line.paid > 0 ? formatAdvanceAmount(line.paid, locale) : "—"}</td>
              <td className="px-3 py-2.5 text-end font-semibold tabular-nums text-fg">{line.left > 0 && line.status !== "cancelled" ? formatAdvanceAmount(line.left, locale) : "—"}</td>
              <td className="px-3 py-2.5">
                <StatusBadge status={LINE_TONE[line.status]}>
                  {t(line.status === "upcoming" && line.paid > 0 ? "installments.partly" : `installments.statuses.${line.status}`)}
                </StatusBadge>
                {line.payrollRunId && renderRun ? <span className="ms-2">{renderRun(line.payrollRunId)}</span> : null}
              </td>
              {renderAction && <td className="px-3 py-2.5 text-end">{renderAction(line)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/*
 * One advance: number, amount, status, how
 * it's paid back, progress once paid out,
 * reason, rejection — and the buttons the page
 * allows.
 */
export function AdvanceCard({
  advance,
  showEmployee = false,
  actions,
  onOpen,
  children,
}: {
  advance: Advance;
  showEmployee?: boolean;
  actions?: ReactNode;
  onOpen?: () => void;
  /*
   * Extra content under the summary (e.g. the
   * installments in «My account»).
   */
  children?: ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    useAdvanceLocale();

  const plan =
    planText(advance, t, locale);

  const paidOut =
    advance.status === "disbursed" || advance.status === "settled";

  const title = (
    <span className="inline-flex items-baseline gap-1.5">
      <span className="text-[1.25rem] font-extrabold tabular-nums">{formatAdvanceAmount(advance.amount, locale)}</span>
      <span className="type-caption font-medium text-fg-muted">{t("card.amountUnit")}</span>
    </span>
  );

  return (
    <li className={`space-y-3 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none ${advance.status === "cancelled" || advance.status === "rejected" ? "opacity-80" : ""}`}>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-primary [&>svg]:size-5"
        >
          <HandCoins />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="type-caption text-fg-muted">
            {showEmployee && (
              <>
                <bdi className="font-semibold text-fg-secondary">{advance.employeeName}</bdi>
                {" · "}
              </>
            )}
            <bdi
              dir="ltr"
              className="whitespace-nowrap font-mono"
            >
              {advance.number}
            </bdi>
          </p>
          {onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className="text-start text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {title}
            </button>
          ) : (
            <p className="text-fg">{title}</p>
          )}
        </div>
        <AdvanceStatusBadge status={advance.status} />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 type-body-sm text-fg-secondary">
        <span className="inline-flex items-center gap-1.5">
          <CalendarRange
            aria-hidden="true"
            className="size-4 text-fg-muted"
          />
          {t("card.requested", { date: formatDay(advance.createdAt.slice(0, 10), locale, { day: "numeric", month: "short", year: "numeric" }) })}
        </span>
        {advance.neededBy && (
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock
              aria-hidden="true"
              className="size-4 text-fg-muted"
            />
            {t("card.neededBy", { date: formatDay(advance.neededBy, locale, { day: "numeric", month: "short" }) })}
          </span>
        )}
        {plan && <span className="font-medium text-fg">{plan}</span>}
      </div>

      {paidOut && <RepaymentProgress advance={advance} />}

      {advance.reason && (
        <p
          dir="auto"
          className="rounded-xl bg-surface-muted px-3 py-2 type-body-sm text-fg-secondary"
        >
          {advance.reason}
        </p>
      )}

      {advance.status === "rejected" && advance.rejectionReason && (
        <p className="type-caption text-danger">
          {t("card.rejectedBecause", { reason: advance.rejectionReason })}
        </p>
      )}

      {children}

      {actions && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
          {actions}
        </div>
      )}
    </li>
  );
}

/*
 * W3 §1: why a request is outside the advance
 * policy, one line per reason (with the
 * suggested number of installments when the
 * salary left would be too low) and the most
 * allowed.
 */
export function EligibilityReasonsList({
  reasons,
  maxAllowed,
}: {
  reasons: readonly EligibilityReason[];
  maxAllowed?: number | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    useAdvanceLocale();

  return (
    <ul className="list-disc space-y-0.5 ps-5 type-body-sm">
      {reasons.map((reason) => (
        <li key={reason.code}>
          {t(eligibilityReasonKey(reason.code))}
          {reason.suggestedInstallments ? ` — ${t("eligibility.suggested", { count: reason.suggestedInstallments })}` : null}
        </li>
      ))}
      {maxAllowed !== null && maxAllowed !== undefined && (
        <li className="font-semibold">{t("eligibility.maxAllowed", { amount: formatAdvanceAmount(maxAllowed, locale) })}</li>
      )}
    </ul>
  );
}

/*
 * The reasons in a banner: red when the
 * policy blocks, amber when it only warns.
 */
export function EligibilityNotice({
  tone,
  title,
  hint,
  reasons,
  maxAllowed,
}: {
  tone: "danger" | "warning" | "info";
  title: ReactNode;
  hint?: ReactNode;
  reasons: readonly EligibilityReason[];
  maxAllowed?: number | null;
}) {
  const box = {
    danger: "border-danger/25 bg-danger/10",
    warning: "border-warning/25 bg-warning/10",
    info: "border-info/25 bg-info/10",
  }[tone];

  const icon = {
    danger: "text-danger",
    warning: "text-warning",
    info: "text-info",
  }[tone];

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-input border px-4 py-3 type-body-sm ${box}`}
    >
      <ShieldAlert
        aria-hidden="true"
        className={`mt-0.5 size-4 shrink-0 ${icon}`}
      />
      <div className="min-w-0 flex-1 space-y-1 text-fg-secondary">
        <p className="font-medium text-fg">{title}</p>
        {reasons.length > 0 && (
          <EligibilityReasonsList
            reasons={reasons}
            maxAllowed={maxAllowed}
          />
        )}
        {hint && <p className="type-caption">{hint}</p>}
      </div>
    </div>
  );
}
