import {
  useEffect,
  useState,
} from "react";

import {
  BadgeCheck,
  CalendarDays,
  MapPin,
} from "lucide-react";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  formatBranchTime,
  formatDay,
  zonedDay,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  initialsOf,
  useBranchZone,
  type MeToday,
  type PunchState,
} from "@onsetway/self-service";

import {
  HeroBanner,
} from "@onsetway/ui";

import {
  useBranchZones,
} from "../../../app/self-service/use-self";

const STATE_DOT: Record<PunchState, string> = {
  in: "bg-emerald-300",
  on_break: "bg-amber-200",
  out: "bg-white/60",
};

/*
 * ==========================================
 * WELCOME HERO
 * ==========================================
 *
 *  (SN) Welcome back            Sunday, 11 October
 *       Sara Nabil ✓ Employee              08:42
 *       No. 1024 · Main branch   ● You're on shift
 *
 * The brand orange with a light shift. Start
 * side: who I am. End side: today's date, the
 * branch clock and where I am in my day
 * (at work / on a break / off). Without an
 * employee file: name + sign-in email + clock.
 */
export function WelcomeHero({
  me,
}: {
  me: MeToday | null;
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

  const {
    profile,
  } =
    useAccessProfile();

  const branches =
    useBranchZones(
      Boolean(me),
    );

  const zone =
    useBranchZone(me?.employee.branchId);

  const [
    now,
    setNow,
  ] =
    useState(() => new Date());

  useEffect(() => {
    const timer =
      window.setInterval(
        () => setNow(new Date()),
        15_000,
      );

    return () =>
      window.clearInterval(timer);
  }, []);

  const name =
    me?.employee.name ??
    profile?.user.fullName ??
    profile?.user.username ??
    "";

  const branch =
    branches.data?.find(
      (entry) =>
        entry.id === me?.employee.branchId,
    )?.name;

  return (
    <HeroBanner decoration="none">
      <div className="flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          <span
            aria-hidden="true"
            className="inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-white text-[1.5rem] font-extrabold text-brand-primary shadow-md ring-4 ring-white/25 sm:size-20 sm:text-[1.75rem]"
          >
            {initialsOf(name)}
          </span>

          <div className="min-w-0 space-y-1.5">
            <p className="type-body-sm font-medium text-profile-fg-muted">
              {t("home.welcome")}
            </p>
            <h2 className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[1.5rem] font-extrabold leading-tight sm:text-[2rem]">
              <span className="min-w-0 break-words">{name}</span>
              {me && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 type-caption font-semibold">
                  <BadgeCheck
                    aria-hidden="true"
                    className="size-3.5"
                  />
                  {t("home.employee")}
                </span>
              )}
            </h2>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 type-body-sm text-profile-fg-muted">
              {me ? (
                <>
                  <span>
                    {t("identity.code", {
                      code: me.employee.code,
                    })}
                  </span>
                  {branch && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      <bdi>{branch}</bdi>
                    </span>
                  )}
                </>
              ) : (
                profile?.user.email && (
                  <bdi>{profile.user.email}</bdi>
                )
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-white/20 pt-4 md:items-end md:border-t-0 md:pt-0">
          <p className="inline-flex items-center gap-1.5 type-body-sm font-medium text-profile-fg-muted">
            <CalendarDays
              aria-hidden="true"
              className="size-4"
            />
            {formatDay(me?.workDate ?? zonedDay(now, zone), locale, {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <p
            className="text-[2.5rem] font-extrabold leading-none tabular-nums sm:text-[3rem]"
            aria-live="off"
          >
            {formatBranchTime(now.toISOString(), zone, locale)}
          </p>
          {me && (
            <p className="inline-flex items-center gap-2 type-body-sm font-semibold">
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ${STATE_DOT[me.state]} ${me.state === "in" ? "animate-pulse" : ""}`}
              />
              {t(`home.state.${me.state}`)}
            </p>
          )}
        </div>
      </div>
    </HeroBanner>
  );
}
