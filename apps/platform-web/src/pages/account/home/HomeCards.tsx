import type {
  ReactNode,
} from "react";

import {
  AlarmClock,
  ArrowLeftRight,
  ChevronRight,
  Clock3,
  Fingerprint,
  KeyRound,
  MonitorSmartphone,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Timer,
  CalendarDays,
  CalendarClock,
  CalendarHeart,
  Inbox,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  addDays,
  formatBranchTime,
  formatDay,
  formatMinutes,
  todayDay,
  zonedClock,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ATT,
  formatDays,
  LeaveStatusBadge,
  SELF_SERVICE_HR,
  SWAP_TONE,
  useAssignments,
  useBranchZone,
  useMyBalances,
  useMyLeaveRequests,
  useMyShortLeaves,
  useMySwaps,
  type MeToday,
  type PunchDirection,
} from "@onsetway/self-service";

import {
  HeroBanner,
  SectionCard,
  StatTile,
  StatusBadge,
  Timeline,
  type TimelineTone,
} from "@onsetway/ui";

import {
  sectionHref,
} from "../account-sections";

/*
 * ==========================================
 * HOME CARDS («My account» dashboard)
 * ==========================================
 *
 * Small, glanceable cards; each one links to
 * its full section ("See all").
 */

const UPCOMING_COUNT = 3;

const RECENT_COUNT = 3;

const DIRECTION_TONE: Record<PunchDirection, TimelineTone> = {
  check_in: "success",
  check_out: "info",
  break_start: "warning",
  break_end: "warning",
};

function SeeAll({
  to,
}: {
  to: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  return (
    <Link
      to={to}
      className="inline-flex items-center gap-0.5 rounded-full px-2 py-1 type-caption font-semibold text-brand-primary transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      {t("home.seeAll")}
      <ChevronRight
        aria-hidden="true"
        className="size-3.5 rtl:rotate-180"
      />
    </Link>
  );
}

function Muted({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <p className="rounded-2xl bg-surface-muted px-4 py-6 text-center type-body-sm text-fg-secondary">
      {children}
    </p>
  );
}

function RowLink({
  to,
  icon,
  title,
  hint,
  end,
}: {
  to: string;
  icon: ReactNode;
  title: ReactNode;
  hint?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-2xl border border-border/70 bg-surface-muted/40 px-3.5 py-3 transition-colors hover:border-brand-primary/40 hover:bg-brand-soft/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <span
        aria-hidden="true"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-primary [&>svg]:size-5"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate type-body-sm font-semibold text-fg">
          {title}
        </span>
        {hint && (
          <span className="block truncate type-caption text-fg-muted">
            {hint}
          </span>
        )}
      </span>
      {end}
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 text-fg-muted transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
      />
    </Link>
  );
}

/*
 * A warm line next to the punch panel.
 */
export function MottoCard() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  return (
    <HeroBanner
      decoration="compact"
      className="flex h-full min-h-48 flex-col justify-end"
    >
      <div className="space-y-3 p-6">
        <Sparkles
          aria-hidden="true"
          className="size-6 text-white/80"
        />
        <p className="max-w-xs text-[1.5rem] font-extrabold leading-snug">
          {t("home.motto")}
        </p>
        <span
          aria-hidden="true"
          className="block h-1 w-12 rounded-full bg-white/70"
        />
      </div>
    </HeroBanner>
  );
}

/*
 * Net / late / overtime today (green / red /
 * blue).
 */
export function TodayStats({
  me,
}: {
  me: MeToday;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const {
    t: tLeaves,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const summary =
    me.summary;

  const canLeave =
    useCan(ATT.leaveRequestCreate);

  const balances =
    useMyBalances(Number(todayDay().slice(0, 4)), canLeave);

  const annual =
    balances.data?.find((balance) => balance.typeCode === "ANNUAL") ??
    balances.data?.[0];

  return (
    <div className={`grid gap-3 sm:grid-cols-2 ${canLeave ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
      <StatTile
        tone="success"
        icon={<Clock3 />}
        label={t("daily.net")}
        value={
          summary
            ? `${formatMinutes(summary.net, locale)} / ${formatMinutes(summary.standard, locale)}`
            : "—"
        }
      />
      <StatTile
        tone="danger"
        icon={<AlarmClock />}
        label={t("daily.late")}
        value={summary ? formatMinutes(summary.late, locale) : "—"}
      />
      <StatTile
        tone="info"
        icon={<Timer />}
        label={t("daily.overtime")}
        value={summary ? formatMinutes(summary.overtime, locale) : "—"}
      />
      {canLeave && (
        <StatTile
          tone="warning"
          icon={<CalendarHeart />}
          label={annual ? annual.typeName : tLeaves("balances.available")}
          value={
            annual
              ? tLeaves("balances.short", {
                  days: formatDays(annual.available, locale),
                  total: formatDays(annual.allocated, locale),
                })
              : "—"
          }
        />
      )}
    </div>
  );
}

export function TodayPunchesCard({
  me,
}: {
  me: MeToday;
}) {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const {
    t: tAtt,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(me.employee.branchId);

  const punches =
    [...me.punches].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <SectionCard
      title={t("home.punches.title")}
      icon={<Fingerprint />}
      actions={<SeeAll to={sectionHref("attendance")} />}
    >
      {punches.length === 0 ? (
        <Muted>{t("home.punches.empty")}</Muted>
      ) : (
        <Timeline
          items={punches.map((punch) => ({
            key: punch.id,
            time: formatBranchTime(punch.at, zone, locale),
            title: tAtt(`directions.${punch.direction}`),
            tone: DIRECTION_TONE[punch.direction],
            struck: punch.voided,
          }))}
        />
      )}
    </SectionCard>
  );
}

/*
 * The next shifts (att.shift.view for now —
 * no staff endpoint yet).
 */
export function UpcomingShiftsCard({
  me,
}: {
  me: MeToday;
}) {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(me.employee.branchId);

  const canView =
    useCan(ATT.shiftView);

  const today =
    todayDay();

  const query =
    useAssignments(
      {
        employeeId: me.employee.id,
        from: today,
        to: addDays(today, 13),
      },
      canView,
    );

  const rows =
    [...(query.data ?? [])]
      .filter((shift) => shift.employeeId === me.employee.id)
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .slice(0, UPCOMING_COUNT);

  return (
    <SectionCard
      title={t("home.upcoming.title")}
      icon={<CalendarDays />}
      actions={<SeeAll to={sectionHref("schedule")} />}
    >
      {!canView ? (
        <Muted>{t("home.upcoming.notConnected")}</Muted>
      ) : query.isPending ? (
        <div className="h-32 animate-pulse rounded-2xl bg-surface-muted" />
      ) : rows.length === 0 ? (
        <Muted>{t("home.upcoming.empty")}</Muted>
      ) : (
        <ul className="space-y-2">
          {rows.map((shift) => {
            const hour =
              Number(zonedClock(shift.startAt, zone).slice(0, 2));

            const night =
              hour < 5 || hour >= 17;

            return (
              <li key={shift.id}>
                <RowLink
                  to={sectionHref("schedule")}
                  icon={night ? <Moon /> : <Sun />}
                  title={formatDay(shift.workDate, locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                  hint={
                    <span className="tabular-nums">
                      {formatBranchTime(shift.startAt, zone, locale)} – {formatBranchTime(shift.endAt, zone, locale)}
                    </span>
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}

/*
 * My latest requests: leaves, short leaves
 * and shift swaps together, newest first.
 */
export function RecentRequestsCard() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const {
    t: tAtt,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const {
    t: tLeaves,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canSwap =
    useCan(SELF_SERVICE_HR.swapCreate);

  const canLeave =
    useCan(ATT.leaveRequestCreate);

  const canShort =
    useCan(ATT.shortLeaveCreate);

  const swaps =
    useMySwaps({ page: 1, limit: 50 }, canSwap);

  const leaves =
    useMyLeaveRequests({ page: 1, limit: 50 }, canLeave);

  const shorts =
    useMyShortLeaves({ page: 1, limit: 50 }, canShort);

  const day = (value: string) =>
    formatDay(value, locale, { weekday: "long", day: "numeric", month: "long" });

  const rows: { key: string; date: string; icon: ReactNode; title: string; hint: string; badge: ReactNode; to: string }[] = [
    ...(leaves.data?.items ?? []).map((row) => ({
      key: `leave-${row.id}`,
      date: row.startDate,
      icon: <CalendarHeart />,
      title: row.typeName,
      hint: row.startDate === row.endDate ? day(row.startDate) : `${day(row.startDate)} – ${day(row.endDate)}`,
      badge: <LeaveStatusBadge status={row.status} />,
      to: `${sectionHref("requests")}?view=leaves`,
    })),
    ...(shorts.data?.items ?? []).map((row) => ({
      key: `short-${row.id}`,
      date: row.date,
      icon: <CalendarClock />,
      title: tLeaves("card.shortTitle"),
      hint: `${day(row.date)} · ${row.startTime}–${row.endTime}`,
      badge: <LeaveStatusBadge status={row.status} />,
      to: `${sectionHref("requests")}?view=short`,
    })),
    ...(swaps.data?.items ?? []).map((swap) => ({
      key: `swap-${swap.id}`,
      date: swap.createdAt.slice(0, 10),
      icon: <ArrowLeftRight />,
      title: t("home.requests.swap", { kind: tAtt(`swaps.kinds.${swap.kind}`) }),
      hint: day(swap.requesterShift.workDate),
      badge: (
        <StatusBadge status={SWAP_TONE[swap.status]}>
          {tAtt(`swaps.statuses.${swap.status}`)}
        </StatusBadge>
      ),
      to: `${sectionHref("requests")}?view=swaps`,
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, RECENT_COUNT);

  return (
    <SectionCard
      title={t("home.requests.title")}
      icon={<Inbox />}
      actions={
        <>
          {(canLeave || canShort) && (
            <Link
              to={sectionHref("requests")}
              className="inline-flex items-center gap-1 rounded-full bg-action-primary px-3 py-1 type-caption font-semibold text-action-primary-fg transition-colors hover:bg-action-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Plus
                aria-hidden="true"
                className="size-3.5"
              />
              {t("home.requests.new")}
            </Link>
          )}
          <SeeAll to={sectionHref("requests")} />
        </>
      }
    >
      {rows.length === 0 ? (
        <Muted>{t("home.requests.empty")}</Muted>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li key={row.key}>
              <RowLink
                to={row.to}
                icon={row.icon}
                title={row.title}
                hint={row.hint}
                end={row.badge}
              />
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

export function SecurityShortcutsCard() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const security =
    sectionHref("security");

  return (
    <SectionCard
      title={t("home.security.title")}
      icon={<ShieldCheck />}
    >
      <ul className="space-y-2">
        <li>
          <RowLink
            to={`${security}#change-password`}
            icon={<KeyRound />}
            title={t("home.security.password")}
            hint={t("home.security.passwordHint")}
          />
        </li>
        <li>
          <RowLink
            to={`${security}#sessions`}
            icon={<MonitorSmartphone />}
            title={t("home.security.sessions")}
            hint={t("home.security.sessionsHint")}
          />
        </li>
      </ul>
    </SectionCard>
  );
}
