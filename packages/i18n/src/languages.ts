import type {
  SupportedLanguage,
} from "./types/languages.ts";

export const SOURCE_LANGUAGE = "en";
export const FALLBACK_LANGUAGE = "en";

export const SUPPORTED_LANGUAGES = [
  {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    direction: "rtl",
  },
  {
    code: "en",
    name: "English",
    nativeName: "English",
    direction: "ltr",
  },
  {
    code: "zh",
    name: "Chinese",
    nativeName: "中文",
    direction: "ltr",
  },
  {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    direction: "ltr",
  },
  {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    direction: "ltr",
  },
  {
    code: "pt",
    name: "Portuguese",
    nativeName: "Português",
    direction: "ltr",
  },
  {
    code: "it",
    name: "Italian",
    nativeName: "Italiano",
    direction: "ltr",
  },
  {
    code: "fr",
    name: "French",
    nativeName: "Français",
    direction: "ltr",
  },
  {
    code: "tr",
    name: "Turkish",
    nativeName: "Türkçe",
    direction: "ltr",
  },
] as const satisfies readonly SupportedLanguage[];

export type SupportedLanguageCode =
  (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const SUPPORTED_LANGUAGE_CODES =
  SUPPORTED_LANGUAGES.map(
    (language) => language.code,
  );

export function isSupportedLanguage(
  value: unknown,
): value is SupportedLanguageCode {
  return (
    typeof value === "string" &&
    SUPPORTED_LANGUAGES.some(
      (language) =>
        language.code === value,
    )
  );
}

export function getLanguageMeta(
  code: SupportedLanguageCode,
) {
  return SUPPORTED_LANGUAGES.find(
    (language) =>
      language.code === code,
  )!;
}