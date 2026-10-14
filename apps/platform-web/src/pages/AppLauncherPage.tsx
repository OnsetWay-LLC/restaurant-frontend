import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Grid2X2,
  LogOut,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";

import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  createNotificationNavigate,
  NotificationBellButton,
  platformRoutes,
} from "@onsetway/app-kit";

import {
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  AppLaunchCard,
  AppLaunchGrid,
  Button,
  buttonVariants,
  LanguageSwitcher,
  ThemeSwitcher,
  type LanguageOption,
} from "@onsetway/ui";

import {
  MustChangePasswordBanner,
  signOut,
  useAuthSession,
} from "@onsetway/auth";

import {
  FullPageLoader,
} from "@onsetway/error-pages";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  applyTheme,
  getInitialTheme,
  type ThemeMode,
} from "@onsetway/design-tokens";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  PunchStrip,
} from "@onsetway/self-service";

import {
  ACCOUNT_HREF,
  APP_CATALOG,
} from "../config/app-catalog";

import {
  SelfServiceScope,
} from "../app/self-service/SelfServiceScope";

import {
  useSelf,
} from "../app/self-service/use-self";

import {
  decideLauncherTarget,
} from "./launcher-target";

/*
 * ==========================================
 * LANGUAGE OPTIONS
 * ==========================================
 */
const languages:
  LanguageOption[] =
  SUPPORTED_LANGUAGES.map(
    (
      language,
    ) => ({
      value:
        language.code,

      label:
        language.nativeName,
    }),
  );

export function AppLauncherPage() {

  /*
   * ==========================================
   * CURRENT USER ACCESS PROFILE
   * ==========================================
   *
   * Loaded by <AccessProfileGate> in the
   * router, so it is ready here.
   */
  const {
    profile,
  } =
    useAccessProfile();

  const [
  isLoggingOut,
  setIsLoggingOut,
] =
  useState(false);

  const {
    t,
  } =
    useTranslation(
      "platform/apps",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  /*
   * Is the user an employee (punch strip,
   * never bounced away from here)? Did they
   * come back on purpose (?stay=1 from an
   * "Apps" button)?
   */
  const {
    today,
    link,
  } =
    useSelf();

  const [
    params,
  ] =
    useSearchParams();

  const stay =
    params.get("stay") ===
    "1";

  /*
   * ==========================================
   * THEME
   * ==========================================
   */
  const [
    theme,
    setTheme,
  ] =
    useState<ThemeMode>(
      () =>
        getInitialTheme(),
    );

  /*
   * ==========================================
   * LANGUAGE
   * ==========================================
   */
  const currentLanguage =
    isSupportedLanguage(
      i18n.resolvedLanguage,
    )
      ? i18n.resolvedLanguage
      : "en";

  /*
   * ==========================================
   * WHERE TO GO AFTER SIGN-IN
   * ==========================================
   *
   * 0 apps  → /no-access («My account» for
   *           an employee)
   * 1 app   → open it directly (not for an
   *           employee, not after "Apps")
   * 2+ apps → choose here
   *
   * Only applications[] from the Backend,
   * intersected with the frontend catalog.
   */
  const target =
    useMemo(
      () =>
        profile
          ? decideLauncherTarget(
              profile,
              APP_CATALOG,
              {
                stay,
                link,
              },
            )
          : null,
      [profile, stay, link],
    );

  /*
   * The bell: restaurant links open the app,
   * «My account» links stay in this router.
   */
  const routerNavigate =
    useNavigate();

  /*
   * The signed-in user: a notification about
   * them (their account locked) opens their own
   * page, not the admin one.
   */
  const viewerId =
    useAuthSession()?.user.id ?? null;
  const notifyNavigate =
    useMemo(
      () => createNotificationNavigate(platformRoutes, (path) => routerNavigate(path)),
      [routerNavigate],
    );

  const availableApps =
    target?.type ===
    "choose"
      ? target.apps
      : [];

  /*
   * One app: replace (not push) so the
   * browser Back button does not bounce
   * between /apps and the app.
   */
  const openHref =
    target?.type ===
    "open"
      ? target.app.href
      : null;

  useEffect(
    () => {
      if (openHref) {
        window.location.replace(
          openHref,
        );
      }
    },
    [openHref],
  );

  /*
   * ==========================================
   * LANGUAGE CHANGE
   * ==========================================
   */
  function handleLanguageChange(
    language: string,
  ) {
    if (
      !isSupportedLanguage(
        language,
      )
    ) {
      return;
    }

    void changeAppLanguage(
      "platform",
      language,
    );
  }

  /*
   * ==========================================
   * THEME CHANGE
   * ==========================================
   */
  function handleThemeChange(
    nextTheme:
      ThemeMode,
  ) {
    applyTheme(
      nextTheme,
    );

    setTheme(
      nextTheme,
    );
  }

  /*
   * ==========================================
   * OPEN APPLICATION
   * ==========================================
   *
   * Each application is a separate Vite app,
   * therefore full document navigation here
   * is intentional.
   */
  function openApplication(
    href: string,
  ) {
    window.location.assign(
      href,
    );
  }

  /*
   * ==========================================
   * SIGN OUT (this browser only)
   * ==========================================
   *
   * "Sign out of all devices" lives in
   * /account/security.
   */
  async function handleLogout() {
    if (
      isLoggingOut
    ) {
      return;
    }

    setIsLoggingOut(
      true,
    );

    await signOut();
  }

  if (
    !target ||
    target.type ===
      "open" ||
    target.type ===
      "wait"
  ) {
    /*
     * Opening the only application, or still
     * asking whether the user is an employee.
     */
    return (
      <FullPageLoader />
    );
  }

  if (
    target.type ===
    "account"
  ) {
    return (
      <Navigate
        to={ACCOUNT_HREF}
        replace
      />
    );
  }

  if (
    target.type ===
    "none"
  ) {
    return (
      <Navigate
        to="/no-access"
        replace
      />
    );
  }

  return (
    <main
      className="
        relative
        min-h-screen
        overflow-hidden

        bg-app-bg
        text-fg
      "
    >
      {/* ==================================
          DECORATIVE BACKGROUND
         ================================== */}
      <div
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          inset-0
          overflow-hidden
        "
      >
        {/* Soft ambient glow */}
        <div
          className="
            absolute
            -top-36
            start-[28%]

            size-[28rem]

            rounded-full

            bg-brand-soft/65

            blur-3xl

            dark:bg-brand-soft/30
          "
        />

        {/* Left organic shape */}
        <div
          className="
            absolute
            -start-[17rem]
            top-[7rem]

            h-[32rem]
            w-[25rem]

            rotate-[18deg]

            rounded-[48%]

            border
            border-brand-primary/50

            bg-brand-soft/35

            dark:border-brand-primary/40
            dark:bg-brand-soft/20
          "
        />

        <div
          className="
            absolute
            -start-[15rem]
            top-[3rem]

            h-[33rem]
            w-[23rem]

            rotate-[14deg]

            rounded-[47%]

            border
            border-brand-primary/70
          "
        />

        {/* Top right shape */}
        <div
          className="
            absolute
            -end-[15rem]
            -top-[12rem]

            size-[28rem]

            rounded-full

            bg-brand-soft/45

            dark:bg-brand-soft/20
          "
        />

        {/* Bottom right organic shape */}
        <div
          className="
            absolute
            -bottom-[18rem]
            -end-[12rem]

            h-[33rem]
            w-[31rem]

            rotate-[-22deg]

            rounded-[48%]

            border
            border-brand-primary/65

            bg-brand-soft/35

            dark:bg-brand-soft/20
          "
        />

        <div
          className="
            absolute
            -bottom-[15rem]
            -end-[16rem]

            h-[31rem]
            w-[29rem]

            rotate-[-25deg]

            rounded-[46%]

            border
            border-brand-primary/45
          "
        />
      </div>

      {/* ==================================
          PAGE CONTAINER
         ================================== */}
      <div
        className="
          relative
          z-10

          mx-auto

          flex
          min-h-screen
          w-full
          max-w-[92rem]
          flex-col

          px-5
          py-5

          sm:px-7
          sm:py-6

          lg:px-10
          lg:py-8
        "
      >
        {/* ==================================
            HEADER
           ================================== */}
        <header
          className="
            flex
            items-center
            justify-between
            gap-5
          "
        >
          {/* Brand */}
          <div
            className="
              w-[11rem]

              sm:w-[13rem]

              lg:w-[15rem]
            "
          >
            <OnsetwayBrand
              size="4.5rem"
            />
          </div>

          {/* Controls */}
          <div
            className="
              flex
              items-center
              gap-3
            "
          >
            <div
              className="
                hidden
                w-[9.5rem]

                sm:block
              "
            >
              <LanguageSwitcher
                languages={
                  languages
                }

                value={
                  currentLanguage
                }

                dir={
                  i18n.dir()
                }

                ariaLabel={
                  tCommon(
                    "composite.language",
                  )
                }

                placeholder={
                  tCommon(
                    "composite.chooseLanguage",
                  )
                }

                onValueChange={
                  handleLanguageChange
                }

                size="sm"

                showIcon
              />
            </div>

            <div
              aria-hidden="true"
              className="
                hidden
                h-7
                w-px

                bg-border-strong

                sm:block
              "
            />

            <ThemeSwitcher
              theme={
                theme
              }

              onThemeChange={
                handleThemeChange
              }

              switchToLightLabel={
                tCommon(
                  "theme.switchToLight",
                )
              }

              switchToDarkLabel={
                tCommon(
                  "theme.switchToDark",
                )
              }
            />

            <NotificationBellButton
              onNavigate={notifyNavigate}
              viewerId={viewerId}
            />

            {/* My account (punch, requests, security) */}
            <Link
              to={ACCOUNT_HREF}
              className={
                buttonVariants({
                  variant: "ghost",
                  size: "sm",
                })
              }
            >
              <UserRound
                aria-hidden="true"
                className="size-4"
              />

              <span
                className="
                  hidden

                  sm:inline
                "
              >
                {tCommon(
                  "composite.myAccount",
                )}
              </span>

              <span
                className="
                  sr-only

                  sm:hidden
                "
              >
                {tCommon(
                  "composite.myAccount",
                )}
              </span>
            </Link>

            {/* Sign out — this browser only */}
            <Button
            variant="ghost"
            size="sm"

            isLoading={
              isLoggingOut
            }

            loadingText={
              tCommon(
                "composite.signOut",
              )
            }

            aria-label={tCommon(
              "composite.signOut",
            )}

            onClick={() => {
              void handleLogout();
            }}
          >
            <LogOut
              aria-hidden="true"
              className="size-4 rtl:rotate-180"
            />

            {/* Icon only on phones: the header
                must fit 375px */}
            <span
              aria-hidden="true"
              className="
                hidden

                sm:inline
              "
            >
              {tCommon(
                "composite.signOut",
              )}
            </span>
          </Button>
          </div>
        </header>

        {/* Mobile Language */}
        <div
          className="
            mt-5
            flex
            justify-end

            sm:hidden
          "
        >
          <div
            className="
              w-[9.5rem]
            "
          >
            <LanguageSwitcher
              languages={
                languages
              }

              value={
                currentLanguage
              }

              dir={
                i18n.dir()
              }

              ariaLabel={
                tCommon(
                  "composite.language",
                )
              }

              placeholder={
                tCommon(
                  "composite.chooseLanguage",
                )
              }

              onValueChange={
                handleLanguageChange
              }

              size="sm"

              showIcon
            />
          </div>
        </div>

        {/* Initial password reminder
            (must_change_password, v1.2 §4) */}
        <MustChangePasswordBanner
          className="mt-5"
        />

        {/* Employee: punch right here */}
        {today.data && (
          <div
            className="
              mx-auto
              mt-6
              w-full
              max-w-4xl
            "
          >
            <SelfServiceScope
              branchId={
                today.data.employee.branchId
              }
            >
              <PunchStrip
                today={
                  today.data
                }
                accountHref={
                  ACCOUNT_HREF
                }
              />
            </SelfServiceScope>
          </div>
        )}

        {/* ==================================
            MAIN CONTENT
           ================================== */}
        <div
          className="
            flex
            flex-1
            items-center
          "
        >
          <div
            className="
              w-full

              py-10

              lg:py-8
            "
          >
            {/* ==================================
                INTRO
               ================================== */}
            <header
              className="
                mx-auto
                mb-9
                max-w-3xl

                text-center

                lg:mb-10
              "
            >
              {/* Platform icon */}
              <div
                className="
                  relative

                  mx-auto
                  mb-5

                  flex
                  size-16

                  items-center
                  justify-center

                  rounded-full

                  border
                  border-brand-primary/45

                  bg-surface

                  text-brand-primary

                  shadow-sm
                "
              >
                <div
                  aria-hidden="true"
                  className="
                    absolute
                    -inset-2

                    rounded-full

                    border
                    border-brand-primary/15
                  "
                />

                <Grid2X2
                  aria-hidden="true"

                  className="
                    size-6
                  "
                />
              </div>

              {/* Eyebrow */}
              <div
                className="
                  mx-auto

                  flex
                  max-w-md

                  items-center
                  justify-center
                  gap-4
                "
              >
                <span
                  aria-hidden="true"
                  className="
                    h-px
                    w-16

                    bg-brand-primary/65
                  "
                />

                <p
                  className="
                    whitespace-nowrap

                    type-label
                    font-semibold

                    uppercase
                    tracking-[0.22em]

                    text-brand-primary
                  "
                >
                  {t(
                    "page.eyebrow",
                  )}
                </p>

                <span
                  aria-hidden="true"
                  className="
                    h-px
                    w-16

                    bg-brand-primary/65
                  "
                />
              </div>

              {/* Title */}
              <h1
                className="
                  mt-5

                  font-serif
                  text-[2.35rem]
                  font-semibold
                  leading-[1.05]
                  tracking-[-0.025em]

                  text-fg

                  sm:text-[3rem]

                  lg:text-[3.5rem]
                "
              >
                {t(
                  "page.title",
                )}
              </h1>

              {/* Description */}
              <p
                className="
                  mx-auto
                  mt-4
                  max-w-2xl

                  text-[0.95rem]
                  leading-6

                  text-fg-secondary

                  sm:text-base
                "
              >
                {t(
                  "page.description",
                )}
              </p>

              {/* Count */}
              <div
                className="
                  mx-auto
                  mt-5

                  flex
                  max-w-xs

                  items-center
                  justify-center
                  gap-4
                "
              >
                <span
                  aria-hidden="true"
                  className="
                    h-px
                    w-10

                    bg-brand-primary/55
                  "
                />

                <p
                  className="
                    whitespace-nowrap

                    type-body-sm
                    font-medium

                    text-fg-secondary
                  "
                >
                  {t(
                    "page.availableCount",
                    {
                      count:
                        availableApps.length,
                    },
                  )}
                </p>

                <span
                  aria-hidden="true"
                  className="
                    h-px
                    w-10

                    bg-brand-primary/55
                  "
                />
              </div>
            </header>

            {/* ==================================
                APPLICATIONS
               ================================== */}
            <AppLaunchGrid
              count={
                availableApps.length
              }
              aria-label={t(
                "page.eyebrow",
              )}
            >
              {availableApps.map(
                (app) => {
                  const title =
                    t(
                      `applications.${app.code}.title`,
                    );

                  return (
                    <AppLaunchCard
                      key={app.code}
                      icon={app.icon}
                      title={title}
                      description={t(
                        `applications.${app.code}.description`,
                      )}
                      actionLabel={t(
                        "actions.open",
                        {
                          application:
                            title,
                        },
                      )}
                      onOpen={() =>
                        openApplication(
                          app.href,
                        )
                      }
                    />
                  );
                },
              )}
            </AppLaunchGrid>

            {/* ==================================
                BOTTOM ORNAMENT
               ================================== */}
            <div
              aria-hidden="true"

              className="
                mx-auto
                mt-10

                flex
                max-w-sm

                items-center
                justify-center
                gap-4

                text-brand-primary
              "
            >
              <span
                className="
                  h-px
                  flex-1

                  bg-brand-primary/45
                "
              />

              <UtensilsCrossed
                className="
                  size-4
                "
              />

              <span
                className="
                  h-px
                  flex-1

                  bg-brand-primary/45
                "
              />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}