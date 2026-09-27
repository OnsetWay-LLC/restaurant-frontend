import type {
  NavigationItem,
} from "./navigation.types";

/*
 * ==========================================
 * GROUP NAVIGATION BY SECTION
 * ==========================================
 *
 * [Home] [Organization: …] [Security: …]
 *
 * Items without a section form their own
 * (unheaded) group. Order is kept.
 */
export interface NavigationGroup {
  sectionKey: string | null;
  items: NavigationItem[];
}

export function groupNavigation(
  navigation: readonly NavigationItem[],
): NavigationGroup[] {
  const groups: NavigationGroup[] = [];

  for (const item of navigation) {
    const sectionKey = item.sectionKey ?? null;
    const last = groups[groups.length - 1];

    if (last && last.sectionKey === sectionKey) {
      last.items.push(item);
    } else {
      groups.push({ sectionKey, items: [item] });
    }
  }

  return groups;
}

/*
 * Does this group contain the current page?
 * (such a section is always shown open)
 */
export function groupContainsPath(
  group: NavigationGroup,
  pathname: string,
): boolean {
  return group.items.some(
    (item) =>
      item.path !== undefined &&
      item.path !== "/" &&
      (pathname === item.path || pathname.startsWith(item.path + "/")),
  );
}
