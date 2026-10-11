import {
  LoaderCircle,
  MapPin,
  Route,
  TriangleAlert,
  Wifi,
} from "lucide-react";

import {
  formatBranchTime,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  BUTTON_ICON,
  dayJourney,
  usePunchAction,
  type MeToday,
  type PunchDirection,
} from "@onsetway/self-service";

import {
  Button,
  DayJourney,
  InfoBanner,
  SectionCard,
} from "@onsetway/ui";

/*
 * ==========================================
 * TODAY — MY DAY (Home)
 * ==========================================
 *
 *  ✓ Check in      08:00  Done
 *  ◉ Start break          [ Start break ]
 *  ○ End break
 *  ○ Check out
 *
 * The day as four steps; the punch is made
 * from the step that's due (other punches the
 * server allows right now — e.g. checking out
 * without a break — as small buttons under
 * it). Same rules and messages as everywhere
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

  const journey =
    dayJourney(me);

  const label = (direction: PunchDirection) =>
    busy === "locating" && active === direction
      ? tAtt("today.locating")
      : tAtt(`today.buttons.${direction}`);

  const icon = (direction: PunchDirection) =>
    busy !== null && active === direction ? (
      <LoaderCircle
        aria-hidden="true"
        className="size-5 animate-spin"
      />
    ) : (
      BUTTON_ICON[direction]
    );

  const action =
    journey.current && (
      <div className="flex flex-wrap gap-2">
        <Button
          className="rounded-xl shadow-md shadow-brand-primary/25"
          disabled={busy !== null}
          onClick={() => {
            void send(journey.current as PunchDirection);
          }}
        >
          {icon(journey.current)}
          {label(journey.current)}
        </Button>
        {journey.others.map((direction) => (
          <Button
            key={direction}
            variant="outline"
            className="rounded-xl"
            disabled={busy !== null}
            onClick={() => {
              void send(direction);
            }}
          >
            {icon(direction)}
            {label(direction)}
          </Button>
        ))}
      </div>
    );

  return (
    <SectionCard
      title={t("home.journey.title")}
      icon={<Route />}
      actions={
        <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 type-caption font-medium text-fg-secondary">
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
      }
    >
      <div className="space-y-4">
        {problem && (
          <InfoBanner
            tone="danger"
            icon={<TriangleAlert />}
            title={problem.title}
            description={problem.description}
          />
        )}

        <DayJourney
          steps={journey.steps.map((step) => ({
            key: step.direction,
            label: tAtt(`directions.${step.direction}`),
            icon: BUTTON_ICON[step.direction],
            status: step.status,
            time: step.at ? formatBranchTime(step.at, zone, locale) : undefined,
            note:
              step.status === "done"
                ? t("home.journey.done")
                : step.status === "skipped"
                  ? t("home.journey.skipped")
                  : step.status === "current"
                    ? t("home.journey.now")
                    : undefined,
          }))}
          action={action}
        />

        {!journey.current && (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-center type-body-sm font-medium text-fg-secondary">
            {tAtt("today.dayDone")}
          </p>
        )}
      </div>
    </SectionCard>
  );
}
