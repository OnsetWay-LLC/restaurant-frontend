import {
  useState,
} from "react";

import {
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
  ThemeSwitcher,
} from "@onsetway/ui";

import {
  WaiterCalls,
} from "./qr/WaiterCalls";

/*
 * Platform pages (full page load through the
 * Gateway). ?stay=1: the user chose the apps
 * page — never bounce back here.
 */
const APPS_HOME_HREF = "/apps?stay=1";

const ACCOUNT_HREF = "/account";

/*
 * ==========================================
 * POS
 * ==========================================
 *
 * The full POS isn't built yet. For now: the
 * top bar (apps page, «My account» — where
 * staff punch — and sign out) and the waiters'
 * table calls from the table QR.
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

      <main className="flex-1">
        <WaiterCalls />
      </main>
    </div>
  );
}
