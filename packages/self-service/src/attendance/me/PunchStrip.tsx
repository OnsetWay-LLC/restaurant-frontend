import {
  CalendarClock,
  ChevronRight,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  StatusBadge,
} from "@onsetway/ui";

import {
  formatBranchTime,
  isolate,
  zonedClock,
} from "@onsetway/app-kit";

import {
  greetingPart,
  initialsOf,
  punchButtons,
} from "../attendance-logic";

import type {
  MeToday,
} from "../attendance.types";

import {
  BUTTON_ICON,
  STATE_TONE,
} from "./TodayPunchCard";

import {
  usePunchAction,
} from "./use-punch-action";

/*
 * ==========================================
 * PUNCH STRIP (apps page)
 * ==========================================
 *
 * The first thing a linked employee sees after
 * signing in: hello + today's state and shift,
 * and ONE button — the punch that makes sense
 * now (in → out, back from break…). Same
 * rules and messages as the full card; the
 * rest (break, history, requests) is one tap
 * away in «My account».
 */
export function PunchStrip({
  today,
  accountHref,
}: {
  today: MeToday;
  accountHref: string;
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

  const main =
    punchButtons(today.allowed).find(
      (button) =>
        button.primary,
    );

  const hour =
    Number(
      zonedClock(new Date(), zone).slice(0, 2),
    );

  return (
    <section
      aria-label={t("strip.label")}
      className="space-y-3 rounded-card border border-border bg-surface/90 p-4 shadow-sm backdrop-blur-sm sm:p-5 dark:shadow-none"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft type-body font-semibold text-brand-primary"
          >
            {initialsOf(today.employee.name)}
          </span>
          <div className="min-w-0 space-y-1">
            <p className="truncate font-semibold text-fg">
              {t(`strip.greeting.${greetingPart(hour)}`, {
                name: isolate(today.employee.name.split(" ")[0] ?? ""),
              })}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <StatusBadge status={STATE_TONE[today.state]}>
                {t(`today.states.${today.state}`)}
              </StatusBadge>
              <span className="inline-flex items-center gap-1.5 type-caption text-fg-secondary">
                <CalendarClock
                  aria-hidden="true"
                  className="size-3.5"
                />
                {today.assignment
                  ? t("today.shift", {
                      name: isolate(today.assignment.templateName),
                      from: isolate(formatBranchTime(today.assignment.startAt, zone, locale)),
                      to: isolate(formatBranchTime(today.assignment.endAt, zone, locale)),
                    })
                  : t("today.noShift")}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {main ? (
            <Button
              size="lg"
              className="w-full sm:w-auto"
              disabled={busy !== null}
              onClick={() => {
                void send(main.direction);
              }}
            >
              {busy !== null &&
              active === main.direction ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-5 animate-spin"
                />
              ) : (
                BUTTON_ICON[main.direction]
              )}
              {busy === "locating"
                ? t("today.locating")
                : t(`today.buttons.${main.direction}`)}
            </Button>
          ) : (
            <span className="rounded-input bg-surface-muted px-3 py-2 type-body-sm text-fg-secondary">
              {t("strip.dayDone")}
            </span>
          )}
          <Link
            to={accountHref}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded-button px-3 type-body-sm font-medium text-brand-primary transition-colors hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {t("strip.openAccount")}
            <ChevronRight
              aria-hidden="true"
              className="size-4 rtl:rotate-180"
            />
          </Link>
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
    </section>
  );
}
