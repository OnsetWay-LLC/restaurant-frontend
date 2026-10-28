import type {
  LocalizedText,
} from "../branding/branding.types";

/*
 * ==========================================
 * WHICH LANGUAGE TO SHOW (Menu v2.0 §1.3)
 * ==========================================
 *
 * names[reader's language] ?? names[menu's
 * first language] ?? the single `name`.
 */
export function pickText(
  texts: LocalizedText | null | undefined,
  language: string,
  menuLanguages: readonly string[],
  fallback = "",
): string {
  const own = texts?.[language]?.trim();

  if (own) {
    return own;
  }

  for (const menuLanguage of menuLanguages) {
    const text = texts?.[menuLanguage]?.trim();

    if (text) {
      return text;
    }
  }

  return fallback;
}

/*
 * The language the menu opens in: the
 * reader's own if the menu has it, else the
 * menu's first one.
 */
export function menuLanguageFor(readerLanguage: string, menuLanguages: readonly string[]): string {
  return menuLanguages.includes(readerLanguage) ? readerLanguage : (menuLanguages[0] ?? readerLanguage);
}
