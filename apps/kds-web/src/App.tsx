import {
  useState,
} from "react";

import {
  ChefHat,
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
  ThemeSwitcher,
} from "@onsetway/ui";

import {
  AppLanguageSwitcher,
} from "./AppLanguageSwitcher";

import {
  KitchenScreen,
} from "./kds/KitchenScreen";

/*
 * Platform pages (full page load through the
 * Gateway). ?stay=1: the user chose the apps
 * page — never bounce back here.
 */
const APPS_HOME_HREF = "/apps?stay=1";

const ACCOUNT_HREF = "/account";

/*
 * ==========================================
 * KDS
 * ==========================================
 *
 * A small top bar (back to the apps page,
 * «My account» — where staff punch — and sign
 * out) above the kitchen screen.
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
      "applications.kds.title",
    );

  return (
    <div className="flex min-h-dvh flex-col bg-app-bg text-fg">
      <AppTopBar
        appName={name}
        appIcon={<ChefHat />}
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
        <AppLanguageSwitcher app="kds" />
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

      <main className="flex flex-1 flex-col">
        <KitchenScreen />
      </main>
    </div>
  );
}
