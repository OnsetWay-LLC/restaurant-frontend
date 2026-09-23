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

  external?: boolean;

  children?:
    NavigationChildItem[];
}