import type {
  LucideIcon,
} from "lucide-react";

import type {
  NavigationItem,
} from "./navigation.types";

/*
 * ==========================================
 * SIDEBAR SEARCH (2026-11-17)
 * ==========================================
 *
 * «الاصناف» finds «الأصناف», «ورديه» finds
 * «الورديات»: letters people type
 * differently are made the same (hamza
 * forms, taa marbuta / haa, alef maqsura /
 * yaa, diacritics, tatweel), case is
 * ignored, and every word typed must appear.
 */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .replace(/[آأإٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export interface NavigationMatch {
  key: string;
  label: string;

  /*
   * The section it sits in («المخزون»), shown
   * under the name.
   */
  section: string | null;
  path: string;
  icon: LucideIcon;
  external: boolean;
}

/*
 * Every page the user can open (an item and,
 * for a group, each child) whose name — or
 * section name — holds every word typed.
 * Matches on the name come first.
 */
export function searchNavigation(
  items: readonly NavigationItem[],
  query: string,
  labelOf: (labelKey: string) => string,
  sectionOf: (sectionKey: string) => string,

  /*
   * The same name in the other languages
   * («Items», «Artikel»…): typing any of them
   * finds the page; it still shows in the
   * reader's language.
   */
  aliasesOf: (key: string) => readonly string[] = () => [],
): NavigationMatch[] {
  const words = normalizeForSearch(query).split(" ").filter(Boolean);

  if (!words.length) return [];

  const pages: (NavigationMatch & { nameHit: boolean })[] = [];

  for (const item of items) {
    const section = item.sectionKey ? sectionOf(item.sectionKey) : null;
    const sectionAliases = item.sectionKey ? aliasesOf(`navigation.sections.${item.sectionKey}`) : [];
    const entries = item.children?.length
      ? item.children.map((child) => ({ key: child.key, label: labelOf(child.labelKey), aliases: aliasesOf(child.labelKey), path: child.path }))
      : item.path
        ? [{ key: item.key, label: labelOf(item.labelKey), aliases: aliasesOf(item.labelKey), path: item.path }]
        : [];

    for (const entry of entries) {
      const name = normalizeForSearch([entry.label, ...entry.aliases].join(" | "));
      const all = `${name} ${normalizeForSearch([section ?? "", ...sectionAliases].join(" | "))}`;

      if (!words.every((word) => all.includes(word))) continue;

      pages.push({
        key: entry.key,
        label: entry.label,
        section,
        path: entry.path,
        icon: item.icon,
        external: Boolean(item.external),
        nameHit: words.every((word) => name.includes(word)),
      });
    }
  }

  return pages
    .sort((a, b) => Number(b.nameHit) - Number(a.nameHit))
    .map((match) => ({ key: match.key, label: match.label, section: match.section, path: match.path, icon: match.icon, external: match.external }));
}
