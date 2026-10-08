import type {
  ReactNode,
} from "react";

import {
  LogOut,
  UserRound,
} from "lucide-react";

import {
  Button,
} from "../../components/button";

import {
  AppsHomeButton,
} from "../apps-home-button";

/*
 * ==========================================
 * APP TOP BAR
 * ==========================================
 *
 * A small bar for apps that don't have their
 * own header yet (POS, KDS):
 *
 * [⊞ Apps] | icon + app name   [My account] [Sign out]
 *
 * Labels come from the app (any language);
 * logical spacing, so it mirrors in RTL. On
 * phones the side buttons show their icon
 * only.
 */
export interface AppTopBarProps {
  appName: string;
  appIcon?: ReactNode;
  homeHref: string;
  homeLabel: string;
  accountHref: string;
  accountLabel: string;
  signOutLabel: string;
  onSignOut: () => void;
  signingOut?: boolean;
  /*
   * Extra controls before "My account"
   * (theme, language…).
   */
  children?: ReactNode;
}

export function AppTopBar({
  appName,
  appIcon,
  homeHref,
  homeLabel,
  accountHref,
  accountLabel,
  signOutLabel,
  onSignOut,
  signingOut = false,
  children,
}: AppTopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-surface/85 px-3 backdrop-blur sm:gap-3 sm:px-5">
      <AppsHomeButton
        href={homeHref}
        label={homeLabel}
      />

      <span
        aria-hidden="true"
        className="h-6 w-px bg-border"
      />

      <p className="flex min-w-0 flex-1 items-center gap-2 font-semibold text-fg">
        {appIcon && (
          <span
            aria-hidden="true"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4"
          >
            {appIcon}
          </span>
        )}
        <span className="truncate">
          {appName}
        </span>
      </p>

      {children}

      <a
        href={accountHref}
        aria-label={accountLabel}
        className="inline-flex min-h-10 items-center gap-2 rounded-button px-2.5 type-body-sm font-medium text-fg-secondary transition-colors hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <UserRound
          aria-hidden="true"
          className="size-4"
        />
        <span
          aria-hidden="true"
          className="hidden sm:inline"
        >
          {accountLabel}
        </span>
      </a>

      <Button
        variant="ghost"
        size="sm"
        aria-label={signOutLabel}
        isLoading={signingOut}
        onClick={onSignOut}
      >
        <LogOut
          aria-hidden="true"
          className="size-4 rtl:rotate-180"
        />
        <span
          aria-hidden="true"
          className="hidden sm:inline"
        >
          {signOutLabel}
        </span>
      </Button>
    </header>
  );
}
