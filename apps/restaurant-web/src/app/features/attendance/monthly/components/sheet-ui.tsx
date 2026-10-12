import {
  ChevronRight,
  TriangleAlert,
  Undo2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  AttendanceBar,
  SheetFigures,
  SheetStatusBadge,
  type MonthlySheet,
} from "@onsetway/self-service";

/*
 * One employee's sheet in the list; the whole
 * row opens the sheet.
 */
export function SheetRow({
  sheet,
}: {
  sheet: MonthlySheet;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  return (
    <li>
      <Link
        to={`/attendance/monthly-sheets/${sheet.id}`}
        className="group grid gap-3 px-4 py-4 transition-colors hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring lg:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_minmax(0,2fr)_auto] lg:items-center lg:gap-6"
      >
        <div className="min-w-0 space-y-1">
          <p className="flex flex-wrap items-center gap-2">
            <bdi className="truncate font-semibold text-fg group-hover:text-brand-primary">{sheet.employeeName}</bdi>
            <SheetStatusBadge sheet={sheet} />
          </p>
          <p className="type-caption text-fg-muted">
            <bdi>{sheet.employeeCode}</bdi>
          </p>
          {sheet.incompleteDays > 0 && sheet.status !== "approved" && (
            <p className="inline-flex items-center gap-1 type-caption font-medium text-warning">
              <TriangleAlert
                aria-hidden="true"
                className="size-3.5"
              />
              {t("row.incomplete", { count: sheet.incompleteDays })}
            </p>
          )}
          {sheet.status === "draft" && sheet.rejectionReason && (
            <p className="inline-flex items-start gap-1 type-caption text-danger">
              <Undo2
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
              />
              <span dir="auto">{t("row.returned", { reason: sheet.rejectionReason })}</span>
            </p>
          )}
        </div>

        <AttendanceBar sheet={sheet} />

        <SheetFigures sheet={sheet} />

        <ChevronRight
          aria-hidden="true"
          className="hidden size-5 text-fg-muted transition-transform group-hover:translate-x-0.5 lg:block rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
        />
      </Link>
    </li>
  );
}
