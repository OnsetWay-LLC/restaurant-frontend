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
  AppLanguageSwitcher,
} from "../AppLanguageSwitcher";

import {
  ApprovalProvider,
} from "./ApprovalProvider";

import {
  PosShell,
} from "./PosShell";

import {
  TerminalGate,
} from "./TerminalGate";

import {
  lockOperator,
  type PosOperator,
} from "./terminal-store";

/*
 * Platform pages (full page load through the
 * Gateway). ?stay=1: the user chose the apps
 * page — never bounce back here.
 */
const APPS_HOME_HREF = "/apps?stay=1";

const ACCOUNT_HREF = "/account";

/*
 * ==========================================
 * POS — cashier / waiter app
 * ==========================================
 *
 * Device + PIN gate (or a manager's account) →
 * the platform top bar → manager approvals →
 * the shell (floor, ordering, orders, table
 * calls, drawer, reports, device & sync).
 */
export function PosApp() {
  return <TerminalGate>{(operator) => <PosWorkspace key={`${operator.userId}:${operator.terminal.id}`} operator={operator} />}</TerminalGate>;
}

function PosWorkspace({ operator }: { operator: PosOperator }) {
  const { t: tCommon } = useTranslation("common");
  const { t: tApps } = useTranslation("platform/apps");
  const { t } = useTranslation("pos/pos");
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [signingOut, setSigningOut] = useState(false);
  const pin = operator.mode === "pin";

  return (
    <div className="flex min-h-dvh flex-col bg-app-bg text-fg">
      {/*
        * PIN mode: "sign out" = lock the screen
        * (the cashier's session ends, the PIN pad
        * comes back). Account mode: the normal
        * platform sign-out.
        */}
      <AppTopBar
        appName={tApps("applications.pos.title")}
        appIcon={<ShoppingCart />}
        homeHref={APPS_HOME_HREF}
        homeLabel={tCommon("composite.apps")}
        accountHref={ACCOUNT_HREF}
        accountLabel={tCommon("composite.myAccount")}
        signOutLabel={pin ? t("nav.lock") : tCommon("composite.signOut")}
        signingOut={signingOut}
        onSignOut={() => {
          if (pin) {
            lockOperator();
            return;
          }

          setSigningOut(true);
          void signOut();
        }}
      >
        <AppLanguageSwitcher app="pos" />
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

      <div className="flex-1">
        <ApprovalProvider>
          <PosShell operator={operator} />
        </ApprovalProvider>
      </div>
    </div>
  );
}
