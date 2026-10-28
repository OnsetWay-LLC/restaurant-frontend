/*
 * ==========================================
 * MENU FONTS
 * ==========================================
 *
 * A menu is written in one or two languages
 * (Menu v2.0 §1.1), often Arabic + a Latin
 * one. Each choice is a PAIR: a Latin face and
 * an Arabic face that look alike, so a
 * bilingual line doesn't change style in the
 * middle. The browser takes each letter from
 * the first face that has it.
 *
 * Bundled with the app (@fontsource), loaded
 * only when picked: nothing is fetched from a
 * third-party font server.
 */

export type FontMood = "serif" | "sans" | "display" | "script";

export interface MenuFont {
  id: string;
  mood: FontMood;
  latinFamily: string;
  arabicFamily: string;

  /*
   * Generic family at the end of the stack.
   */
  fallback: "serif" | "sans-serif";

  /*
   * Display faces have one weight only.
   */
  weights: readonly number[];
}

export const MENU_FONTS = [
  { id: "playfair", mood: "serif", latinFamily: "Playfair Display", arabicFamily: "Amiri", fallback: "serif", weights: [400, 700] },
  { id: "dm-serif", mood: "display", latinFamily: "DM Serif Display", arabicFamily: "El Messiri", fallback: "serif", weights: [400] },
  { id: "lora", mood: "serif", latinFamily: "Lora", arabicFamily: "Noto Naskh Arabic", fallback: "serif", weights: [400, 700] },
  { id: "poppins", mood: "sans", latinFamily: "Poppins", arabicFamily: "Cairo", fallback: "sans-serif", weights: [400, 700] },
  { id: "montserrat", mood: "sans", latinFamily: "Montserrat", arabicFamily: "Tajawal", fallback: "sans-serif", weights: [400, 700] },
  { id: "bebas", mood: "display", latinFamily: "Bebas Neue", arabicFamily: "Lalezar", fallback: "sans-serif", weights: [400] },
  { id: "nunito", mood: "sans", latinFamily: "Nunito", arabicFamily: "Readex Pro", fallback: "sans-serif", weights: [400, 700] },
  { id: "plex", mood: "sans", latinFamily: "Inter", arabicFamily: "IBM Plex Sans Arabic", fallback: "sans-serif", weights: [400, 700] },
  { id: "script", mood: "script", latinFamily: "Dancing Script", arabicFamily: "Aref Ruqaa", fallback: "serif", weights: [400, 700] },
] as const satisfies readonly MenuFont[];

export type MenuFontId = (typeof MENU_FONTS)[number]["id"];

export const MENU_FONT_IDS = MENU_FONTS.map((font) => font.id) as MenuFontId[];

export function isMenuFontId(value: unknown): value is MenuFontId {
  return typeof value === "string" && (MENU_FONT_IDS as string[]).includes(value);
}

export function menuFont(id: string): MenuFont {
  return MENU_FONTS.find((font) => font.id === id) ?? MENU_FONTS[0];
}

/*
 * CSS font-family: Latin face first (Latin
 * faces carry no Arabic letters, so Arabic
 * falls through to its own face).
 */
export function fontStack(id: string): string {
  const font = menuFont(id);

  return `"${font.latinFamily}", "${font.arabicFamily}", ${font.fallback}`;
}

/*
 * Hand-written accent (taglines, "Our
 * signature", little labels): part of the
 * designs, not picked by the owner.
 */
export const ACCENT_FONT = "script";
