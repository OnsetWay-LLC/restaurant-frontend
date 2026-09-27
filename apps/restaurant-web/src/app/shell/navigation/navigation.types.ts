import type {
  LucideIcon,
} from "lucide-react";

export type PermissionKey =
  string;

export interface NavigationChildItem {
  key: string;

  labelKey: string;

  path: string;

  permission?: PermissionKey;
}

export interface NavigationItem {
  key: string;

  labelKey: string;

  icon: LucideIcon;

  path?: string;

  permission?: PermissionKey;

  /*
   * Opens another app (full document
   * navigation, absolute path), e.g. POS.
   */
  external?: boolean;

  /*
   * Sidebar section heading this item sits
   * under (e.g. "security"). Rendered as
   * navigation.sections.<key>.
   */
  sectionKey?: string;

  children?:
    NavigationChildItem[];
}
