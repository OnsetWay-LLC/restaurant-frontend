import type {
  AccessProfile,
} from "@onsetway/access-control";

import type {
  LinkStatus,
} from "@onsetway/self-service";

import type {
  AppCatalogItem,
} from "../config/app-catalog";

/*
 * ==========================================
 * LAUNCHER TARGET (after sign-in)
 * ==========================================
 *
 * 0 apps  → /no-access
 * 1 app   → open it directly
 * 2+ apps → let the user choose on /apps
 *
 * An employee (linked to an employee file)
 * always lands on /apps first — that's where
 * they punch — and with no app at all goes to
 * «My account» instead of "no access".
 *
 * "stay" (/apps?stay=1, every "Apps" button)
 * means the user came back on purpose: never
 * bounce them into their only app again.
 *
 * Only applications from the Backend
 * (accessProfile.applications) that the
 * frontend catalog knows are counted.
 */
export type LauncherTarget =
  | {
      type: "none";
    }
  | {
      /*
       * Still asking whether the user is an
       * employee.
       */
      type: "wait";
    }
  | {
      type: "account";
    }
  | {
      type: "open";
      app: AppCatalogItem;
    }
  | {
      type: "choose";
      apps: AppCatalogItem[];
    };

export function getAvailableApps(
  profile: AccessProfile,
  catalog: readonly AppCatalogItem[],
): AppCatalogItem[] {
  const allowedCodes =
    new Set(
      profile.applications.map(
        (application) =>
          application.code,
      ),
    );

  return catalog.filter(
    (app) =>
      allowedCodes.has(
        app.code,
      ),
  );
}

export interface LauncherContext {
  stay: boolean;
  link: LinkStatus;
}

const NOT_AN_EMPLOYEE: LauncherContext = {
  stay: false,
  link: "not_linked",
};

export function decideLauncherTarget(
  profile: AccessProfile,
  catalog: readonly AppCatalogItem[],
  context: LauncherContext = NOT_AN_EMPLOYEE,
): LauncherTarget {
  const apps =
    getAvailableApps(
      profile,
      catalog,
    );

  const linked =
    context.link ===
    "linked";

  if (
    apps.length === 0
  ) {
    if (
      context.link ===
      "pending"
    ) {
      return {
        type: "wait",
      };
    }

    return linked
      ? {
          type: "account",
        }
      : {
          type: "none",
        };
  }

  if (
    apps.length === 1 &&
    !context.stay
  ) {
    if (
      context.link ===
      "pending"
    ) {
      return {
        type: "wait",
      };
    }

    if (!linked) {
      return {
        type: "open",
        app: apps[0],
      };
    }
  }

  return {
    type: "choose",
    apps,
  };
}
