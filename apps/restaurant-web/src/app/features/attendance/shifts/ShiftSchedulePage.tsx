import {
  useMemo,
  useState,
} from "react";

import {
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Moon,
  Plus,
  Trash2,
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
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  InfoBanner,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  formatBranchTime,
} from "../../../lib/branch-time";

import {
  addDays,
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  HR,
} from "../../hr/hr-permissions";

import {
  useEmployees,
} from "../../hr/employees/employees.queries";

import {
  ATT,
} from "@onsetway/self-service";

import {
  buildSchedule,
  isOvernight,
  weekDays,
  weekStart,
} from "@onsetway/self-service";

import {
  useAssignments,
  useDeleteAssignment,
  useTemplates,
} from "@onsetway/self-service";

import type {
  ShiftAssignment,
} from "@onsetway/self-service";

import {
  BranchFilter,
} from "../components/attendance-ui";

import {
  useBranchZone,
  useOneBranch,
} from "../components/use-attendance-helpers";

import {
  useHrErrorToast,
} from "../../hr/use-hr-error-toast";

import {
  AssignShiftSheet,
  BulkAssignSheet,
} from "./components/AssignShiftSheets";

/*
 * ==========================================
 * SHIFT SCHEDULE — /attendance/schedule
 * ==========================================
 *
 * GET /attendance/shift-assignments
 * (att.shift.view, v1.0 §8) for one branch and
 * one week (?branch=, ?week= its first day,
 * weeks start on Saturday).
 *
 * - Previous / This week / Next
 * - A row per active employee (hr.employee.view)
 *   plus anyone with a shift that week; a
 *   column per day; each shift shows its
 *   template and hours (moon = night shift)
 * - Empty cell "+" → give one shift; a shift
 *   → remove it (att.shift.assign; refused when
 *   it already has punches)
 * - "Give shifts in bulk" (≤ 62 days)
 * - Phones: one card per day instead of the grid
 */
export function ShiftSchedulePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canAssign =
    useCan(ATT.shiftAssign);

  const canSeeEmployees =
    useCan(HR.employeeView);

  const showError =
    useHrErrorToast();

  const list =
    useListUrlState([
      "branch",
      "week",
    ]);

  const branchId =
    useOneBranch(list.filters.branch);

  const zone =
    useBranchZone(branchId);

  const today =
    todayDay();

  const start =
    weekStart(
      list.filters.week ??
        today,
    );

  const days =
    weekDays(start);

  const end =
    days[6] ??
    start;

  const assignments =
    useAssignments(
      {
        branchId,
        from: start,
        to: end,
      },
      Boolean(branchId),
    );

  const templates =
    useTemplates(
      {
        branchId,
      },
      Boolean(branchId),
    );

  const employees =
    useEmployees(
      {
        page: 1,
        limit: 100,
        branchId,
        status: "active",
      },
      canSeeEmployees &&
        Boolean(branchId),
    );

  const remove =
    useDeleteAssignment();

  const [
    giving,
    setGiving,
  ] =
    useState<{ employee: { id: string; code: string; name: string }; day: string } | null>(null);

  const [
    bulk,
    setBulk,
  ] =
    useState(false);

  const [
    removing,
    setRemoving,
  ] =
    useState<ShiftAssignment | null>(null);

  const people =
    useMemo(
      () =>
        (employees.data?.items ?? []).map(
          (employee) => ({
            id: employee.id,
            code: employee.code,
            name: employee.fullName,
          }),
        ),
      [employees.data],
    );

  const rows =
    useMemo(
      () =>
        buildSchedule(
          assignments.data ?? [],
          people,
          locale,
        ),
      [assignments.data, people, locale],
    );

  const activeTemplates =
    (templates.data ?? []).filter(
      (template) => template.active,
    );

  const goWeek = (offset: number) =>
    list.setFilter(
      "week",
      offset === 0
        ? null
        : addDays(start, offset * 7),
    );

  const shift = (assignment: ShiftAssignment) => (
    <div
      key={assignment.id}
      className="group flex items-center justify-between gap-1 rounded-input border border-brand-primary/30 bg-brand-soft/60 px-2 py-1.5"
    >
      <div className="min-w-0">
        <p className="truncate type-caption font-semibold text-fg">
          {assignment.templateName}
        </p>
        <p
          dir="ltr"
          className="flex items-center gap-1 type-caption tabular-nums text-fg-secondary rtl:justify-end"
        >
          {formatBranchTime(assignment.startAt, zone, "en-GB")}–
          {formatBranchTime(assignment.endAt, zone, "en-GB")}
          {isOvernight(
            formatBranchTime(assignment.startAt, zone, "en-GB"),
            formatBranchTime(assignment.endAt, zone, "en-GB"),
          ) && (
            <Moon
              aria-label={t("templates.night")}
              className="size-3"
            />
          )}
        </p>
      </div>
      {canAssign && (
        <IconButton
          variant="ghost"
          size="sm"
          aria-label={t("schedule.remove.label", {
            name: assignment.employeeName,
          })}
          icon={<Trash2 aria-hidden="true" />}
          onClick={() =>
            setRemoving(assignment)
          }
          className="opacity-70 group-hover:opacity-100"
        />
      )}
    </div>
  );

  const addButton = (row: (typeof rows)[number], day: string) =>
    canAssign && day >= today ? (
      <button
        type="button"
        aria-label={t("schedule.assign.label", {
          name: row.employeeName,
          day: formatDay(day, locale, {
            weekday: "long",
            day: "numeric",
            month: "long",
          }),
        })}
        onClick={() =>
          setGiving({
            employee: {
              id: row.employeeId,
              code: row.employeeCode,
              name: row.employeeName,
            },
            day,
          })
        }
        className="flex h-9 w-full items-center justify-center rounded-input border border-dashed border-border text-fg-muted transition-colors hover:border-brand-primary hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
      </button>
    ) : null;

  const loading =
    assignments.isPending ||
    (canSeeEmployees && employees.isPending);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("schedule.title")}
        description={t(
          "schedule.description",
        )}
        actions={
          canAssign ? (
            <Button
              onClick={() =>
                setBulk(true)
              }
              disabled={activeTemplates.length === 0}
            >
              <CalendarRange
                aria-hidden="true"
                className="size-4"
              />
              {t("schedule.bulk.open")}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="w-full max-w-xs">
          <BranchFilter
            allowAll={false}
            value={branchId}
            onChange={(next) =>
              list.setFilters({
                branch: next,
              })
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <IconButton
            variant="outline"
            aria-label={t("schedule.previousWeek")}
            icon={
              <ChevronRight
                aria-hidden="true"
                className="ltr:rotate-180"
              />
            }
            onClick={() =>
              goWeek(-1)
            }
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              goWeek(0)
            }
            disabled={!list.filters.week}
          >
            {t("schedule.thisWeek")}
          </Button>
          <IconButton
            variant="outline"
            aria-label={t("schedule.nextWeek")}
            icon={
              <ChevronLeft
                aria-hidden="true"
                className="ltr:rotate-180"
              />
            }
            onClick={() =>
              goWeek(1)
            }
          />
          <p className="ms-2 type-body-sm font-semibold text-fg">
            {formatDay(start, locale, {
              day: "numeric",
              month: "short",
            })}{" "}
            –{" "}
            {formatDay(end, locale, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </p>
        </div>
      </div>

      {templates.isSuccess &&
        activeTemplates.length === 0 && (
          <InfoBanner
            tone="warning"
            icon={<CalendarDays />}
            title={t("schedule.noTemplates")}
            action={
              <Link
                to="/attendance/shift-templates"
                className="type-body-sm font-semibold text-brand-primary hover:underline"
              >
                {t("schedule.toTemplates")}
              </Link>
            }
          />
        )}

      {loading ? (
        <Skeleton className="h-72 w-full rounded-card" />
      ) : assignments.isError ? (
        <ErrorState
          title={t("schedule.error")}
          onRetry={() => {
            void assignments.refetch();
          }}
          retryLabel={t("schedule.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={
            <CalendarDays
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("schedule.empty.title")}
          description={t(
            "schedule.empty.description",
          )}
        />
      ) : (
        <>
          {/* desktop grid */}
          <div className="hidden overflow-hidden rounded-card border border-border bg-surface shadow-xs md:block dark:shadow-none">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-48">
                    {t("schedule.fields.employee")}
                  </TableHead>
                  {days.map(
                    (day) => (
                      <TableHead
                        key={day}
                        className={
                          day === today
                            ? "text-brand-primary"
                            : undefined
                        }
                      >
                        <span className="block">
                          {formatDay(day, locale, {
                            weekday: "short",
                          })}
                        </span>
                        <span className="block type-caption font-normal text-fg-muted">
                          {formatDay(day, locale, {
                            day: "numeric",
                            month: "numeric",
                          })}
                        </span>
                      </TableHead>
                    ),
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map(
                  (row) => (
                    <TableRow key={row.employeeId}>
                      <TableCell>
                        <Link
                          to={`/hr/employees/${row.employeeId}?tab=attendance`}
                          className="block truncate font-semibold text-fg hover:text-brand-primary"
                        >
                          {row.employeeName}
                        </Link>
                        <span
                          dir="ltr"
                          className="type-caption font-mono text-fg-muted"
                        >
                          {row.employeeCode}
                        </span>
                      </TableCell>
                      {days.map(
                        (day) => (
                          <TableCell
                            key={day}
                            className={`min-w-28 align-top ${
                              day === today
                                ? "bg-brand-soft/20"
                                : ""
                            }`}
                          >
                            <div className="space-y-1">
                              {(row.cells[day] ?? []).map(shift)}
                              {(row.cells[day] ?? []).length === 0 &&
                                addButton(row, day)}
                            </div>
                          </TableCell>
                        ),
                      )}
                    </TableRow>
                  ),
                )}
              </TableBody>
            </Table>
          </div>

          {/* phones: day by day */}
          <div className="space-y-3 md:hidden">
            {days.map(
              (day) => (
                <section
                  key={day}
                  className="rounded-card border border-border bg-surface p-3"
                >
                  <h3
                    className={`mb-2 type-label ${
                      day === today
                        ? "text-brand-primary"
                        : "text-fg"
                    }`}
                  >
                    {formatDay(day, locale, {
                      weekday: "long",
                      day: "numeric",
                      month: "short",
                    })}
                  </h3>
                  <ul className="space-y-2">
                    {rows.map(
                      (row) => (
                        <li
                          key={row.employeeId}
                          className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-center gap-2"
                        >
                          <span className="truncate type-body-sm text-fg">
                            {row.employeeName}
                          </span>
                          <div className="space-y-1">
                            {(row.cells[day] ?? []).map(shift)}
                            {(row.cells[day] ?? []).length === 0 &&
                              (addButton(row, day) ?? (
                                <span className="type-caption text-fg-muted">
                                  —
                                </span>
                              ))}
                          </div>
                        </li>
                      ),
                    )}
                  </ul>
                </section>
              ),
            )}
          </div>
        </>
      )}

      {giving && (
        <AssignShiftSheet
          employee={giving.employee}
          day={giving.day}
          templates={activeTemplates}
          onOpenChange={(open) => {
            if (!open) {
              setGiving(null);
            }
          }}
        />
      )}

      {bulk && (
        <BulkAssignSheet
          employees={rows.map(
            (row) => ({
              id: row.employeeId,
              code: row.employeeCode,
              name: row.employeeName,
            }),
          )}
          templates={activeTemplates}
          defaultFrom={start < today ? today : start}
          defaultTo={end}
          onOpenChange={setBulk}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setRemoving(null);
            }
          }}
          title={t("schedule.remove.title")}
          description={t("schedule.remove.description", {
            name: removing.employeeName,
            shift: removing.templateName,
            day: formatDay(removing.workDate, locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
            }),
          })}
          cancelLabel={t("reject.cancel")}
          confirmLabel={t("schedule.remove.confirm")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(
              removing.id,
            );
            toast.success(
              t("schedule.remove.done"),
            );
            setRemoving(null);
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}
