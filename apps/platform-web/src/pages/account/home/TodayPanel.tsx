import {
  useEffect,
  useState,
} from "react";

import {
  CalendarDays,
  Clock3,
  LoaderCircle,
  MapPin,
  Sun,
  TriangleAlert,
  Wifi,
} from "lucide-react";

import {
  formatBranchTime,
  formatDay,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  BUTTON_ICON,
  punchButtons,
  shiftText,
  STATE_TONE,
  usePunchAction,
  type MeToday,
} from "@onsetway/self-service";

import {
  Button,
  InfoBanner,
  StatusBadge,
} from "@onsetway/ui";

/*
 * ==========================================
 * TODAY — PUNCH PANEL (Home)
 * ==========================================
 *
 * The day at a glance and the punch that
 * makes sense now (one big button; break /
 * other allowed punches as small ones). Same
 * rules and messages as everywhere
 * (usePunchAction → POST /attendance/
 * check-ins).
 */
export function TodayPanel({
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

  const {
    send,
    busy,
    active,
    problem,
    zone,
  } =
    usePunchAction(me);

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
    punchButtons(me.allowed);

  const main =
    buttons.find((button) => button.primary);

  const others =
    buttons.filter((button) => !button.primary);

  const icon = (direction: (typeof buttons)[number]["direction"]) =>
    busy !== null && active === direction ? (
      <LoaderCircle
        aria-hidden="true"
        className="size-5 animate-spin"
      />
    ) : (
      BUTTON_ICON[direction]
    );

  return (
    <section className="flex h-full flex-col gap-5 rounded-[1.25rem] border border-border bg-surface p-5 shadow-xs sm:p-6 dark:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 type-section-title font-bold text-fg">
            <Sun
              aria-hidden="true"
              className="size-5 text-warning"
            />
            {t("home.today.title")}
          </h2>
          <p className="type-caption text-fg-muted">
            {t("home.today.subtitle")}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1.5 type-caption font-medium text-fg-secondary">
          <CalendarDays
            aria-hidden="true"
            className="size-3.5"
          />
          {formatDay(me.workDate, locale, {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p
            className="text-[2.75rem] font-extrabold leading-none tabular-nums text-fg sm:text-[3.25rem]"
            aria-live="off"
          >
            {formatBranchTime(now.toISOString(), zone, locale)}
          </p>
          <p className="flex items-center gap-1.5 type-body-sm text-fg-secondary">
            <Clock3
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            <span className="font-medium text-fg-muted">
              {t("home.today.shift")}
            </span>
            {shiftText(me.assignment, zone, locale, tAtt)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <StatusBadge status={STATE_TONE[me.state]}>
            {tAtt(`today.states.${me.state}`)}
          </StatusBadge>
          <span className="inline-flex items-center gap-1 type-caption text-fg-muted">
            {me.mode === "ip" ? (
              <Wifi
                aria-hidden="true"
                className="size-3.5"
              />
            ) : (
              <MapPin
                aria-hidden="true"
                className="size-3.5"
              />
            )}
            {tAtt(`today.modes.${me.mode}`)}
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

      <div className="mt-auto flex flex-col gap-2 sm:flex-row">
        {main ? (
          <Button
            size="lg"
            className="w-full rounded-2xl shadow-lg shadow-brand-primary/25 sm:flex-1"
            disabled={busy !== null}
            onClick={() => {
              void send(main.direction);
            }}
          >
            {icon(main.direction)}
            {busy === "locating" && active === main.direction
              ? tAtt("today.locating")
              : tAtt(`today.buttons.${main.direction}`)}
          </Button>
        ) : (
          <p className="w-full rounded-2xl bg-surface-muted sm:flex-1 px-4 py-3 text-center type-body-sm font-medium text-fg-secondary">
            {tAtt("today.dayDone")}
          </p>
        )}
        {others.map(
          (button) => (
            <Button
              key={button.direction}
              size="lg"
              variant="outline"
              className="rounded-2xl"
              disabled={busy !== null}
              onClick={() => {
                void send(button.direction);
              }}
            >
              {icon(button.direction)}
              {tAtt(`today.buttons.${button.direction}`)}
            </Button>
          ),
        )}
      </div>
    </section>
  );
}
