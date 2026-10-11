import {
  useState,
} from "react";

import {
  CircleCheck,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  InfoBanner,
  Sheet,
  SheetBody,
  SheetContent,
  StatTile,
} from "@onsetway/ui";

import {
  formatDays,
  useRunConversion,
  type ConversionResultDto,
} from "@onsetway/self-service";

import {
  formatMinutes,
} from "../../../../lib/calendar-day";

import {
  PeriodJobSheet,
} from "./PeriodJobSheet";

/*
 * ==========================================
 * TURN SHORT LEAVES INTO DAYS (month end)
 * ==========================================
 *
 * POST /attendance/short-leave-conversion/run
 * (att.short_leave_conversion.run): per
 * employee, the month's minutes ÷ the working
 * day = days off the annual balance; without
 * balance → salary deduction; the remainder
 * carries to next month. Once per month.
 */
export function ConversionSheet({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const run =
    useRunConversion();

  const [
    result,
    setResult,
  ] =
    useState<ConversionResultDto | null>(null);

  if (result) {
    const sum = (pick: (row: ConversionResultDto["processed"][number]) => number) =>
      result.processed.reduce((total, row) => total + pick(row), 0);

    return (
      <Sheet
        open
        onOpenChange={onOpenChange}
      >
        <SheetContent
          size="md"
          title={t("conversion.resultTitle", { period: result.period })}
          closeLabel={t("ledger.close")}
        >
          <SheetBody className="space-y-4">
            <InfoBanner
              tone={result.skipped.length > 0 ? "warning" : "success"}
              icon={result.skipped.length > 0 ? <TriangleAlert /> : <CircleCheck />}
              title={t("conversion.processed", { count: result.processed.length })}
              description={
                result.skipped.length > 0
                  ? t("conversion.skipped", { count: result.skipped.length })
                  : undefined
              }
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <StatTile
                tone="info"
                icon={<CircleCheck />}
                label={t("conversion.fromLeave")}
                value={formatDays(sum((row) => Number(row.deducted_from_leave_days)), locale)}
              />
              <StatTile
                tone="danger"
                icon={<TriangleAlert />}
                label={t("conversion.fromSalary")}
                value={formatDays(sum((row) => Number(row.salary_deduction_days)), locale)}
              />
              <StatTile
                icon={<CircleCheck />}
                label={t("conversion.carried")}
                value={formatMinutes(sum((row) => row.carried_out_minutes), locale)}
              />
            </div>
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <PeriodJobSheet
      title={t("conversion.title")}
      description={t("conversion.description")}
      note={t("conversion.note")}
      submitLabel={t("conversion.run")}
      onRun={async (body) => {
        setResult(await run.mutateAsync(body));
      }}
      onOpenChange={onOpenChange}
    />
  );
}
