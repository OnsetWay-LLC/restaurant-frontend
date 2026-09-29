export {
  i18n,
  initializeI18n,
} from "./config/i18n";

export {
  changeAppLanguage,
} from "./config/change-language";

export {
  resolveInitialLanguage,
  applyLanguageToDocument,
} from "./config/language-resolver";

export {
  getStoredAppLanguage,
  saveAppLanguage,
} from "./config/language-storage";

export {
  SOURCE_LANGUAGE,
  FALLBACK_LANGUAGE,
  SUPPORTED_LANGUAGES,
  SUPPORTED_LANGUAGE_CODES,
  isSupportedLanguage,
  getLanguageMeta,
} from "./languages";

export type {
  SupportedLanguageCode,
} from "./languages";

export type {
  LanguageDirection,
  OnsetwayApp,
  SupportedLanguage,
} from "./types/languages.ts";

export {
  useTranslation,
  Trans,
  I18nextProvider,
} from "react-i18next";
export {
  formatDate,
  formatDateTime,
  formatRelativeTime,
} from "./format/date-format";

export {
  COUNTRY_CODES,
  countryName,
  countryOptions,
  currencyName,
  currencyOptions,
  timeZoneLabel,
  timeZoneOffset,
  timeZoneOptions,
  withCurrentValue,
} from "./format/locale-names";

export type {
  CodeOption,
} from "./format/locale-names";
