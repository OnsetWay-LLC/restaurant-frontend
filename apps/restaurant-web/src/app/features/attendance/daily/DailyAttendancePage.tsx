import {
  useState,
} from "react";

import {
  CalendarCheck2,
  RefreshCw,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  StatusBadge,
  toast,
} from "@onsetway/ui";

import {
  formatBranchTime,
  formatMinutes,
} from "../../../lib/branch-time";

import {
  addDays,
  daysBetween,
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  FormField,
  Input,
} from "@onsetway/ui";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  z,
} from "zod";

import {
  ATT,
} from "@onsetway/self-service";

import {
  MAX_RANGE_DAYS,
} from "@onsetway/self-service";

import {
  useRecompute,
  useSummaries,
} from "@onsetway/self-service";

import type {
  DailySummary,
} from "@onsetway/self-service";

import {
  BranchFilter,
  DayRangeFields,
  FlagBadges,
} from "../components/attendance-ui";

import {
  useBranchZone,
  useOneBranch,
} from "../components/use-attendance-helpers";

const PAGE_SIZE = 50;

/*
 * ==========================================
 * DAILY ATTENDANCE — /attendance/daily
 * ==========================================
 *
 * GET /attendance/daily-summaries
 * (att.summary.view, v1.0 §11)
 *
 * - From / to (default: the last 7 days),
 *   branch, "Needs review" only
 * - Each day of each employee: planned shift,
 *   first in / last out (branch time), net vs
 *   required, late, early leave, overtime, the
 *   day type, and what needs review (absent,
 *   no check-out, break closed by itself,
 *   punches out of order)
 * - Recompute (att.summary.recompute): branch +
 *   range ≤ 62 days → "14 days recomputed"
 */
export function DailyAttendancePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canRecompute =
    useCan(ATT.summaryRecompute);

  const list =
    useListUrlState([
      "branch",
      "from",
      "to",
      "review",
      "employee",
    ]);

  const today =
    todayDay();

  const from =
    list.filters.from ??
    addDays(today, -6);

  const to =
    list.filters.to ??
    today;

  const review =
    list.filters.review === "1";

  const query =
    useSummaries({
      branchId:
        list.filters.branch ??
        undefined,
      employeeId:
        list.filters.employee ??
        undefined,
      from,
      to,
      status: review
        ? "flagged_for_review"
        : undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const [
    recomputing,
    setRecomputing,
  ] =
    useState(false);

  const rows =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  return (
    <>
      <ListPageTemplate
        title={t("daily.title")}
        description={t(
          "daily.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        primaryAction={
          canRecompute ? (
            <Button
              variant="outline"
              onClick={() =>
                setRecomputing(true)
              }
            >
              <RefreshCw
                aria-hidden="true"
                className="size-4"
              />
              {t("daily.recompute.open")}
            </Button>
          ) : undefined
        }
        filters={
          <ChoiceChip
            selected={review}
            onClick={() =>
              list.setFilter(
                "review",
                review
                  ? null
                  : "1",
              )
            }
          >
            {t("daily.needsReview")}
          </ChoiceChip>
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <DayRangeFields
              from={from}
              to={to}
              onChange={(range) =>
                list.setFilters({
                  from: range.from,
                  to: range.to,
                })
              }
            />
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) =>
                list.setFilter(
                  "branch",
                  next,
                )
              }
            />
          </div>
        }
        status={
          query.isPending
            ? "loading"
            : query.isError
              ? "error"
              : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={
          review ||
          Boolean(list.filters.branch) ||
          Boolean(list.filters.employee)
        }
        onClearFilters={() =>
          list.setFilters({
            review: null,
            branch: null,
            employee: null,
          })
        }
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <CalendarCheck2
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("daily.empty.title"),
          description: t(
            "daily.empty.description",
          ),
        }}
        pagination={{
          page: Math.min(
            list.page,
            pageCount,
          ),
          pageCount,
          onPageChange:
            list.setPage,
        }}
      >
        <ul
          className={`divide-y divide-table-divider ${
            query.isPlaceholderData
              ? "opacity-60"
              : ""
          }`}
        >
          {rows.map(
            (row) => (
              <SummaryRow
                key={row.key}
                row={row}
                locale={locale}
              />
            ),
          )}
        </ul>
      </ListPageTemplate>

      {recomputing && (
        <RecomputeSheet
          defaultBranchId={
            list.filters.branch
          }
          from={from}
          to={to}
          onOpenChange={setRecomputing}
        />
      )}
    </>
  );
}

export function SummaryRow({
  row,
  locale,
  showEmployee = true,
}: {
  row: DailySummary;
  locale: string;
  showEmployee?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const zone =
    useBranchZone(row.branchId);

  const time = (iso: string | null) =>
    formatBranchTime(iso, zone, locale);

  return (
    <li className="grid gap-3 px-4 py-3.5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.4fr)] lg:items-center lg:gap-6">
      <div className="min-w-0 space-y-1">
        {showEmployee ? (
          <Link
            to={`/hr/employees/${row.employeeId}?tab=attendance`}
            className="block truncate font-semibold text-fg hover:text-brand-primary"
          >
            {row.employeeName}
          </Link>
        ) : null}
        <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg-secondary">
          {formatDay(row.workDate, locale, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
          {row.dayType !== "normal_day" && (
            <StatusBadge status="info">
              {t(`dayTypes.${row.dayType}`)}
            </StatusBadge>
          )}
        </p>
      </div>

      <div className="type-body-sm text-fg-secondary">
        <p>
          {row.plannedStart
            ? t("daily.planned", {
                from: time(row.plannedStart),
                to: time(row.plannedEnd),
              })
            : t("daily.noShift")}
        </p>
        <p className="font-medium text-fg">
          {t("daily.actual", {
            from: time(row.firstIn),
            to: time(row.lastOut),
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 lg:justify-end">
        <Metric
          label={t("daily.net")}
          value={`${formatMinutes(row.net, locale)} / ${formatMinutes(row.standard, locale)}`}
        />
        {row.late > 0 && (
          <Metric
            label={t("daily.late")}
            value={formatMinutes(row.late, locale)}
            tone="warning"
          />
        )}
        {row.earlyLeave > 0 && (
          <Metric
            label={t("daily.earlyLeave")}
            value={formatMinutes(row.earlyLeave, locale)}
            tone="warning"
          />
        )}
        {row.overtime > 0 && (
          <Metric
            label={t("daily.overtime")}
            value={formatMinutes(row.overtime, locale)}
            tone="success"
          />
        )}
        <FlagBadges flags={row.flags} />
      </div>
    </li>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warning" | "success";
}) {
  return (
    <span className="type-caption text-fg-secondary">
      {label}{" "}
      <span
        className={`font-semibold tabular-nums ${
          tone === "warning"
            ? "text-warning"
            : tone === "success"
              ? "text-success"
              : "text-fg"
        }`}
      >
        {value}
      </span>
    </span>
  );
}

/*
 * POST /attendance/daily-summaries/recompute
 * (att.summary.recompute): branch, range ≤ 62
 * days, optionally one employee.
 */
const recomputeSchema = z
  .object({
    branchId: z.string().min(1, "templates.form.branchRequired"),
    from: z.string().min(1, "schedule.bulk.fromRequired"),
    to: z.string().min(1, "schedule.bulk.toRequired"),
  })
  .superRefine((v, context) => {
    const days = v.from && v.to ? daysBetween(v.from, v.to) : 0;

    if (days < 0) context.addIssue({ code: "custom", path: ["to"], message: "schedule.bulk.toBeforeFrom" });
    else if (days + 1 > MAX_RANGE_DAYS) context.addIssue({ code: "custom", path: ["to"], message: "schedule.bulk.tooLong" });
  });

function RecomputeSheet({
  defaultBranchId,
  from,
  to,
  onOpenChange,
}: {
  defaultBranchId: string | null;
  from: string;
  to: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const oneBranch =
    useOneBranch(defaultBranchId);

  const recompute =
    useRecompute();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<z.infer<typeof recomputeSchema>>({
      schema: recomputeSchema,
      defaultValues: {
        branchId:
          oneBranch,
        from,
        to,
      },
      fieldCodes: {
        DATE_RANGE_TOO_LONG:
          "to",
        INVALID_DATE_RANGE:
          "to",
      },
    });

  const {
    errors,
    isSubmitting,
  } =
    form.formState;

  const onSubmit =
    submit(
      async (values) => {
        const count =
          await recompute.mutateAsync({
            branch_id: values.branchId,
            date_from: values.from,
            date_to: values.to,
          });

        toast.success(
          t("daily.recompute.done", {
            count,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("daily.recompute.title")}
      description={t(
        "daily.recompute.description",
        {
          max: MAX_RANGE_DAYS,
        },
      )}
      submitLabel={t("daily.recompute.submit")}
      isSubmitting={isSubmitting}
      isDirty={false}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <BranchFilter
        allowAll={false}
        value={form.watch("branchId")}
        onChange={(next) =>
          form.setValue(
            "branchId",
            next ?? "",
          )
        }
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="recompute-from"
          label={t("filters.from")}
          required
          error={fieldErrorText(
            errors.from,
            t,
          )}
        >
          <Input
            id="recompute-from"
            type="date"
            isInvalid={Boolean(
              errors.from,
            )}
            {...form.register(
              "from",
            )}
          />
        </FormField>
        <FormField
          id="recompute-to"
          label={t("filters.to")}
          required
          error={fieldErrorText(
            errors.to,
            t,
          )}
        >
          <Input
            id="recompute-to"
            type="date"
            isInvalid={Boolean(
              errors.to,
            )}
            {...form.register(
              "to",
            )}
          />
        </FormField>
      </div>
    </FormSheet>
  );
}
