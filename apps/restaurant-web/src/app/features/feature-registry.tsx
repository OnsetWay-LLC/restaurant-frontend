import {
  Building2,
  MapPin,
  ShieldCheck,
  UserRound,
  Users,
  Warehouse,
} from "lucide-react";

import {
  ComingSoonPage,
} from "./ComingSoonPage";

import type {
  FeatureDefinition,
} from "./feature.types";

/*
 * ==========================================
 * RESTAURANT FEATURE REGISTRY
 * ==========================================
 *
 * THE single list of Restaurant screens.
 * Add a screen = add one entry here; the
 * sidebar, route (+ permission guard),
 * breadcrumb and home card follow.
 *
 * Only screens backed by a Backend contract
 * are listed. Permission codes come from
 * docs/contracts — never role names.
 *
 * Home ("/") is not listed: it is always
 * available (see restaurant-router.tsx).
 */
export const RESTAURANT_FEATURES: readonly FeatureDefinition[] = [
  /*
   * ORGANIZATION
   * restaurant-profile-and-branches.md
   */
  {
    key: "restaurant-profile",
    section: "organization",
    path: "organization/restaurant",
    labelKey: "navigation.restaurantProfile",
    descriptionKey: "features.restaurantProfile",
    icon: Building2,
    permission: "org.restaurant.view",
    element: (
      <ComingSoonPage titleKey="navigation.restaurantProfile" />
    ),
  },
  {
    key: "branches",
    section: "organization",
    path: "organization/branches",
    labelKey: "navigation.branches",
    descriptionKey: "features.branches",
    icon: MapPin,
    permission: "org.branch.view",
    element: (
      <ComingSoonPage titleKey="navigation.branches" />
    ),
  },

  /*
   * SECURITY
   * rbac-contract.md + RBAC_Contract_Addendum_v1.1_Users.md
   */
  {
    key: "users",
    section: "security",
    path: "security/users",
    labelKey: "navigation.users",
    descriptionKey: "features.users",
    icon: Users,
    permission: "sec.user.view",
    element: (
      <ComingSoonPage titleKey="navigation.users" />
    ),
  },
  {
    key: "user-profile",
    section: "security",
    path: "security/users/:userId",
    labelKey: "navigation.userProfile",
    icon: UserRound,
    permission: "sec.user.view",
    hidden: true,
    parentKey: "users",
    element: (
      <ComingSoonPage titleKey="navigation.userProfile" />
    ),
  },
  {
    key: "roles",
    section: "security",
    path: "security/roles",
    labelKey: "navigation.rolesPermissions",
    descriptionKey: "features.roles",
    icon: ShieldCheck,
    permission: "sec.permission.view",
    element: (
      <ComingSoonPage titleKey="navigation.rolesPermissions" />
    ),
  },

  /*
   * INVENTORY
   * Warehouse-contract.md
   *
   * The contract names no "view warehouses"
   * code yet; inv.warehouse.view is pending
   * Backend confirmation. Unknown code =
   * hidden for everyone (safe default).
   */
  {
    key: "warehouses",
    section: "inventory",
    path: "inventory/warehouses",
    labelKey: "navigation.warehouses",
    descriptionKey: "features.warehouses",
    icon: Warehouse,
    permission: "inv.warehouse.view",
    element: (
      <ComingSoonPage titleKey="navigation.warehouses" />
    ),
  },
];
