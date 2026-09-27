import {
  LayoutDashboard,
} from "lucide-react";

import type {
  NavigationItem,
} from "../shell/navigation";

import {
  NAVIGATION_SECTIONS,
  type FeatureDefinition,
} from "./feature.types";

/*
 * ==========================================
 * ALLOWED FEATURES
 * ==========================================
 *
 * Features the user may open (permission
 * codes only), in registry order.
 */
export function getAllowedFeatures(
  features: readonly FeatureDefinition[],
  permissions: ReadonlySet<string>,
): FeatureDefinition[] {
  return features.filter(
    (feature) =>
      !feature.permission ||
      permissions.has(
        feature.permission,
      ),
  );
}

/*
 * ==========================================
 * SIDEBAR NAVIGATION
 * ==========================================
 *
 * Home               (other apps, e.g. POS, open
 *                      from the /apps launcher)
 * ── Organization     (a section disappears
 * ── Security          when all its screens
 * ── Inventory         are forbidden)
 */
export function buildNavigation(
  features: readonly FeatureDefinition[],
  permissions: ReadonlySet<string>,
): NavigationItem[] {
  const allowed =
    getAllowedFeatures(
      features,
      permissions,
    ).filter(
      (feature) =>
        !feature.hidden,
    );

  const items: NavigationItem[] = [
    {
      key: "home",
      labelKey:
        "navigation.dashboard",
      icon:
        LayoutDashboard,
      path: "/",
    },
  ];

  for (const section of NAVIGATION_SECTIONS) {
    for (const feature of allowed) {
      if (
        feature.section !==
        section
      ) {
        continue;
      }

      items.push({
        key:
          feature.key,
        labelKey:
          feature.labelKey,
        icon:
          feature.icon,
        path:
          "/" + feature.path,
        permission:
          feature.permission,
        sectionKey:
          section,
      });
    }
  }

  return items;
}
