import type {
  AccessProfile,
} from "@onsetway/access-control";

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
 * Only applications from the Backend
 * (accessProfile.applications) that the
 * frontend catalog knows are counted.
 */
export type LauncherTarget =
  | {
      type: "none";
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

export function decideLauncherTarget(
  profile: AccessProfile,
  catalog: readonly AppCatalogItem[],
): LauncherTarget {
  const apps =
    getAvailableApps(
      profile,
      catalog,
    );

  if (
    apps.length === 0
  ) {
    return {
      type: "none",
    };
  }

  if (
    apps.length === 1
  ) {
    return {
      type: "open",
      app: apps[0],
    };
  }

  return {
    type: "choose",
    apps,
  };
}
