import {
  i18n,
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  useSyncExternalStore,
} from "react";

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
  /*
   * Re-render when the language changes (the
   * kiosk and the menus switch it in place).
   */
  const language = useSyncExternalStore(onLanguageChange, currentLanguage);
  const { t, ready } = useMenuText(language);
  const dir = SUPPORTED_LANGUAGES.find((entry) => entry.code === language)?.direction === "rtl" ? "rtl" : "ltr";

  return { t, language, dir, ready };
}

const currentLanguage = () => i18n.resolvedLanguage ?? "ar";

function onLanguageChange(notify: () => void): () => void {
  i18n.on("languageChanged", notify);

  return () => i18n.off("languageChanged", notify);
}
