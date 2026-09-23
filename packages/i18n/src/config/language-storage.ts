import type {
  OnsetwayApp,
} from "../types/languages.ts";

import {
  isSupportedLanguage,
  type SupportedLanguageCode,
} from "../languages";

const LANGUAGE_STORAGE_KEYS: Record<
  OnsetwayApp,
  string
> = {
  platform:
    "onsetway:platform:language",

  restaurant:
    "onsetway:restaurant:language",

  pos:
    "onsetway:pos:language",

  kds:
    "onsetway:kds:language",

  customer:
    "onsetway:customer:language",
};

export function getStoredAppLanguage(
  app: OnsetwayApp,
): SupportedLanguageCode | null {
  const value = localStorage.getItem(
    LANGUAGE_STORAGE_KEYS[app],
  );

  return isSupportedLanguage(value)
    ? value
    : null;
}

export function saveAppLanguage(
  app: OnsetwayApp,
  language: SupportedLanguageCode,
): void {
  localStorage.setItem(
    LANGUAGE_STORAGE_KEYS[app],
    language,
  );
}