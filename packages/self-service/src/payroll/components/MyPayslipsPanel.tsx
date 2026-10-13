import {
  useState,
} from "react";

import {
  ChevronRight,
  ReceiptText,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  SegmentedControl,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
} from "@onsetway/ui";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  recentYears,
} from "../payroll-logic";

import {
  useMyPayslips,
} from "../payroll.queries";

import type {
  PayrollLine,
} from "../payroll.types";

import {
  formatPay,
  PayBreakdown,
  payMonth,
  usePayLocale,
} from "./payroll-ui";

/*
 * ==========================================
 * MY PAYSLIPS («My account» › Payslips)
 * ==========================================
 *
 * GET /hr/me/payslips?year= (any linked
 * employee, no special permission): one card
 * per approved month — the net, what was
 * earned and taken off. Opening one shows the
 * whole payslip: every earning and deduction,
 * advance installments, social security, the
 * day and hour value.
 *
 * Only approved (posted) runs show here: a
 * month still being prepared isn't final.
 */
export function MyPayslipsPanel() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const years =
    recentYears(todayDay());

  const [
    year,
    setYear,
  ] =
    useState(years[0]);

  const query =
    useMyPayslips(year);

  const [
    open,
    setOpen,
  ] =
    useState<PayrollLine | null>(null);

  const notLinked =
    query.isError && [403, 404].includes(toApiError(query.error).status ?? 0);

  const rows =
    query.data ?? [];

  return (
    <div className="space-y-4">
      <div className="w-full sm:max-w-md">
        <SegmentedControl
          aria-label={t("mine.year")}
          dir={i18n.dir()}
          size="sm"
          value={String(year)}
          onValueChange={(value) => setYear(Number(value))}
          options={years.map((entry) => ({ value: String(entry), label: new Intl.NumberFormat(locale, { useGrouping: false }).format(entry) }))}
        />
      </div>

      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : notLinked ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <ReceiptText
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("mine.notLinked")}
            description={t("mine.notLinkedHint")}
          />
        </div>
      ) : query.isError ? (
        <ErrorState
          title={t("mine.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("mine.retry")}
        />
      ) : rows.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <ReceiptText
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("mine.empty", { year })}
            description={t("mine.emptyHint")}
          />
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((slip) => (
            <li key={slip.id}>
              <button
                type="button"
                onClick={() => setOpen(slip)}
                className="group flex w-full items-center gap-4 rounded-[1.25rem] border border-border bg-surface p-4 text-start shadow-xs transition-colors hover:border-brand-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:shadow-none"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-primary [&>svg]:size-5"
                >
                  <ReceiptText />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-fg">{slip.period ? payMonth(slip.period, locale) : "—"}</span>
                  <span className="block type-caption text-fg-muted">
                    {t("mine.gross", {
                      gross: formatPay(slip.gross, locale),
                    })}
                  </span>
                </span>
                <span className="text-end">
                  <span className="block type-caption text-fg-muted">{t("breakdown.net")}</span>
                  <span className="block type-body font-bold tabular-nums text-brand-primary">{formatPay(slip.net, locale)}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-fg-muted rtl:rotate-180"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <Sheet
          open
          onOpenChange={(next) => {
            if (!next) setOpen(null);
          }}
        >
          <SheetContent
            size="md"
            title={t("mine.slipTitle", { month: open.period ? payMonth(open.period, locale) : "" })}
            description={t("mine.slipDescription")}
            closeLabel={t("mine.close")}
          >
            <SheetBody>
              <PayBreakdown line={open} />
            </SheetBody>
          </SheetContent>
        </Sheet>
      )}
    </div>
  );
}
