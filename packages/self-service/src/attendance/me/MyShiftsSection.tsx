import type {
  ReactNode,
} from "react";

import {
  CalendarClock,
  Moon,
  PlugZap,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  InfoBanner,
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
  ATT,
} from "../attendance-permissions";

import {
  isOvernight,
} from "../attendance-logic";

import {
  useAssignments,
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
 * My shifts for the next 14 days.
 *
 * The contract has no "my shifts" endpoint:
 * GET /attendance/shift-assignments needs
 * att.shift.view, which staff don't have. With
 * it we filter by my employee id; without it
 * the section says it isn't connected yet
 * (asked the Backend for /attendance/me/
 * shift-assignments).
 *
 * `action` adds a button per shift (e.g.
 * "Ask to swap").
 */
export function MyShiftsSection({
  employeeId,
  branchId,
  action,
}: {
  employeeId: string;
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

  const canView =
    useCan(ATT.shiftView);

  const zone =
    useBranchZone(branchId);

  const today =
    todayDay();

  const query =
    useAssignments(
      {
        employeeId,
        from: today,
        to: addDays(today, MY_SHIFTS_DAYS - 1),
      },
      canView,
    );

  const rows =
    [...(query.data ?? [])]
      .filter(
        (shift) =>
          shift.employeeId === employeeId,
      )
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

      {!canView ? (
        <InfoBanner
          tone="neutral"
          icon={<PlugZap />}
          title={t("me.schedule.notConnected")}
          description={t(
            "me.schedule.notConnectedHint",
          )}
        />
      ) : query.isPending ? (
        <Skeleton className="h-24 w-full" />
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
