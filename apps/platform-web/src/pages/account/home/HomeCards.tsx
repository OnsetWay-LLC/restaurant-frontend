import {
  useState,
  type ReactNode,
} from "react";

import {
  AlarmClock,
  ArrowLeftRight,
  ChevronRight,
  Clock3,
  Fingerprint,
  HandCoins,
  KeyRound,
  LoaderCircle,
  LogOut,
  MonitorSmartphone,
  Moon,
  PencilLine,
  Plus,
  ShieldCheck,
  Sun,
  Timer,
  TrendingUp,
  CalendarDays,
  CalendarClock,
  CalendarHeart,
  Inbox,
  ReceiptText,
  Wallet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  signOut,
} from "@onsetway/auth";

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
  AdvanceStatusBadge,
  canAcknowledge,
  ReviewStatusBadge,
  reviewPeriodText,
  DecisionBadge,
  formatAdvanceAmount,
  formatDays,
  formatPay,
  LeaveStatusBadge,
  payMonth,
  SWAP_TONE,
  useMyAssignments,
  useBranchZone,
  useMyAdvances,
  useMyBalances,
  useMyCorrections,
  useMyLeaveRequests,
  useMyPayslips,
  useMyReviews,
  useMyShortLeaves,
  useMySwaps,
  shiftText,
  type MeToday,
  type PunchDirection,
} from "@onsetway/self-service";

import {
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
 * Annual leave left, then net / late /
 * overtime today (green / red / blue).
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

  /*
   * Any linked employee reads their own
   * balances (HR Self-Service §3.3).
   */
  const balances =
    useMyBalances(Number(todayDay().slice(0, 4)));

  const annual =
    balances.data?.find((balance) => balance.typeCode === "ANNUAL") ??
    balances.data?.[0];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
    </div>
  );
}

/*
 * What I actually punched today (newest
 * first; replaced ones struck through), and
 * my shift under it.
 */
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
      <div className="space-y-4">
        {punches.length === 0 ? (
          <Muted>{t("home.punches.empty")}</Muted>
        ) : (
          <Timeline
            items={punches.map((punch) => ({
              key: punch.id,
              time: formatBranchTime(punch.at, zone, locale),
              title: tAtt(`directions.${punch.direction}`),
              meta: punch.method === "correction" ? tAtt("punches.how.correction") : undefined,
              tone: DIRECTION_TONE[punch.direction],
              struck: punch.voided,
            }))}
          />
        )}

        <div className="flex items-center gap-3 rounded-2xl border border-brand-primary/20 bg-brand-soft/60 px-3.5 py-3">
          <span
            aria-hidden="true"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-primary shadow-xs"
          >
            <Clock3 className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="type-caption font-medium text-fg-muted">
              {t("home.shift.title")}
            </p>
            <p className="truncate type-body-sm font-semibold text-fg">
              {shiftText(me.assignment, zone, locale, tAtt)}
            </p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

/*
 * My next shifts: GET /attendance/me/
 * shift-assignments (any linked employee).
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

  const today =
    todayDay();

  const query =
    useMyAssignments({
      from: today,
      to: addDays(today, 13),
    });

  const rows =
    [...(query.data ?? [])]
      .sort((a, b) => a.startAt.localeCompare(b.startAt))
      .slice(0, UPCOMING_COUNT);

  return (
    <SectionCard
      title={t("home.upcoming.title")}
      icon={<CalendarDays />}
      actions={<SeeAll to={sectionHref("schedule")} />}
    >
      {query.isPending ? (
        <div className="h-32 animate-pulse rounded-2xl bg-surface-muted" />
      ) : query.isError ? (
        <Muted>{t("home.upcoming.error")}</Muted>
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
 * My latest requests: leaves, short leaves,
 * shift swaps and punch corrections together,
 * newest first.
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

  /*
   * A linked employee has every kind of
   * request — no role needed
   * (HR Self-Service §1).
   */
  const swaps =
    useMySwaps({ page: 1, limit: 50 });

  const leaves =
    useMyLeaveRequests({ page: 1, limit: 50 });

  const shorts =
    useMyShortLeaves({ page: 1, limit: 50 });

  const corrections =
    useMyCorrections({ page: 1, limit: 20 });

  const advances =
    useMyAdvances({ page: 1, limit: 20 });

  /*
   * A review the manager sent me and I haven't
   * read yet: pinned on top (HR v1.2 §5).
   */
  const reviews =
    useMyReviews();

  const waitingReviews =
    (reviews.data ?? []).filter(canAcknowledge);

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
    ...(corrections.data?.items ?? []).map((row) => ({
      key: `correction-${row.id}`,
      date: row.createdAt.slice(0, 10),
      icon: <PencilLine />,
      title: t("home.requests.correction", { direction: tAtt(`directions.${row.direction}`) }),
      hint: day(row.workDate),
      badge: <DecisionBadge status={row.status} />,
      to: `${sectionHref("attendance")}?view=corrections`,
    })),
    ...(advances.data?.items ?? []).map((row) => ({
      key: `advance-${row.id}`,
      date: row.createdAt.slice(0, 10),
      icon: <HandCoins />,
      title: t("home.requests.advance", { amount: formatAdvanceAmount(row.amount, locale) }),
      hint: day(row.createdAt.slice(0, 10)),
      badge: <AdvanceStatusBadge status={row.status} />,
      to: sectionHref("advances"),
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
          <SeeAll to={sectionHref("requests")} />
        </>
      }
    >
      {waitingReviews.length > 0 && (
        <ul className="mb-2 space-y-2">
          {waitingReviews.map((review) => (
            <li
              key={review.id}
              className="rounded-2xl ring-1 ring-info/30"
            >
              <RowLink
                to={`${sectionHref("requests")}?view=reviews`}
                icon={<TrendingUp />}
                title={t("home.requests.review")}
                hint={reviewPeriodText(review.periodFrom, review.periodTo, locale)}
                end={<ReviewStatusBadge status={review.status} />}
              />
            </li>
          ))}
        </ul>
      )}
      {rows.length === 0 && waitingReviews.length === 0 ? (
        <Muted>{t("home.requests.empty")}</Muted>
      ) : rows.length === 0 ? null : (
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

/*
 * My latest approved payslip: the month and
 * the net, opening «Payslips». This year's,
 * or last year's in January.
 */
export function LastPayslipCard() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const year =
    Number(todayDay().slice(0, 4));

  const thisYear =
    useMyPayslips(year);

  const lastYear =
    useMyPayslips(year - 1, thisYear.isSuccess && thisYear.data.length === 0);

  const latest =
    thisYear.data?.[0] ?? lastYear.data?.[0];

  const loading =
    thisYear.isPending || (thisYear.isSuccess && thisYear.data.length === 0 && lastYear.isPending);

  return (
    <SectionCard
      title={t("home.payslip.title")}
      icon={<ReceiptText />}
      actions={<SeeAll to={sectionHref("payslips")} />}
    >
      {loading ? (
        <div className="h-16 animate-pulse rounded-2xl bg-surface-muted" />
      ) : thisYear.isError ? (
        <Muted>{t("home.payslip.error")}</Muted>
      ) : !latest || !latest.period ? (
        <Muted>{t("home.payslip.empty")}</Muted>
      ) : (
        <RowLink
          to={sectionHref("payslips")}
          icon={<Wallet />}
          title={payMonth(latest.period, locale)}
          hint={t("home.payslip.net")}
          end={<span className="type-body font-bold tabular-nums text-brand-primary">{formatPay(latest.net, locale)}</span>}
        />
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

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const [
    signingOut,
    setSigningOut,
  ] =
    useState(false);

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
        <li>
          <button
            type="button"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true);
              void signOut();
            }}
            className="group flex w-full items-center gap-3 rounded-2xl border border-danger/25 bg-danger/5 px-3.5 py-3 text-start transition-colors hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-60"
          >
            <span
              aria-hidden="true"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger/12 text-danger"
            >
              {signingOut ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : (
                <LogOut className="size-5 rtl:rotate-180" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate type-body-sm font-semibold text-danger">
                {tCommon("composite.signOut")}
              </span>
              <span className="block truncate type-caption text-fg-muted">
                {t("home.security.signOutHint")}
              </span>
            </span>
          </button>
        </li>
      </ul>
    </SectionCard>
  );
}
