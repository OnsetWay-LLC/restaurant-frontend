import {
  ArrowUpRight,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  InfoBanner,
  Sheet,
  SheetBody,
  SheetContent,
} from "@onsetway/ui";

import {
  formatPay,
  payMonth,
  usePayLocale,
} from "@onsetway/self-service";

import type {
  PayrollProblem,
} from "../payroll-problems";

/*
 * What stopped a step, who is in the way, and
 * a link to where it's fixed.
 */
export function ProblemSheet({
  problem,
  period,
  onOpenChange,
}: {
  problem: PayrollProblem;
  period: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    usePayLocale();

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={t(`problems.${problem.code}.title`)}
        description={payMonth(period, locale)}
        closeLabel={t("decide.close")}
      >
        <SheetBody className="space-y-4">
          <InfoBanner
            tone="warning"
            icon={<TriangleAlert />}
            title={tErrors(`server.${problem.code}`)}
            description={t(`problems.${problem.code}.hint`, { key: problem.mappingKey ?? "" })}
          />

          {problem.employees.length > 0 && (
            <ul className="divide-y divide-table-divider rounded-card border border-border">
              {problem.employees.map((employee) => (
                <li
                  key={employee.id || employee.code}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">
                      <bdi>{employee.name ?? employee.code}</bdi>
                    </p>
                    <p className="type-caption text-fg-muted">
                      <bdi>{employee.code}</bdi>
                      {employee.sheetStatus && (
                        <>
                          {" · "}
                          {t(`problems.sheetStatus.${employee.sheetStatus}`, { defaultValue: employee.sheetStatus })}
                        </>
                      )}
                      {employee.net !== null && (
                        <>
                          {" · "}
                          <span className="font-semibold text-danger">{formatPay(employee.net, locale)}</span>
                        </>
                      )}
                    </p>
                  </div>
                  {employee.id && (
                    <Link
                      to={
                        problem.code === "ATTENDANCE_NOT_APPROVED"
                          ? `/hr/employees/${employee.id}?tab=monthly`
                          : `/hr/employees/${employee.id}`
                      }
                      className="inline-flex items-center gap-1 type-body-sm font-semibold text-brand-primary hover:underline"
                    >
                      {t("problems.open")}
                      <ArrowUpRight
                        aria-hidden="true"
                        className="size-3.5 rtl:-scale-x-100"
                      />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}

          {problem.fixHref && (
            <Link
              to={problem.fixHref}
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              {t(`problems.${problem.code}.fix`)}
            </Link>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
