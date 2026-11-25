import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Bell,
  LayoutGrid,
  LogOut,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  useAccessProfile,
} from "@onsetway/access-control";

import {
  createNotificationNavigate,
  NOTIFICATIONS_HREF,
  NotificationBellButton,
  platformRoutes,
} from "@onsetway/app-kit";

import {
  MustChangePasswordBanner,
  signOut,
  useAuthSession,
} from "@onsetway/auth";

import {
  AccountGuideButton,
} from "./AccountGuideButton";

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
  LanguageSwitcher,
  PillNav,
  ThemeSwitcher,
  UserMenu,
  type BrandNavItem,
  type LanguageOption,
  type UserMenuItem,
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
} from "./account-sections";

import {
  SECTION_ICON,
} from "./account-icons";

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


/*
 * ==========================================
 * MY ACCOUNT — LAYOUT (/account/*)
 * ==========================================
 *
 * A personal space, not an admin screen:
 *
 *  [logo]  ( Home | Schedule | … | Apps )  [lang][☀][🔔][SN▾]
 *
 * - one light top bar: the brand logo, the
 *   sections as a pill bar (phones: its own
 *   row, swipes sideways), language, theme
 *   and a menu (security, apps, sign out)
 * - the section, full width, under it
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

  /*
   * /account/notifications isn't a section:
   * no pill is lit there.
   */
  const onNotifications =
    location.pathname.startsWith(NOTIFICATIONS_HREF);

  /*
   * The signed-in user: a notification about
   * them (their account locked) opens their own
   * page, not the admin one.
   */
  const viewerId =
    useAuthSession()?.user.id ?? null;
  const notifyNavigate =
    useMemo(
      () => createNotificationNavigate(platformRoutes, (path) => navigate(path)),
      [navigate],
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

  const signOutNow = () => {
    setSigningOut(true);
    void signOut();
  };

  /*
   * The sections, then Apps (another place,
   * so it closes the bar).
   */
  const items: BrandNavItem[] = [
    ...visible.map(
      (key) => ({
        key,
        label: t(`sections.${key}.nav`),
        icon: SECTION_ICON[key],
        href: sectionHref(key),
        active: key === current && !onNotifications,
      }),
    ),
    ...(hasApps
      ? [
          {
            key: "apps",
            label: tCommon("composite.apps"),
            icon: <LayoutGrid />,
            href: APPS_HOME_HREF,
          },
        ]
      : []),
  ];

  const menu: UserMenuItem[] = [
    {
      id: "notifications",
      label: tCommon("composite.notifications"),
      icon: <Bell className="size-4" />,
      onSelect: () => navigate(NOTIFICATIONS_HREF),
    },
    {
      id: "security",
      label: t("sections.security.nav"),
      icon: <ShieldCheck className="size-4" />,
      onSelect: () => navigate(sectionHref("security")),
    },
    ...(hasApps
      ? [
          {
            id: "apps",
            label: tCommon("composite.apps"),
            icon: <LayoutGrid className="size-4" />,
            onSelect: () => navigate(APPS_HOME_HREF),
          },
        ]
      : []),
    {
      id: "sign-out",
      label: tCommon("composite.signOut"),
      icon: <LogOut className="size-4 rtl:rotate-180" />,
      destructive: true,
      separatorBefore: true,
      disabled: signingOut,
      onSelect: signOutNow,
    },
  ];

  const nav = (className: string) => (
    <PillNav
      ariaLabel={t("nav.label")}
      items={items}
      onNavigate={(item) => {
        navigate(item.href);
      }}
      className={className}
    />
  );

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
    <div className="min-h-dvh bg-app-canvas text-fg">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-app-bg/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[96rem] items-center gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <Link
            to={sectionHref("home")}
            aria-label={t("sections.home.title")}
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <OnsetwayBrand size="clamp(2.5rem, 4vw, 3.25rem)" />
          </Link>

          {nav("mx-auto hidden lg:block")}

          <div className="ms-auto flex items-center gap-2 lg:ms-0">
            <div className="hidden w-[9.5rem] sm:block">
              {language}
            </div>

            <AccountGuideButton view={sectionFromPath(location.pathname)} />

            <ThemeSwitcher
              theme={theme}
              onThemeChange={(next) => {
                applyTheme(next);
                setTheme(next);
              }}
              switchToLightLabel={tCommon("theme.switchToLight")}
              switchToDarkLabel={tCommon("theme.switchToDark")}
            />

            <NotificationBellButton
              onNavigate={notifyNavigate}
              viewerId={viewerId}
            />

            <UserMenu
              name={name}
              email={
                me
                  ? t("identity.code", { code: me.employee.code })
                  : profile?.user.email ?? undefined
              }
              items={menu}
              dir={i18n.dir()}
              ariaLabel={tCommon("userMenu")}
            />
          </div>
        </div>

        {/* Phones and tablets: the bar on its own row, swipe sideways */}
        <div className="mx-auto w-full max-w-[96rem] px-4 pb-2.5 sm:px-6 lg:hidden">
          {nav("w-full")}
        </div>
      </header>

      <main className="mx-auto w-full max-w-[96rem] space-y-5 px-4 pb-10 pt-5 sm:px-6 lg:px-8">
        <div className="sm:hidden">
          {language}
        </div>

        <MustChangePasswordBanner />

        <SelfServiceScope branchId={me?.employee.branchId ?? null}>
          <Outlet context={context} />
        </SelfServiceScope>
      </main>
    </div>
  );
}
