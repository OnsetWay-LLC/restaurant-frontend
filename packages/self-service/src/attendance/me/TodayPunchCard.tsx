import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  AlarmClock,
  CalendarClock,
  Clock3,
  Coffee,
  LoaderCircle,
  LogIn,
  LogOut,
  MapPin,
  Timer,
  TriangleAlert,
  Undo2,
  Wifi,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  StatTile,
  StatusBadge,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  formatBranchTime,
  formatDay,
  formatMinutes,
  isolate,
} from "@onsetway/app-kit";

import {
  punchButtons,
} from "../attendance-logic";

import type {
  MeToday,
  PunchDirection,
  PunchState,
} from "../attendance.types";

import {
  DirectionBadge,
} from "../components/attendance-ui";

import {
  usePunchAction,
} from "./use-punch-action";

export const STATE_TONE: Record<PunchState, StatusBadgeStatus> = {
  out: "inactive",
  in: "active",
  on_break: "warning",
};

export const BUTTON_ICON: Record<PunchDirection, ReactNode> = {
  check_in: <LogIn aria-hidden="true" className="size-5" />,
  check_out: <LogOut aria-hidden="true" className="size-5" />,
  break_start: <Coffee aria-hidden="true" className="size-5" />,
  break_end: <Undo2 aria-hidden="true" className="size-5" />,
};

/*
 * ==========================================
 * TODAY — PUNCH CARD (My services)
 * ==========================================
 *
 * GET /attendance/me/today; the punch itself
 * is usePunchAction (POST /attendance/
 * check-ins).
 *
 * - State (out / in / on break), today's shift,
 *   a live clock in the branch's time
 * - Only the buttons the server allows (in,
 *   break start / end, out) — the main one big
 * - When the branch checks location, the phone
 *   is asked for it first (and we say so if
 *   it's refused)
 * - Each tap keeps its own id until it gets an
 *   answer: a retry after a lost reply never
 *   makes a second punch (server time counts)
 * - Clear messages: not on the branch network,
 *   "you're 340 m away, 120 m allowed", turn on
 *   location, branch not set up yet
 * - Today's punches and the day so far (net,
 *   late, overtime)
 */
export function TodayPunchCard({
  today,
}: {
  today: MeToday;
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

  const {
    send,
    busy,
    active,
    problem,
    zone,
  } =
    usePunchAction(today);

  const [
    now,
    setNow,
  ] =
    useState(() => new Date());

  useEffect(() => {
    const timer =
      window.setInterval(
        () => setNow(new Date()),
        30_000,
      );

    return () =>
      window.clearInterval(timer);
  }, []);

  const buttons =
    punchButtons(
      today.allowed,
    );

  const summary =
    today.summary;

  const modeIcon =
    today.mode === "ip"
      ? <Wifi aria-hidden="true" className="size-3.5" />
      : <MapPin aria-hidden="true" className="size-3.5" />;

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="type-body-sm text-fg-secondary">
            {formatDay(today.workDate, locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <p
            className="type-display font-semibold tabular-nums text-fg"
            aria-live="off"
          >
            {formatBranchTime(now.toISOString(), zone, locale)}
          </p>
          <p className="flex items-center gap-1.5 type-body-sm text-fg-secondary">
            <CalendarClock
              aria-hidden="true"
              className="size-4"
            />
            {today.assignment
              ? t("today.shift", {
                  name: isolate(today.assignment.templateName),
                  from: isolate(formatBranchTime(today.assignment.startAt, zone, locale)),
                  to: isolate(formatBranchTime(today.assignment.endAt, zone, locale)),
                })
              : t("today.noShift")}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <StatusBadge status={STATE_TONE[today.state]}>
            {t(`today.states.${today.state}`)}
          </StatusBadge>
          <span className="inline-flex items-center gap-1 type-caption text-fg-muted">
            {modeIcon}
            {t(`today.modes.${today.mode}`)}
          </span>
        </div>
      </div>

      {problem && (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={problem.title}
          description={problem.description}
        />
      )}

      {buttons.length > 0 ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {buttons.map(
            (button) => (
              <Button
                key={button.direction}
                size={button.primary ? "lg" : "md"}
                variant={button.primary ? "primary" : "outline"}
                className={button.primary ? "sm:col-span-2" : undefined}
                disabled={busy !== null}
                onClick={() => {
                  void send(button.direction);
                }}
              >
                {busy !== null &&
                active === button.direction ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-5 animate-spin"
                  />
                ) : (
                  BUTTON_ICON[button.direction]
                )}
                {busy === "locating" &&
                active === button.direction
                  ? t("today.locating")
                  : t(`today.buttons.${button.direction}`)}
              </Button>
            ),
          )}
        </div>
      ) : (
        <p className="rounded-input bg-surface-muted px-4 py-3 type-body-sm text-fg-secondary">
          {t("today.dayDone")}
        </p>
      )}

      {summary && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatTile
            icon={<Clock3 />}
            label={t("daily.net")}
            value={`${formatMinutes(summary.net, locale)} / ${formatMinutes(summary.standard, locale)}`}
          />
          <StatTile
            icon={<AlarmClock />}
            label={t("daily.late")}
            value={formatMinutes(summary.late, locale)}
          />
          <StatTile
            icon={<Timer />}
            label={t("daily.overtime")}
            value={formatMinutes(summary.overtime, locale)}
          />
        </div>
      )}

      {today.punches.length > 0 && (
        <div className="space-y-2">
          <h3 className="type-label text-fg">
            {t("today.punches")}
          </h3>
          <ol className="flex flex-wrap gap-2">
            {today.punches.map(
              (entry) => (
                <li
                  key={entry.id}
                  className={`flex items-center gap-2 rounded-input border border-border px-2.5 py-1.5 ${
                    entry.voided
                      ? "opacity-50 line-through"
                      : ""
                  }`}
                >
                  <DirectionBadge direction={entry.direction} />
                  <span className="type-body-sm font-semibold tabular-nums text-fg">
                    {formatBranchTime(entry.at, zone, locale)}
                  </span>
                </li>
              ),
            )}
          </ol>
        </div>
      )}
    </section>
  );
}
