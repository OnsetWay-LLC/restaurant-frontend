import type {
  MouseEvent,
  ReactNode,
} from "react";

/*
 * One destination in a BrandSidebar /
 * BottomTabBar. Plain links (router-free):
 * pass onNavigate to handle the click in an
 * SPA router; without it the browser follows
 * href.
 */
export interface BrandNavItem {
  key: string;
  label: string;
  icon: ReactNode;
  href: string;
  active?: boolean;
  /*
   * Small count or "new" next to the label.
   */
  badge?: ReactNode;
}

export type BrandNavigate = (
  item: BrandNavItem,
  event: MouseEvent<HTMLAnchorElement>,
) => void;

/*
 * Ctrl / ⌘ / middle click open a new tab as
 * usual; only a plain click goes through the
 * app's router.
 */
export function followInApp(event: MouseEvent<HTMLAnchorElement>): boolean {
  return !(event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}
