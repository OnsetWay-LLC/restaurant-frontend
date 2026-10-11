import type {
  ReactNode,
} from "react";

import {
  AlarmClock,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarHeart,
  CalendarX2,
  CheckCheck,
  ChevronRight,
  Clock3,
  ClipboardList,
  Hourglass,
  ListChecks,
  Lock,
  LogOut,
  Timer,
  TriangleAlert,
  Undo2,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  InfoBanner,
  SectionCard,
  StatTile,
  Timeline,
} from "@onsetway/ui";

import {
  ATT,
  formatDays,
  lastDayOf,
  periodEnded,
  sheetActions,
  sheetBlockers,
  useSheet,
  type Blocker,
  type MonthlySheet,
} from "@onsetway/self-service";

import {
  formatMinutes,
  todayDay,
} from "../../../lib/calendar-day";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  SummaryRow,
} from "../daily/DailyAttendancePage";

import {
  monthName,
} from "./components/month-name";

import {
  AttendanceBar,
  SheetStatusBadge,
} from "./components/sheet-ui";

import {
  useSheetDecisions,
} from "./components/use-sheet-decisions";

const BLOCKER_ICON: Record<Blocker["key"], ReactNode> = {
  corrections: <ClipboardList />,
  overtime: <Timer />,
  leaves: <CalendarHeart />,
  shortLeaves: <CalendarClock />,
  incomplete: <TriangleAlert />,
};

/*
 * "Before approving": everything the server
 * would refuse the approval for, each with a
 * link to settle it.
 */
function Blockers({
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

  const blockers =
    sheetBlockers(sheet, lastDayOf(sheet.period));

  if (blockers.length === 0) {
    return (
      <InfoBanner
        tone="success"
        icon={<ListChecks />}
        title={t("detail.ready")}
        description={t("detail.readyHint")}
      />
    );
  }

  return (
    <SectionCard
      title={t("detail.blockersTitle")}
      icon={<TriangleAlert />}
    >
      <p className="mb-3 type-body-sm text-fg-secondary">{t("detail.blockersHint")}</p>
      <ul className="space-y-2">
        {blockers.map((blocker) => (
          <li key={blocker.key}>
            <Link
              to={blocker.href}
              className="group flex items-center gap-3 rounded-2xl border border-warning/30 bg-warning/5 px-3.5 py-3 transition-colors hover:bg-warning/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning [&>svg]:size-4"
              >
                {BLOCKER_ICON[blocker.key]}
              </span>
              <span className="min-w-0 flex-1 type-body-sm font-semibold text-fg">
                {t(`blockers.${blocker.key}`, { count: blocker.count })}
              </span>
              <span className="type-caption font-semibold text-brand-primary">{t("detail.fix")}</span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-fg-muted rtl:rotate-180"
              />
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/*
 * ==========================================
 * ONE MONTHLY SHEET
 * /attendance/monthly-sheets/:sheetId
 * ==========================================
 *
 * GET /attendance/monthly-sheets/:id: the
 * employee's month — figures, what still
 * stops the approval (pending requests,
 * missing punches) with links to fix them,
 * the approval path, and the days (same rows
 * as the daily screen).
 *
 * Buttons by status and permission: manager
 * approve · HR approve & lock · send back.
 */
export function MonthlySheetPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    sheetId,
  } =
    useParams();

  const query =
    useSheet(sheetId);

  const sheet =
    query.data;

  const perms = {
    approve: useCan(ATT.monthlySheetApprove),
    hrApprove: useCan(ATT.monthlySheetHrApprove),
  };

  const decisions =
    useSheetDecisions(() => {
      void query.refetch();
    });

  const today =
    todayDay();

  const notFound =
    query.isError &&
    (toApiError(query.error).status === 404 || toApiError(query.error).code === "MONTHLY_SHEET_NOT_FOUND");

  const can =
    sheet ? sheetActions(sheet, perms) : null;

  const ended =
    sheet ? periodEnded(sheet.period, today) : false;

  const when = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "—";

  const days =
    [...(sheet?.days ?? [])].sort((a, b) => a.workDate.localeCompare(b.workDate));

  const minutes = (value: number) =>
    formatMinutes(value, locale);

  const daysText = (value: number) =>
    t("figures.daysValue", { count: value, days: formatDays(value, locale) });

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError || !sheet ? "error" : "ready"}
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: sheet ? `/attendance/monthly-sheets?period=${sheet.period}` : "/attendance/monthly-sheets",
          label: t("detail.back"),
        }}
        tabsLabel={t("detail.tabsLabel")}
        header={{
          title: sheet?.employeeName ?? "",
          avatarName: sheet?.employeeName,
          subtitle: sheet ? (
            <span className="inline-flex flex-wrap items-center gap-x-2">
              <span>{t("detail.subtitle", { month: monthName(sheet.period) })}</span>
              <span aria-hidden="true">·</span>
              <bdi>{sheet.employeeCode}</bdi>
            </span>
          ) : undefined,
          status: sheet ? <SheetStatusBadge sheet={sheet} /> : undefined,
          actions:
            sheet && can && (can.managerApprove || can.hrApprove || can.reject) ? (
              <div className="flex flex-wrap gap-2">
                {can.reject && (
                  <Button
                    variant="outline"
                    onClick={() => decisions.open(sheet, "reject")}
                  >
                    <Undo2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("decide.reject")}
                  </Button>
                )}
                {can.managerApprove && (
                  <Button
                    disabled={!ended}
                    onClick={() => decisions.open(sheet, "manager")}
                  >
                    <CheckCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("decide.managerConfirm")}
                  </Button>
                )}
                {can.hrApprove && (
                  <Button
                    disabled={!ended}
                    onClick={() => decisions.open(sheet, "hr")}
                  >
                    <Lock
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("decide.hrConfirm")}
                  </Button>
                )}
              </div>
            ) : undefined,
        }}
        notices={
          sheet ? (
            <div className="space-y-3">
              {sheet.status === "approved" && (
                <InfoBanner
                  tone="success"
                  icon={<Lock />}
                  title={t("detail.locked", { month: monthName(sheet.period) })}
                  description={t("detail.lockedHint")}
                />
              )}
              {sheet.status === "draft" && sheet.rejectionReason && (
                <InfoBanner
                  tone="danger"
                  icon={<Undo2 />}
                  title={t("detail.returned")}
                  description={sheet.rejectionReason}
                />
              )}
              {sheet.status !== "approved" && !ended && (
                <InfoBanner
                  tone="info"
                  icon={<CalendarClock />}
                  title={t("list.notEnded", { month: monthName(sheet.period) })}
                  description={t("list.notEndedHint")}
                />
              )}
            </div>
          ) : undefined
        }
        tabs={
          sheet
            ? [
                {
                  value: "summary",
                  label: t("detail.tabs.summary"),
                  icon: (
                    <ListChecks
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="space-y-5">
                      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                        <SectionCard
                          title={t("detail.month")}
                          icon={<CalendarDays />}
                        >
                          <div className="space-y-4">
                            <AttendanceBar sheet={sheet} />
                            <div className="grid gap-3 sm:grid-cols-2">
                              <StatTile
                                tone="success"
                                icon={<Clock3 />}
                                label={t("stats.net")}
                                value={minutes(sheet.net)}
                              />
                              <StatTile
                                tone={sheet.lateDays > 0 ? "warning" : "neutral"}
                                icon={<AlarmClock />}
                                label={t("stats.late")}
                                value={sheet.lateDays > 0 ? t("figures.lateValue", { count: sheet.lateDays, minutes: minutes(sheet.late) }) : "—"}
                              />
                              <StatTile
                                tone={sheet.earlyLeave > 0 ? "warning" : "neutral"}
                                icon={<LogOut />}
                                label={t("stats.earlyLeave")}
                                value={sheet.earlyLeave > 0 ? minutes(sheet.earlyLeave) : "—"}
                              />
                              <StatTile
                                tone={sheet.absenceDays > 0 ? "danger" : "neutral"}
                                icon={<CalendarX2 />}
                                label={t("stats.absence")}
                                value={sheet.absenceDays > 0 ? daysText(sheet.absenceDays) : "—"}
                              />
                              <StatTile
                                tone={sheet.overtime > 0 ? "info" : "neutral"}
                                icon={<Timer />}
                                label={t("stats.overtime")}
                                value={
                                  sheet.overtime > 0
                                    ? t("stats.overtimeValue", { time: minutes(sheet.overtime), weighted: minutes(Math.round(sheet.overtimeWeighted)) })
                                    : "—"
                                }
                              />
                              <StatTile
                                tone={sheet.paidLeaveDays + sheet.unpaidLeaveDays > 0 ? "info" : "neutral"}
                                icon={<CalendarHeart />}
                                label={t("stats.leave")}
                                value={t("stats.leaveValue", { paid: formatDays(sheet.paidLeaveDays, locale), unpaid: formatDays(sheet.unpaidLeaveDays, locale) })}
                              />
                              <StatTile
                                tone="neutral"
                                icon={<CalendarClock />}
                                label={t("stats.shortLeave")}
                                value={sheet.shortLeave > 0 ? minutes(sheet.shortLeave) : "—"}
                              />
                              <StatTile
                                tone={sheet.incompleteDays > 0 ? "warning" : "neutral"}
                                icon={<TriangleAlert />}
                                label={t("stats.incomplete")}
                                value={sheet.incompleteDays > 0 ? daysText(sheet.incompleteDays) : "—"}
                              />
                            </div>
                          </div>
                        </SectionCard>

                        <div className="space-y-5">
                          {sheet.status !== "approved" && <Blockers sheet={sheet} />}

                          <SectionCard
                            title={t("detail.path")}
                            icon={<Hourglass />}
                          >
                            <Timeline
                              items={[
                                {
                                  key: "manager",
                                  time: sheet.managerApproved ? when(sheet.managerApprovedAt) : "—",
                                  title: t("detail.pathManager"),
                                  tone: sheet.managerApproved ? "success" : "neutral",
                                },
                                {
                                  key: "hr",
                                  time: sheet.hrApproved ? when(sheet.hrApprovedAt) : "—",
                                  title: t("detail.pathHr"),
                                  tone: sheet.hrApproved ? "success" : "neutral",
                                },
                              ]}
                            />
                          </SectionCard>
                        </div>
                      </div>
                    </div>
                  ),
                },
                {
                  value: "days",
                  label: t("detail.tabs.days"),
                  count: days.length,
                  icon: (
                    <CalendarCheck2
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <div className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
                      {days.length === 0 ? (
                        <EmptyState
                          icon={
                            <CalendarCheck2
                              aria-hidden="true"
                              className="size-6"
                            />
                          }
                          title={t("detail.noDays")}
                        />
                      ) : (
                        <ul className="divide-y divide-table-divider">
                          {days.map((row) => (
                            <SummaryRow
                              key={row.key}
                              row={row}
                              locale={locale}
                              showEmployee={false}
                            />
                          ))}
                        </ul>
                      )}
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      {decisions.dialogs}
    </>
  );
}
