import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import type {
  TFunction,
} from "i18next";

/*
 * ==========================================
 * THE MENU SPEAKS THE GUEST'S LANGUAGE
 * ==========================================
 *
 * Not the admin app's: the owner may work in
 * English while previewing the Arabic menu.
 * Texts live in customer/menu (9 languages);
 * this loads that language on its own and
 * hands back a translator fixed to it.
 */
export const MENU_NAMESPACE = "customer/menu";

export type MenuT = TFunction<"customer/menu">;

const hasBundle = (language: string) => i18n.isInitialized && i18n.hasResourceBundle(language, MENU_NAMESPACE);

export function useMenuText(language: string): { t: MenuT; ready: boolean } {
  const [loaded, setLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (hasBundle(language)) {
      return;
    }

    let cancelled = false;

    void i18n
      .loadNamespaces(MENU_NAMESPACE)
      .then(() => i18n.loadLanguages(language))
      .then(() => {
        if (!cancelled) {
          setLoaded(language);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [language]);

  const ready = loaded === language || hasBundle(language);

  const t = useMemo(() => i18n.getFixedT(language, MENU_NAMESPACE) as MenuT, [language]);

  return { t, ready };
}

/*
 * "العربية", "English" — each language in its
 * own words, for the language switch.
 */
export function languageName(code: string): string {
  try {
    return new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}
