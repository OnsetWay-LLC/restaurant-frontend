import {
  Bug,
  FileQuestion,
  LockKeyhole,
  ServerCrash,
  ShieldX,
  UserX,
  WifiOff,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/*
 * ==========================================
 * ERROR PAGE CATALOG
 * ==========================================
 *
 * The single source of truth for every
 * full-page error in every staff app.
 *
 * All kinds render with the same layout;
 * only the numeral/icon, the text and the
 * actions change.
 *
 * Text lives in the `errors` namespace:
 *
 * pages.<kind>.badge
 * pages.<kind>.title
 * pages.<kind>.description
 */
export type ErrorPageKind =
  | "notFound"
  | "forbidden"
  | "noAppAccess"
  | "noApplications"
  | "serverError"
  | "appError"
  | "serviceUnavailable"
  | "offline";

export type ErrorPageAction =
  /*
   * The current app's home.
   */
  | "goHome"
  /*
   * Browser history back (home when there
   * is no history).
   */
  | "goBack"
  /*
   * onRetry, or a page reload.
   */
  | "tryAgain"
  /*
   * The staff App Launcher (/apps).
   */
  | "switchApp"
  | "goToApps"
  /*
   * Only rendered when onSignOut is given.
   */
  | "signOut";

export interface ErrorPageDefinition {
  /*
   * Big numeral. null → the icon is shown
   * large instead.
   */
  code:
    string
    | null;

  icon:
    LucideIcon;

  primaryAction:
    ErrorPageAction;

  secondaryAction?:
    ErrorPageAction;

  /*
   * Show a copyable support reference
   * (error code + time).
   */
  showReference:
    boolean;
}

export const ERROR_PAGE_CATALOG: Record<
  ErrorPageKind,
  ErrorPageDefinition
> = {
  notFound: {
    code: "404",
    icon: FileQuestion,
    primaryAction: "goHome",
    secondaryAction: "goBack",
    showReference: false,
  },

  forbidden: {
    code: "403",
    icon: ShieldX,
    primaryAction: "goHome",
    secondaryAction: "switchApp",
    showReference: false,
  },

  noAppAccess: {
    code: "403",
    icon: LockKeyhole,
    primaryAction: "goToApps",
    secondaryAction: "signOut",
    showReference: false,
  },

  /*
   * Signed in, but the account has no
   * application at all (0 apps). "Try again"
   * reloads access after an admin assigns a
   * role.
   */
  noApplications: {
    code: null,
    icon: UserX,
    primaryAction: "tryAgain",
    secondaryAction: "signOut",
    showReference: false,
  },

  serverError: {
    code: "500",
    icon: ServerCrash,
    primaryAction: "tryAgain",
    secondaryAction: "goHome",
    showReference: true,
  },

  /*
   * The page itself broke while drawing (not
   * the server): no "500", same way out.
   */
  appError: {
    code: null,
    icon: Bug,
    primaryAction: "tryAgain",
    secondaryAction: "goHome",
    showReference: true,
  },

  serviceUnavailable: {
    code: "503",
    icon: Wrench,
    primaryAction: "tryAgain",
    showReference: true,
  },

  offline: {
    code: null,
    icon: WifiOff,
    primaryAction: "tryAgain",
    showReference: false,
  },
};

export const ERROR_PAGE_KINDS =
  Object.keys(
    ERROR_PAGE_CATALOG,
  ) as ErrorPageKind[];

/*
 * The staff App Launcher. ?stay=1: the user
 * chose to go there, so it never bounces them
 * back into their only app.
 */
export const APP_LAUNCHER_HREF =
  "/apps?stay=1";
