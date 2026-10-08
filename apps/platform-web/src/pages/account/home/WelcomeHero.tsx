import {
  BadgeCheck,
  MapPin,
} from "lucide-react";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  initialsOf,
  type MeToday,
} from "@onsetway/self-service";

import {
  HeroBanner,
} from "@onsetway/ui";

import {
  useBranchZones,
} from "../../../app/self-service/use-self";

/*
 * ==========================================
 * WELCOME HERO
 * ==========================================
 *
 * "Welcome back, Sara Nabil" on the brand
 * gradient: big initials, an "Employee" chip,
 * employee number · branch. Without an
 * employee file: name + sign-in email.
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

  const {
    profile,
  } =
    useAccessProfile();

  const branches =
    useBranchZones(
      Boolean(me),
    );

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
    <HeroBanner>
      <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
        <span
          aria-hidden="true"
          className="inline-flex size-20 shrink-0 items-center justify-center rounded-full bg-white text-[1.75rem] font-extrabold text-brand-primary shadow-lg ring-4 ring-white/30 sm:size-24 sm:text-[2rem]"
        >
          {initialsOf(name)}
        </span>

        <div className="min-w-0 space-y-2">
          <p className="type-body font-medium text-profile-fg-muted">
            {t("home.welcome")}
          </p>
          <h2 className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[1.75rem] font-extrabold leading-tight sm:text-[2.25rem]">
            <span className="min-w-0 break-words">{name}</span>
            {me && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 type-caption font-semibold backdrop-blur-sm">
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
    </HeroBanner>
  );
}
