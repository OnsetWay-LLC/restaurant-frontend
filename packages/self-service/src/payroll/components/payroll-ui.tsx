import type {
  ReactNode,
} from "react";

import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Wallet,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  formatMonth,
} from "@onsetway/app-kit";

import {
  lineBreakdown,
  RUN_TONE,
} from "../payroll-logic";

import type {
  PayComponent,
  PayrollLine,
  RunStatus,
} from "../payroll.types";

export function usePayLocale() {
  return i18n.resolvedLanguage ?? "en";
}

/*
 * Money in the run's currency, 2–3 decimals
 * (fils), grouped in the user's language.
 */
export function formatPay(value: number, locale: string, currency = "JOD"): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(value);
  } catch {
    return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(value);
  }
}

/*
 * "2026-09" → "September 2026".
 */
export function payMonth(period: string, locale: string): string {
  return formatMonth(`${period}-01`, locale);
}

export function RunStatusBadge({
  status,
}: {
  status: RunStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  return (
    <StatusBadge status={RUN_TONE[status]}>
      {t(`statuses.${status}`)}
    </StatusBadge>
  );
}

/*
 * A component's name: known codes in the
 * user's language, the rest (an allowance's
 * name, a bonus reason) as the server wrote it.
 */
export function useComponentLabel() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  return (component: PayComponent) => {
    if (component.code === "allowance" || component.code === "bonus" || component.code === "recurring_bonus" || component.code === "penalty") {
      return component.label || t(`components.${component.code}`);
    }

    return t(`components.${component.code}`, { defaultValue: component.label });
  };
}

function Group({
  title,
  icon,
  tone,
  rows,
  total,
  totalLabel,
  currency,
  renderExtra,
}: {
  title: string;
  icon: ReactNode;
  tone: "success" | "danger" | "neutral";
  rows: PayComponent[];
  total?: number;
  totalLabel?: string;
  currency: string;
  renderExtra?: (component: PayComponent) => ReactNode;
}) {
  const locale =
    usePayLocale();

  const label =
    useComponentLabel();

  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const color =
    tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "text-fg-secondary";

  return (
    <section className="space-y-2">
      <h3 className={`flex items-center gap-1.5 type-caption font-semibold uppercase tracking-wide ${color}`}>
        <span
          aria-hidden="true"
          className="[&>svg]:size-3.5"
        >
          {icon}
        </span>
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="type-body-sm text-fg-muted">—</p>
      ) : (
        <ul className="divide-y divide-table-divider rounded-2xl border border-border">
          {rows.map((component, index) => (
            <li
              key={`${component.code}-${component.sourceId ?? index}`}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5"
            >
              <span className="min-w-0 type-body-sm text-fg">
                <bdi>{label(component)}</bdi>
                {component.days !== null && component.days > 0 && (
                  <span className="ms-1.5 type-caption text-fg-muted">{t("breakdown.days", { count: component.days })}</span>
                )}
                {renderExtra?.(component)}
              </span>
              <span className={`type-body-sm font-semibold tabular-nums ${tone === "danger" ? "text-danger" : "text-fg"}`}>
                {tone === "danger" ? "−" : ""}
                {formatPay(component.amount, locale, currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {total !== undefined && totalLabel && (
        <p className="flex items-center justify-between px-1 type-body-sm font-semibold text-fg">
          <span>{totalLabel}</span>
          <span className="tabular-nums">{formatPay(total, locale, currency)}</span>
        </p>
      )}
    </section>
  );
}

/*
 * ==========================================
 * ONE SALARY, EXPLAINED (payslip)
 * ==========================================
 *
 * What was earned (base, allowances,
 * overtime, bonuses), what was taken off
 * (attendance, penalties, the employee's
 * social security, advance installments) and
 * the net — then, apart, what the company
 * pays on top (its social security share).
 *
 * `renderExtra`: a link next to a component
 * (e.g. the bonus or the advance it came
 * from) on the manager screens.
 */
export function PayBreakdown({
  line,
  currency = "JOD",
  renderExtra,
}: {
  line: PayrollLine;
  currency?: string;
  renderExtra?: (component: PayComponent) => ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const parts =
    lineBreakdown(line);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3.5">
        <span className="inline-flex items-center gap-2 type-body font-semibold text-fg">
          <Wallet
            aria-hidden="true"
            className="size-5 text-brand-primary"
          />
          {t("breakdown.net")}
        </span>
        <span className="type-section-title font-bold tabular-nums text-brand-primary">{formatPay(line.net, locale, currency)}</span>
      </div>

      <Group
        title={t("breakdown.earnings")}
        icon={<ArrowUpRight />}
        tone="success"
        rows={parts.earnings}
        total={parts.totalEarnings}
        totalLabel={t("breakdown.totalEarnings")}
        currency={currency}
        renderExtra={renderExtra}
      />

      <Group
        title={t("breakdown.deductions")}
        icon={<ArrowDownRight />}
        tone="danger"
        rows={parts.deductions}
        total={parts.totalDeductions}
        totalLabel={t("breakdown.totalDeductions")}
        currency={currency}
        renderExtra={renderExtra}
      />

      {parts.info.length > 0 && (
        <div className="space-y-1.5">
          <Group
            title={t("breakdown.company")}
            icon={<Building2 />}
            tone="neutral"
            rows={parts.info}
            currency={currency}
          />
          <p className="px-1 type-caption text-fg-muted">{t("breakdown.companyHint")}</p>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-surface-muted/60 p-4 type-body-sm sm:grid-cols-4">
        <div>
          <dt className="type-caption text-fg-muted">{t("breakdown.payableDays")}</dt>
          <dd className="font-semibold tabular-nums text-fg">{new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(line.payableDays)}</dd>
        </div>
        <div>
          <dt className="type-caption text-fg-muted">{t("breakdown.dayValue")}</dt>
          <dd className="font-semibold tabular-nums text-fg">{formatPay(line.dayValue, locale, currency)}</dd>
        </div>
        <div>
          <dt className="type-caption text-fg-muted">{t("breakdown.hourValue")}</dt>
          <dd className="font-semibold tabular-nums text-fg">{formatPay(line.hourValue, locale, currency)}</dd>
        </div>
        <div>
          <dt className="type-caption text-fg-muted">{t("breakdown.ssBase")}</dt>
          <dd className="font-semibold tabular-nums text-fg">{formatPay(line.ssBase, locale, currency)}</dd>
        </div>
      </dl>
    </div>
  );
}
