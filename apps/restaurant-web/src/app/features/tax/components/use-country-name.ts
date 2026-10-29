import {
  useTranslation,
} from "@onsetway/i18n";

/*
 * "JO" → "Jordan" in the reader's language.
 */
export function useCountryName() {
  const {
    i18n,
  } =
    useTranslation();

  return (code: string | null | undefined): string => {
    if (!code) {
      return "—";
    }

    try {
      return new Intl.DisplayNames([i18n.resolvedLanguage ?? "en"], { type: "region" }).of(code.toUpperCase()) ?? code;
    } catch {
      return code;
    }
  };
}
