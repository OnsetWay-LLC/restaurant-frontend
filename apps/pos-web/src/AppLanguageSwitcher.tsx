import {
  useState,
} from "react";

import {
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  useTranslation,
  type OnsetwayApp,
} from "@onsetway/i18n";

import {
  LanguageSwitcher,
  type LanguageOption,
} from "@onsetway/ui";

/*
 * One list for every app: the 9 supported
 * languages by their own names.
 */
const LANGUAGES: LanguageOption[] = SUPPORTED_LANGUAGES.map((language) => ({
  value: language.code,
  label: language.nativeName,
}));

/*
 * ==========================================
 * LANGUAGE MENU FOR AN APP'S TOP BAR
 * ==========================================
 *
 * Changes the language right away (texts and
 * direction) and remembers it for this app on
 * this device. Used by the POS and the kitchen
 * display, where staff switch language while
 * signed in.
 */
export function AppLanguageSwitcher({
  app,
  size = "sm",
}: {
  app: OnsetwayApp;
  size?: "sm" | "md";
}) {
  const { t } = useTranslation("common");
  const resolved = i18n.resolvedLanguage;
  const [language, setLanguage] = useState(isSupportedLanguage(resolved) ? resolved : "en");

  return (
    <LanguageSwitcher
      languages={LANGUAGES}
      value={language}
      dir={i18n.dir()}
      ariaLabel={t("composite.language")}
      size={size}
      onValueChange={(next) => {
        if (!isSupportedLanguage(next)) return;

        setLanguage(next);
        void changeAppLanguage(app, next);
      }}
    />
  );
}
