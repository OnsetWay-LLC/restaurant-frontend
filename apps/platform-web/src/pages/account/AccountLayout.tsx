import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  CalendarDays,
  Fingerprint,
  House,
  Inbox,
  LayoutGrid,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import {
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  MustChangePasswordBanner,
  signOut,
} from "@onsetway/auth";

import {
  BrandSphere,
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
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  initialsOf,
} from "@onsetway/self-service";

import {
  AppsHomeButton,
  BottomTabBar,
  BrandSidebar,
  IconButton,
  LanguageSwitcher,
  ThemeSwitcher,
  type BrandNavItem,
  type LanguageOption,
} from "@onsetway/ui";

import {
  SelfServiceScope,
} from "../../app/self-service/SelfServiceScope";

import {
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
  legacyTabTarget,
  sectionFromPath,
  sectionHref,
  visibleSections,
  type AccountSectionKey,
} from "./account-sections";

import type {
  AccountContext,
} from "./account-context";

const languages: LanguageOption[] =
  SUPPORTED_LANGUAGES.map(
    (language) => ({
      value:
        language.code,
      label:
        language.nativeName,
    }),
  );

const SECTION_ICON: Record<AccountSectionKey, ReactNode> = {
  home: <House />,
  schedule: <CalendarDays />,
  attendance: <Fingerprint />,
  requests: <Inbox />,
  security: <ShieldCheck />,
};

/*
 * ==========================================
 * MY ACCOUNT — LAYOUT (/account/*)
 * ==========================================
 *
 * A personal space, not an admin screen:
 *
 * - brand-orange side menu (wide: icon +
 *   label; tablet: icons; phone: a floating
 *   tab bar at the bottom)
 * - a light top bar: section title + today's
 *   date, language, theme, initials
 * - the section, full width
 *
 * Sections come from account-sections.ts.
 * Employee-only sections are hidden for a
 * sign-in without an employee file; opening
 * one by URL goes back to Home.
 */
export function AccountLayout() {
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

  const location =
    useLocation();

  const navigate =
    useNavigate();

  const {
    profile,
  } =
    useAccessProfile();

  const {
    today,
    link,
  } =
    useSelf();

  const me =
    today.data ??
    null;

  const [
    theme,
    setTheme,
  ] =
    useState<ThemeMode>(
      () =>
        getInitialTheme(),
    );

  const [
    signingOut,
    setSigningOut,
  ] =
    useState(false);

  const current =
    sectionFromPath(
      location.pathname,
    );

  const visible =
    visibleSections(link);

  /*
   * Each section starts at the top.
   */
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0 });
    }
  }, [location.pathname, location.hash]);

  const legacy =
    legacyTabTarget(
      location.search,
      location.hash,
    );

  if (legacy) {
    return (
      <Navigate
        to={legacy}
        replace
      />
    );
  }

  if (
    link !== "pending" &&
    !visible.includes(current)
  ) {
    return (
      <Navigate
        to={sectionHref("home")}
        replace
      />
    );
  }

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

  const name =
    me?.employee.name ??
    profile?.user.fullName ??
    profile?.user.username ??
    "";

  const items: BrandNavItem[] =
    visible.map(
      (key) => ({
        key,
        label: t(`sections.${key}.nav`),
        icon: SECTION_ICON[key],
        href: sectionHref(key),
        active: key === current,
      }),
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const language = (
    <LanguageSwitcher
      languages={languages}
      value={
        isSupportedLanguage(i18n.resolvedLanguage)
          ? i18n.resolvedLanguage
          : "en"
      }
      dir={i18n.dir()}
      ariaLabel={tCommon("composite.language")}
      placeholder={tCommon("composite.chooseLanguage")}
      onValueChange={(next) => {
        if (isSupportedLanguage(next)) {
          void changeAppLanguage("platform", next);
        }
      }}
      size="sm"
      showIcon
    />
  );

  const context: AccountContext = {
    me,
    link,
    today,
  };

  return (
    <div className="flex min-h-dvh bg-app-canvas text-fg">
      <BrandSidebar
        ariaLabel={t("nav.label")}
        header={
          <span className="flex items-center gap-3">
            <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-md">
              <BrandSphere className="size-full" />
            </span>
            <span className="hidden min-w-0 lg:block">
              <span className="block type-section-title font-bold leading-tight">
                {t("page.eyebrow")}
              </span>
              <span className="block type-caption text-profile-fg-muted">
                Onsetway
              </span>
            </span>
          </span>
        }
        items={items}
        secondaryItems={
          hasApps
            ? [
                {
                  key: "apps",
                  label: tCommon("composite.apps"),
                  icon: <LayoutGrid />,
                  href: APPS_HOME_HREF,
                },
              ]
            : []
        }
        onNavigate={(item) => {
          navigate(item.href);
        }}
        user={{
          name,
          initials: initialsOf(name),
          subtitle: me
            ? t("identity.code", { code: me.employee.code })
            : profile?.user.email ?? undefined,
        }}
        signOutLabel={tCommon("composite.signOut")}
        signingOut={signingOut}
        onSignOut={() => {
          setSigningOut(true);
          void signOut();
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border/70 bg-app-bg/80 backdrop-blur">
          <div className="mx-auto flex w-full max-w-[96rem] items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-1 ring-border md:hidden dark:bg-white/95">
              <BrandSphere className="size-full" />
            </span>

            <div className="min-w-0 flex-1">
              <h1 className="truncate type-section-title font-bold text-fg sm:type-page-title">
                {t(`sections.${current}.title`)}
              </h1>
              <p className="truncate type-caption text-fg-secondary sm:type-body-sm">
                {formatDay(todayDay(), locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
            </div>

            {hasApps && (
              <AppsHomeButton
                appearance="icon"
                href={APPS_HOME_HREF}
                label={tCommon("composite.apps")}
                className="md:hidden"
              />
            )}

            <div className="hidden w-[9.5rem] sm:block">
              {language}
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

            {/* Phones: the side menu (with sign out) is hidden */}
            <IconButton
              variant="ghost"
              className="md:hidden"
              icon={<LogOut className="size-5 rtl:rotate-180" />}
              aria-label={tCommon("composite.signOut")}
              disabled={signingOut}
              onClick={() => {
                setSigningOut(true);
                void signOut();
              }}
            />

            <span
              aria-hidden="true"
              className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft type-body-sm font-bold text-brand-primary ring-2 ring-brand-primary/25 sm:inline-flex"
            >
              {initialsOf(name)}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[96rem] flex-1 space-y-5 px-4 pb-28 pt-5 sm:px-6 md:pb-10 lg:px-8">
          <div className="sm:hidden">
            {language}
          </div>

          <MustChangePasswordBanner />

          <SelfServiceScope branchId={me?.employee.branchId ?? null}>
            <Outlet context={context} />
          </SelfServiceScope>
        </main>
      </div>

      <BottomTabBar
        ariaLabel={t("nav.label")}
        items={items}
        onNavigate={(item) => {
          navigate(item.href);
        }}
      />
    </div>
  );
}
