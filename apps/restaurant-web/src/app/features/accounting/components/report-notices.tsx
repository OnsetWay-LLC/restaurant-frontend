import {
  CalendarClock,
  Info,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Select,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import type {
  ClosingMode,
  ReportNoticeDto,
} from "../accounting.types";

import {
  Amount,
} from "./accounting-ui";

/*
 * ==========================================
 * WHAT A REPORT SAYS ABOUT ITSELF (§10–§11)
 * ==========================================
 *
 * - branch_analysis: lines tagged with a
 *   branch, not a whole book — debit ≠
 *   credit is expected (balance_note)
 * - to_clamped: "to" was after today
 * - not balanced when it should be: a red
 *   alert with the difference
 * - the server's warnings
 */
export function ReportNotices({
  report,
}: {
  report: Partial<ReportNoticeDto> | undefined;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  if (!report) {
    return null;
  }

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (
    <div className="space-y-3">
      {report.report_kind === "branch_analysis" && (
        <InfoBanner
          tone="info"
          icon={<Info />}
          title={t("reports.branchAnalysis.title")}
          description={report.balance_note ?? t("reports.branchAnalysis.description")}
        />
      )}
      {report.to_clamped && report.requested_to && (
        <InfoBanner
          tone="neutral"
          icon={<CalendarClock />}
          title={t("reports.toClamped", { date: formatDay(report.requested_to, locale) })}
        />
      )}
      {report.balance_expected !== false && report.is_balanced === false && (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={t("reports.unbalanced")}
          description={
            <span>
              {t("reports.difference")}: <Amount value={report.difference} strong />
            </span>
          }
        />
      )}
      {(report.warnings ?? []).map((warning) => {
        const known = t(`reports.warnings.${warning.code}`, { defaultValue: "" });

        return (
          <InfoBanner
            key={warning.code}
            tone="warning"
            icon={<TriangleAlert />}
            title={known || t("reports.warnings.generic")}
            description={known ? undefined : warning.message}
          />
        );
      })}
    </div>
  );
}

/*
 * "After closing" (default) or "as if the
 * year weren't closed" (§11).
 */
export function ClosingModeField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: ClosingMode;
  onChange: (value: ClosingMode) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <FormField
      id={id}
      label={t("reports.closingMode.label")}
      className="gap-1"
    >
      <Select
        aria-label={t("reports.closingMode.label")}
        dir={i18n.dir()}
        value={value}
        onValueChange={(next) => onChange(next as ClosingMode)}
        options={[
          { value: "after_closing", label: t("reports.closingMode.after_closing") },
          { value: "before_closing", label: t("reports.closingMode.before_closing") },
        ]}
      />
    </FormField>
  );
}
