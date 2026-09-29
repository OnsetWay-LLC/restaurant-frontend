import {
  Boxes,
  Building2,
  History,
  KeyRound,
  MapPin,
  ShieldCheck,
  UserRound,
  Users,
  Warehouse,
} from "lucide-react";

import {
  INV,
} from "./inventory/inventory-permissions";

import {
  StockBalancesPage,
} from "./inventory/stock/StockBalancesPage";

import {
  StockLedgerPage,
} from "./inventory/stock/StockLedgerPage";

import {
  WarehouseDetailPage,
} from "./inventory/warehouses/WarehouseDetailPage";

import {
  WarehousesListPage,
} from "./inventory/warehouses/WarehousesListPage";

import {
  BranchesListPage,
} from "./organization/branches/BranchesListPage";

import {
  RestaurantProfilePage,
} from "./organization/restaurant/RestaurantProfilePage";

import {
  RoleDetailPage,
} from "./security/roles/RoleDetailPage";

import {
  RolesListPage,
} from "./security/roles/RolesListPage";

import {
  UserProfilePage,
} from "./security/users/UserProfilePage";

import {
  UsersListPage,
} from "./security/users/UsersListPage";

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
    element: <RestaurantProfilePage />,
  },
  {
    key: "branches",
    section: "organization",
    path: "organization/branches",
    labelKey: "navigation.branches",
    descriptionKey: "features.branches",
    icon: MapPin,
    permission: "org.branch.view",
    element: <BranchesListPage />,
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
    element: <UsersListPage />,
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
    element: <UserProfilePage />,
  },
  {
    key: "roles",
    section: "security",
    path: "security/roles",
    labelKey: "navigation.rolesPermissions",
    descriptionKey: "features.roles",
    icon: ShieldCheck,
    permission: "sec.permission.view",
    element: <RolesListPage />,
  },
  {
    key: "role-detail",
    section: "security",
    path: "security/roles/:roleId",
    labelKey: "navigation.roleDetail",
    icon: KeyRound,
    permission: "sec.permission.view",
    hidden: true,
    parentKey: "roles",
    element: <RoleDetailPage />,
  },

  /*
   * INVENTORY
   * Warehouse-contract.md +
   * Stock Movements & Balances Contract.md
   * (codes: features/inventory/inventory-permissions.ts)
   */
  {
    key: "warehouses",
    section: "inventory",
    path: "inventory/warehouses",
    labelKey: "navigation.warehouses",
    descriptionKey: "features.warehouses",
    icon: Warehouse,
    permission: INV.warehouseView,
    element: <WarehousesListPage />,
  },
  {
    key: "warehouse-detail",
    section: "inventory",
    path: "inventory/warehouses/:warehouseId",
    labelKey: "navigation.warehouseDetail",
    icon: Warehouse,
    permission: INV.warehouseView,
    hidden: true,
    parentKey: "warehouses",
    element: <WarehouseDetailPage />,
  },
  {
    key: "stock-balances",
    section: "inventory",
    path: "inventory/balances",
    labelKey: "navigation.stockBalances",
    descriptionKey: "features.stockBalances",
    icon: Boxes,
    permission: INV.balanceView,
    element: <StockBalancesPage />,
  },
  {
    key: "stock-ledger",
    section: "inventory",
    path: "inventory/ledger",
    labelKey: "navigation.stockLedger",
    descriptionKey: "features.stockLedger",
    icon: History,
    permission: INV.movementView,
    element: <StockLedgerPage />,
  },
];
