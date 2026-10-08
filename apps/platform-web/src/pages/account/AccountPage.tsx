import {
  useState,
  type ReactNode,
} from "react";

import {
  CalendarDays,
  ChevronRight,
  FilePenLine,
  Fingerprint,
  Inbox,
  LogOut,
  ShieldCheck,
  Sun,
  UserRoundX,
} from "lucide-react";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  MustChangePasswordBanner,
  signOut,
} from "@onsetway/auth";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  applyTheme,
  getInitialTheme,
  type ThemeMode,
} from "@onsetway/design-tokens";

import {
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  initialsOf,
  MyAttendanceSection,
  MyScheduleSection,
  MySwapsSection,
  SELF_SERVICE_HR,
  TodayPunchCard,
  type MeToday,
} from "@onsetway/self-service";

import {
  AppsHomeButton,
  Button,
  ErrorState,
  InfoBanner,
  LanguageSwitcher,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ThemeSwitcher,
  type LanguageOption,
} from "@onsetway/ui";

import {
  SelfServiceScope,
} from "../../app/self-service/SelfServiceScope";

import {
  useBranchZones,
  useSelf,
} from "../../app/self-service/use-self";

import {
  APP_CATALOG,
  APPS_HOME_HREF,
} from "../../config/app-catalog";

import {
  getAvailableApps,
} from "../launcher-target";

import {
  resolveAccountTab,
  visibleAccountTabs,
  type AccountTab,
} from "./account-tabs";

import {
  SecurityTab,
} from "./SecurityTab";

const languages: LanguageOption[] =
  SUPPORTED_LANGUAGES.map(
    (language) => ({
      value:
        language.code,
      label:
        language.nativeName,
    }),
  );

const TAB_ICON: Record<AccountTab, ReactNode> = {
  today: <Sun aria-hidden="true" />,
  schedule: <CalendarDays aria-hidden="true" />,
  attendance: <Fingerprint aria-hidden="true" />,
  requests: <Inbox aria-hidden="true" />,
  security: <ShieldCheck aria-hidden="true" />,
};

/*
 * ==========================================
 * MY ACCOUNT — /account
 * ==========================================
 *
 * One home for "me", whatever apps I have
 * (POS only, KDS only, Restaurant, several,
 * or none):
 *
 * - Today      punch in / out / break
 * - Schedule   next 14 days, ask to swap
 * - Attendance my punches, ask to fix one
 * - Requests   swaps waiting for me / mine
 *              (leave, advances… later)
 * - Security   change password, sign out
 *              of all devices
 *
 * The first four need an employee file
 * (GET /attendance/me/today); everyone gets
 * Security. "← Apps" goes back to the apps
 * page without bouncing into a single app.
 */
export function AccountPage() {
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
    params,
    setParams,
  ] =
    useSearchParams();

  const {
    today,
    link,
  } =
    useSelf();

  const {
    profile,
  } =
    useAccessProfile();

  /*
   * No app at all → nothing to go back to
   * (the apps page would send them here).
   */
  const hasApps =
    profile !== null &&
    getAvailableApps(
      profile,
      APP_CATALOG,
    ).length > 0;

  const visible =
    visibleAccountTabs(link);

  /*
   * Couldn't ask (offline, server error) — not
   * "you're not an employee": offer a retry.
   */
  const failed =
    link === "unavailable" &&
    ![401, 403, 404].includes(
      toApiError(today.error).status ?? 0,
    );

  const tab =
    resolveAccountTab(
      params.get("tab"),
      visible,
    );

  const [
    theme,
    setTheme,
  ] =
    useState<ThemeMode>(
      () =>
        getInitialTheme(),
    );

  const [
    isLoggingOut,
    setIsLoggingOut,
  ] =
    useState(false);

  const currentLanguage =
    isSupportedLanguage(
      i18n.resolvedLanguage,
    )
      ? i18n.resolvedLanguage
      : "en";

  async function handleLogout() {
    if (isLoggingOut) {
      return;
    }

    setIsLoggingOut(true);

    await signOut();
  }

  const selectTab = (next: string) =>
    setParams(
      (current) => {
        const copy =
          new URLSearchParams(current);

        copy.set("tab", next);
        copy.delete("view");
        copy.delete("from");
        copy.delete("to");

        return copy;
      },
      {
        replace: true,
      },
    );

  return (
    <div className="min-h-dvh bg-app-bg text-fg">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between gap-3">
          {hasApps ? (
            <AppsHomeButton
              appearance="back"
              href={APPS_HOME_HREF}
              label={tCommon("composite.backToApps")}
              className="-ms-2"
            />
          ) : (
            <OnsetwayBrand size="2.5rem" />
          )}

          <div className="flex items-center gap-2">
            <div className="hidden w-[9.5rem] sm:block">
              <LanguageSwitcher
                languages={languages}
                value={currentLanguage}
                dir={i18n.dir()}
                ariaLabel={tCommon("composite.language")}
                placeholder={tCommon("composite.chooseLanguage")}
                onValueChange={(language) => {
                  if (isSupportedLanguage(language)) {
                    void changeAppLanguage("platform", language);
                  }
                }}
                size="sm"
                showIcon
              />
            </div>
            <ThemeSwitcher
              theme={theme}
              onThemeChange={(next) => {
                applyTheme(next);
                setTheme(next);
              }}
              switchToLightLabel={tCommon("theme.switchToLight")}
              switchToDarkLabel={tCommon("theme.switchToDark")}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label={tCommon("composite.signOut")}
              isLoading={isLoggingOut}
              onClick={() => {
                void handleLogout();
              }}
            >
              <LogOut
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
              <span
                aria-hidden="true"
                className="hidden sm:inline"
              >
                {tCommon("composite.signOut")}
              </span>
            </Button>
          </div>
        </header>

        <div className="sm:hidden">
          <LanguageSwitcher
            languages={languages}
            value={currentLanguage}
            dir={i18n.dir()}
            ariaLabel={tCommon("composite.language")}
            placeholder={tCommon("composite.chooseLanguage")}
            onValueChange={(language) => {
              if (isSupportedLanguage(language)) {
                void changeAppLanguage("platform", language);
              }
            }}
            size="sm"
            showIcon
          />
        </div>

        <MustChangePasswordBanner />

        <SelfServiceScope branchId={today.data?.employee.branchId ?? null}>
          <IdentityCard
            me={today.data ?? null}
            link={link}
          />

          {link === "pending" ? (
            <div className="space-y-3">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-64 w-full rounded-card" />
            </div>
          ) : visible.length === 1 ? (
            <section aria-label={t("tabs.security")}>
              <SecurityTab />
            </section>
          ) : (
            <Tabs
              value={tab}
              onValueChange={selectTab}
              dir={i18n.dir()}
            >
              <TabsList aria-label={t("tabs.label")}>
                {visible.map(
                  (value) => (
                    <TabsTrigger
                      key={value}
                      value={value}
                      icon={TAB_ICON[value]}
                    >
                      {t(`tabs.${value}`)}
                    </TabsTrigger>
                  ),
                )}
              </TabsList>

              {today.data && (
                <>
                  <TabsContent value="today">
                    <TodayTab me={today.data} />
                  </TabsContent>
                  <TabsContent value="schedule">
                    <MyScheduleSection today={today.data} />
                  </TabsContent>
                  <TabsContent value="attendance">
                    <MyAttendanceSection today={today.data} />
                  </TabsContent>
                  <TabsContent value="requests">
                    <RequestsTab me={today.data} />
                  </TabsContent>
                </>
              )}
              <TabsContent value="security">
                <SecurityTab />
              </TabsContent>
            </Tabs>
          )}

          {failed && (
            <ErrorState
              title={t("loadError")}
              onRetry={() => {
                void today.refetch();
              }}
              retryLabel={tCommon("composite.retry")}
            />
          )}
        </SelfServiceScope>
      </div>
    </div>
  );
}

/*
 * Who I am: name, employee number, branch —
 * or, without an employee file, my sign-in
 * and why punching isn't here.
 */
function IdentityCard({
  me,
  link,
}: {
  me: MeToday | null;
  link: ReturnType<typeof useSelf>["link"];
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

  const zones =
    useBranchZones(
      Boolean(me),
    );

  const name =
    me?.employee.name ??
    profile?.user.fullName ??
    profile?.user.username ??
    "";

  const branch =
    zones.data?.find(
      (entry) =>
        entry.id === me?.employee.branchId,
    )?.name;

  if (link === "pending") {
    return (
      <Skeleton className="h-24 w-full rounded-card" />
    );
  }

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-soft type-section-title font-semibold text-brand-primary"
        >
          {initialsOf(name)}
        </span>
        <div className="min-w-0">
          <p className="type-caption font-semibold uppercase tracking-[0.14em] text-brand-primary">
            {t("page.eyebrow")}
          </p>
          <h1 className="truncate type-page-title font-semibold text-fg">
            {name}
          </h1>
          <p className="flex flex-wrap items-center gap-x-2 type-body-sm text-fg-secondary">
            {me ? (
              <>
                <span>
                  {t("identity.code", {
                    code: me.employee.code,
                  })}
                </span>
                {branch && (
                  <>
                    <span aria-hidden="true">·</span>
                    <bdi>{branch}</bdi>
                  </>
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

      {(link === "not_linked" || link === "not_active") && (
        <InfoBanner
          tone="neutral"
          icon={<UserRoundX />}
          title={t(
            link === "not_linked"
              ? "identity.notLinked.title"
              : "identity.notActive.title",
          )}
          description={t(
            link === "not_linked"
              ? "identity.notLinked.description"
              : "identity.notActive.description",
          )}
        />
      )}
    </section>
  );
}

function TodayTab({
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

  return (
    <div className="space-y-4">
      <TodayPunchCard today={me} />

      <div className="grid gap-3 sm:grid-cols-2">
        <ShortcutCard
          to="?tab=attendance"
          icon={<Fingerprint />}
          title={t("today.punches")}
          description={t("today.punchesHint")}
        />
        <ShortcutCard
          to="?tab=attendance&view=corrections"
          icon={<FilePenLine />}
          title={t("today.corrections")}
          description={t("today.correctionsHint")}
        />
      </div>
    </div>
  );
}

function ShortcutCard({
  to,
  icon,
  title,
  description,
}: {
  to: string;
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
}) {
  return (
    <Link
      to={to}
      replace
      className="group flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-xs transition-colors hover:border-brand-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:shadow-none"
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-5">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-fg">
          {title}
        </span>
        <span className="block type-caption text-fg-secondary">
          {description}
        </span>
      </span>
      <ChevronRight
        aria-hidden="true"
        className="size-4 text-fg-muted rtl:rotate-180"
      />
    </Link>
  );
}

/*
 * Requests: shift swaps today (waiting for
 * my answer / mine / past); leave, early
 * leave, advances, payslips and reviews join
 * here in the next phases.
 */
function RequestsTab({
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

  const canSwap =
    useCan(SELF_SERVICE_HR.swapCreate);

  return (
    <div className="space-y-4">
      {canSwap && (
        <MySwapsSection myEmployeeId={me.employee.id} />
      )}

      <InfoBanner
        tone="neutral"
        icon={<Inbox />}
        title={t("requests.soon.title")}
        description={t("requests.soon.description")}
      />
    </div>
  );
}
