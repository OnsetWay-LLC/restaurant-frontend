import type {
  ReactNode,
} from "react";

import type {
  LucideIcon,
} from "lucide-react";

/*
 * ==========================================
 * NAVIGATION SECTIONS
 * ==========================================
 *
 * Order here = order in the sidebar.
 */
export const NAVIGATION_SECTIONS = [
  "organization",
  "security",
  "inventory",
  "purchasing",
  "menu",
  "kitchen",
  "production",
  "quality",
  "dining",
  "pos",
  "crm",
  "sales",
  "loyalty",
  "promotions",
  "marketing",
  "hr",
  "attendance",
  "accounting",
  "banking",
  "payments",
  "tax",
  "delivery",
  "reports",
  "settings",
] as const;

export type NavigationSectionKey =
  (typeof NAVIGATION_SECTIONS)[number];

/*
 * ==========================================
 * FEATURE DEFINITION
 * ==========================================
 *
 * One screen of the Restaurant app, declared
 * ONCE. Sidebar, routes, breadcrumbs and the
 * home shortcuts are all built from this.
 */
export interface FeatureDefinition {
  key: string;

  /*
   * Relative to /apps/restaurant/.
   * "" = home. May contain params (":id").
   */
  path: string;

  labelKey: string;

  /*
   * One-line description for the home
   * shortcut card.
   */
  descriptionKey?: string;

  icon: LucideIcon;

  section?: NavigationSectionKey;

  /*
   * Real permission code (Backend contract).
   * Omitted = any user of the Restaurant app.
   */
  permission?: string;

  element: ReactNode;

  /*
   * Detail pages (e.g. users/:id) are routes
   * but not sidebar items / home cards.
   */
  hidden?: boolean;

  /*
   * Breadcrumb parent (feature key), e.g. the
   * user profile sits under "users".
   */
  parentKey?: string;

  /*
   * Head office only (e.g. accounting —
   * Accounting Core §1): the permission must
   * be granted for the whole restaurant. A
   * role given on a branch doesn't open it,
   * whichever branch is picked (the server
   * answers 403).
   */
  tenantOnly?: boolean;
}
