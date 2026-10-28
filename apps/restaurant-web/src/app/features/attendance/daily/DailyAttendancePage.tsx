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
  toast,
} from "@onsetway/ui";

import {
  addDays,
  daysBetween,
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
  DaySummaryRow,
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
} from "../components/attendance-ui";

import {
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
        error={query.error}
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
  return (
    <DaySummaryRow
      row={row}
      locale={locale}
      employee={
        showEmployee ? (
          <Link
            to={`/hr/employees/${row.employeeId}?tab=attendance`}
            className="block truncate font-semibold text-fg hover:text-brand-primary"
          >
            {row.employeeName}
          </Link>
        ) : undefined
      }
    />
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
