import {
  i18n,
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  useMenuText,
  type MenuT,
} from "@onsetway/menu-renderer";

/*
 * Pictures are served by the API host, without
 * the /api/v1 part.
 */
export const MEDIA_BASE = String(import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/api\/v\d+\/?$/, "");

/*
 * The guest's language: the browser's, when
 * it's one we speak.
 */
export function useGuestText(): { t: MenuT; language: string; dir: "rtl" | "ltr"; ready: boolean } {
  const language = i18n.resolvedLanguage ?? "ar";
  const { t, ready } = useMenuText(language);
  const dir = SUPPORTED_LANGUAGES.find((entry) => entry.code === language)?.direction === "rtl" ? "rtl" : "ltr";

  return { t, language, dir, ready };
}
