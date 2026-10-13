import type {
  RouteObject,
} from "react-router-dom";

import {
  RequirePermission,
} from "@onsetway/access-control";

import type {
  BreadcrumbItem,
} from "../shell/breadcrumb";

import type {
  RestaurantRouteHandle,
} from "../router/route.types";

import {
  ForbiddenContent,
} from "./ForbiddenContent";

import {
  TenantOnlyRoute,
} from "./TenantOnlyRoute";

import type {
  FeatureDefinition,
} from "./feature.types";

export const HOME_BREADCRUMB: BreadcrumbItem = {
  labelKey:
    "navigation.dashboard",
  path: "/",
};

/*
 * ==========================================
 * BREADCRUMBS FOR A FEATURE
 * ==========================================
 *
 * Home › Section › [Parent ›] Page
 */
export function buildFeatureBreadcrumbs(
  feature: FeatureDefinition,
  features: readonly FeatureDefinition[],
): BreadcrumbItem[] {
  const trail: BreadcrumbItem[] = [
    HOME_BREADCRUMB,
  ];

  if (feature.section) {
    trail.push({
      labelKey: `navigation.sections.${feature.section}`,
    });
  }

  const parent =
    feature.parentKey
      ? features.find(
          (item) =>
            item.key ===
            feature.parentKey,
        )
      : undefined;

  if (parent) {
    trail.push({
      labelKey:
        parent.labelKey,
      path:
        "/" + parent.path,
    });
  }

  trail.push({
    labelKey:
      feature.labelKey,
  });

  return trail;
}

/*
 * ==========================================
 * ROUTES FOR ALL FEATURES
 * ==========================================
 *
 * Every page is wrapped in RequirePermission
 * with its own code. Not allowed → a 403
 * view inside the shell (sidebar stays).
 */
export function buildFeatureRoutes(
  features: readonly FeatureDefinition[],
): RouteObject[] {
  return features.map(
    (feature) => {
      const handle: RestaurantRouteHandle = {
        breadcrumbs:
          buildFeatureBreadcrumbs(
            feature,
            features,
          ),
      };

      return {
        path:
          feature.path,

        handle,

        element:
          feature.permission && feature.tenantOnly ? (
            <TenantOnlyRoute permission={feature.permission}>
              {feature.element}
            </TenantOnlyRoute>
          ) : feature.permission ? (
            <RequirePermission
              permission={
                feature.permission
              }
              fallback={
                <ForbiddenContent />
              }
            >
              {feature.element}
            </RequirePermission>
          ) : (
            feature.element
          ),
      };
    },
  );
}
