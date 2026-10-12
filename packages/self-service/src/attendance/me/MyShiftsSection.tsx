import type {
  ReactNode,
} from "react";

import {
  CalendarClock,
  Moon,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  Skeleton,
} from "@onsetway/ui";

import {
  formatBranchTime,
} from "@onsetway/app-kit";

import {
  addDays,
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  isOvernight,
} from "../attendance-logic";

import {
  useMyAssignments,
} from "../attendance.queries";

import type {
  ShiftAssignment,
} from "../attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

const MY_SHIFTS_DAYS = 14;

/*
 * ==========================================
 * MY SCHEDULE (My services)
 * ==========================================
 *
 * My shifts for the next 14 days:
 * GET /attendance/me/shift-assignments
 * (att.check_in.create — every linked
 * employee, no att.shift.view needed).
 *
 * `action` adds a button per shift (e.g.
 * "Ask to swap").
 */
export function MyShiftsSection({
  branchId,
  action,
}: {
  branchId: string;
  action?: (shift: ShiftAssignment) => ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(branchId);

  const today =
    todayDay();

  const query =
    useMyAssignments({
      from: today,
      to: addDays(today, MY_SHIFTS_DAYS - 1),
    });

  const rows =
    [...(query.data ?? [])]
      .sort((a, b) =>
        a.startAt.localeCompare(b.startAt),
      );

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <header className="flex items-center gap-2">
        <CalendarClock
          aria-hidden="true"
          className="size-5 text-brand-primary"
        />
        <div>
          <h2 className="type-body font-semibold text-fg">
            {t("me.schedule.title")}
          </h2>
          <p className="type-caption text-fg-secondary">
            {t("me.schedule.description", {
              days: MY_SHIFTS_DAYS,
            })}
          </p>
        </div>
      </header>

      {query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("me.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("schedule.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title={t("me.schedule.empty")}
        />
      ) : (
        <ul className="divide-y divide-table-divider">
          {rows.map(
            (shift) => {
              const from =
                formatBranchTime(shift.startAt, zone, "en-GB");

              const to =
                formatBranchTime(shift.endAt, zone, "en-GB");

              return (
                <li
                  key={shift.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-fg">
                      {formatDay(shift.workDate, locale, {
                        weekday: "long",
                        day: "numeric",
                        month: "short",
                      })}
                      {shift.workDate === today && (
                        <span className="ms-2 type-caption font-semibold text-brand-primary">
                          {t("me.schedule.today")}
                        </span>
                      )}
                    </p>
                    <p className="flex items-center gap-1.5 type-body-sm text-fg-secondary">
                      <bdi>{shift.templateName}</bdi> ·{" "}
                      <span className="tabular-nums">
                        {formatBranchTime(shift.startAt, zone, locale)} – {formatBranchTime(shift.endAt, zone, locale)}
                      </span>
                      {isOvernight(from, to) && (
                        <Moon
                          aria-label={t("templates.night")}
                          className="size-3.5"
                        />
                      )}
                    </p>
                  </div>
                  {action?.(shift)}
                </li>
              );
            },
          )}
        </ul>
      )}
    </section>
  );
}
