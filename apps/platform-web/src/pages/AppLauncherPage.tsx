import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ArrowRight,
  Grid2X2,
  LogOut,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  LanguageSwitcher,
  ThemeSwitcher,
  type LanguageOption,
} from "@onsetway/ui";

import {
  signOut,
} from "@onsetway/auth";

import {
  ErrorPage,
  FullPageLoader,
  errorPageKindFromError,
  errorReferenceFromError,
} from "@onsetway/error-pages";

import {
  loadMyAccessProfile,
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
  APP_CATALOG,
} from "../config/app-catalog";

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
 * Backend is the authorization source
 * of truth.
 *
 * GET /security/me/access-profile
 */
const accessProfileState =
  useAccessProfile();

useEffect(
  () => {
    /*
     * Failures are rendered from the store
     * state (error page below).
     */
    void loadMyAccessProfile().catch(
      () => undefined,
    );
  },
  [],
);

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
 * APPLICATION ACCESS
 * ==========================================
 *
 * Backend already resolved:
 *
 * - roles
 * - inheritance
 * - allow / deny
 * - scope
 * - application access
 *
 * Frontend only intersects the effective
 * application access with its local
 * application catalog.
 */
const availableApps =
  useMemo(
    () => {
      const accessProfile =
        accessProfileState
          .profile;

      /*
       * Profile is not available yet.
       *
       * Do NOT fall back to the full
       * catalog because that would briefly
       * expose unauthorized applications.
       */
      if (
        !accessProfile
      ) {
        return [];
      }

      /*
       * Backend result is the authority.
       *
       * Example:
       *
       * restaurant
       * pos
       * kds
       */
      const allowedAppCodes =
        new Set(
          accessProfile
            .applications
            .map(
              (
                application,
              ) =>
                application.code,
            ),
        );

      /*
       * APP_CATALOG contains only frontend
       * navigation / presentation metadata.
       *
       * Authorization comes from Backend.
       */
      return APP_CATALOG.filter(
        (
          app,
        ) =>
          allowedAppCodes.has(
            app.code,
          ),
      );
    },
    [
      accessProfileState
        .profile,
    ],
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

  /*
   * ==========================================
   * ACCESS PROFILE LOADING
   * ==========================================
   */
  if (
    accessProfileState.status ===
      "idle" ||
    accessProfileState.status ===
      "loading"
  ) {
    return (
      <FullPageLoader />
    );
  }

  /*
   * ==========================================
   * ACCESS PROFILE ERROR
   * ==========================================
   *
   * Same unified error page as everywhere
   * else: offline / 503 / 500 chosen from the
   * actual error, with a real retry.
   */
  if (
    accessProfileState.status ===
      "error" ||
    !accessProfileState.profile
  ) {
    return (
      <ErrorPage
        kind={
          errorPageKindFromError(
            accessProfileState.error,
          )
        }
        reference={
          errorReferenceFromError(
            accessProfileState.error,
          )
        }
        homeHref="/apps"
        onRetry={() => {
          void loadMyAccessProfile(
            true,
          ).catch(
            () => {
              /*
               * Store already holds the new
               * error state.
               */
            },
          );
        }}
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
              productLabel="Restaurant"

              animatedMark={
                false
              }

              sphereSize="4.25rem"

              wordmarkWidth="8.75rem"

              gap="0.15rem"

              wordmarkOffset="-0.75rem"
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

            {/* Account security (incl. sign out of all devices) */}
            <Link
              to="/account/security"
              className={
                buttonVariants({
                  variant: "ghost",
                  size: "sm",
                })
              }
            >
              <ShieldCheck
                aria-hidden="true"
                className="size-4"
              />

              <span
                className="
                  hidden

                  sm:inline
                "
              >
                {t(
                  "actions.security",
                )}
              </span>

              <span
                className="
                  sr-only

                  sm:hidden
                "
              >
                {t(
                  "actions.security",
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

            onClick={() => {
              void handleLogout();
            }}
          >
            <LogOut
              aria-hidden="true"
              className="size-4"
            />

            {tCommon(
              "composite.signOut",
            )}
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
            <section
              aria-label={
                t(
                  "page.eyebrow",
                )
              }

              className="
                mx-auto

                grid
                max-w-[82rem]

                gap-4

                sm:grid-cols-2

                xl:grid-cols-4
              "
            >
              {availableApps.map(
                (
                  app,
                ) => {
                  const Icon =
                    app.icon;

                  const title =
                    t(
                      `applications.${app.code}.title`,
                    );

                  const description =
                    t(
                      `applications.${app.code}.description`,
                    );

                  return (
                    <button
                      key={
                        app.code
                      }

                      type="button"

                      aria-label={
                        t(
                          "actions.open",
                          {
                            application:
                              title,
                          },
                        )
                      }

                      onClick={() =>
                        openApplication(
                          app.href,
                        )
                      }

                      className="
                        group

                        relative

                        flex
                        min-h-[21rem]
                        w-full
                        flex-col

                        overflow-hidden

                        rounded-card

                        border
                        border-border-strong/70

                        bg-surface/95

                        p-7

                        text-start

                        shadow-sm

                        transition-[transform,border-color,box-shadow]
                        duration-200

                        hover:-translate-y-1
                        hover:border-brand-primary/60
                        hover:shadow-lg

                        focus-visible:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-focus-ring
                        focus-visible:ring-offset-2
                        focus-visible:ring-offset-app-bg
                      "
                    >
                      {/* Hover glow */}
                      <div
                        aria-hidden="true"

                        className="
                          pointer-events-none

                          absolute
                          -start-14
                          -top-14

                          size-40

                          rounded-full

                          bg-brand-soft

                          opacity-0

                          blur-2xl

                          transition-opacity
                          duration-300

                          group-hover:opacity-80

                          dark:group-hover:opacity-35
                        "
                      />

                      {/* Icon */}
                      <div
                        className="
                          relative

                          flex
                          size-14
                          shrink-0

                          items-center
                          justify-center

                          rounded-full

                          border
                          border-brand-primary/20

                          bg-brand-soft

                          text-brand-primary

                          transition-transform
                          duration-200

                          group-hover:scale-105
                        "
                      >
                        <Icon
                          aria-hidden="true"

                          className="
                            size-6
                          "
                        />
                      </div>

                      {/* Text */}
                      <div
                        className="
                          relative

                          mt-7
                        "
                      >
                        <h2
                          className="
                            font-serif
                            text-[1.65rem]
                            font-semibold
                            leading-[1.08]
                            tracking-[-0.02em]

                            text-fg
                          "
                        >
                          {
                            title
                          }
                        </h2>

                        <p
                          className="
                            mt-4

                            type-body

                            leading-6

                            text-fg-secondary
                          "
                        >
                          {
                            description
                          }
                        </p>
                      </div>

                      {/* Arrow */}
                      <div
                        className="
                          relative

                          mt-auto
                          pt-7
                        "
                      >
                        <div
                          className="
                            flex
                            size-11

                            items-center
                            justify-center

                            rounded-full

                            border
                            border-brand-primary/35

                            text-brand-primary

                            transition-[transform,background-color,color,border-color]
                            duration-200

                            group-hover:border-brand-primary
                            group-hover:bg-brand-primary
                            group-hover:text-white

                            dark:group-hover:text-neutral-950

                            ltr:group-hover:translate-x-1
                            rtl:group-hover:-translate-x-1
                          "
                        >
                          <ArrowRight
                            aria-hidden="true"

                            className="
                              size-5

                              rtl:rotate-180
                            "
                          />
                        </div>
                      </div>
                    </button>
                  );
                },
              )}
            </section>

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