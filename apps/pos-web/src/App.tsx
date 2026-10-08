import {
  useState,
} from "react";

import {
  Hammer,
  ShoppingCart,
} from "lucide-react";

import {
  signOut,
} from "@onsetway/auth";

import {
  applyTheme,
  getInitialTheme,
  type ThemeMode,
} from "@onsetway/design-tokens";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  AppTopBar,
  EmptyState,
  ThemeSwitcher,
} from "@onsetway/ui";

/*
 * Platform pages (full page load through the
 * Gateway). ?stay=1: the user chose the apps
 * page — never bounce back here.
 */
const APPS_HOME_HREF = "/apps?stay=1";

const ACCOUNT_HREF = "/account";

/*
 * ==========================================
 * POS (placeholder)
 * ==========================================
 *
 * The POS screens aren't built yet. Until
 * then: a small top bar (back to the apps
 * page, «My account» — where staff punch —
 * and sign out) and a calm "on its way"
 * message.
 */
export default function App() {
  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tApps,
  } =
    useTranslation(
      "platform/apps",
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
    signingOut,
    setSigningOut,
  ] =
    useState(false);

  const name =
    tApps(
      "applications.pos.title",
    );

  return (
    <div className="flex min-h-dvh flex-col bg-app-bg text-fg">
      <AppTopBar
        appName={name}
        appIcon={<ShoppingCart />}
        homeHref={APPS_HOME_HREF}
        homeLabel={tCommon("composite.apps")}
        accountHref={ACCOUNT_HREF}
        accountLabel={tCommon("composite.myAccount")}
        signOutLabel={tCommon("composite.signOut")}
        signingOut={signingOut}
        onSignOut={() => {
          setSigningOut(true);
          void signOut();
        }}
      >
        <ThemeSwitcher
          theme={theme}
          onThemeChange={(next) => {
            applyTheme(next);
            setTheme(next);
          }}
          switchToLightLabel={tCommon("theme.switchToLight")}
          switchToDarkLabel={tCommon("theme.switchToDark")}
        />
      </AppTopBar>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <EmptyState
          icon={
            <Hammer
              aria-hidden="true"
              className="size-6"
            />
          }
          title={tCommon("comingSoon.title", {
            application: name,
          })}
          description={tCommon(
            "comingSoon.description",
          )}
        />
      </main>
    </div>
  );
}
