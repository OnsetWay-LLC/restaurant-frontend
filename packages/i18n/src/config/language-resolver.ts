import {
  FALLBACK_LANGUAGE,
  getLanguageMeta,
  isSupportedLanguage,
  type SupportedLanguageCode,
} from "../languages";

import type {
  OnsetwayApp,
} from "../types/languages.ts";

import {
  getStoredAppLanguage,
} from "./language-storage";

export interface ResolveLanguageOptions {
  app: OnsetwayApp;

  tenantDefaultLanguage?: unknown;

  backendPreferredLanguage?: unknown;
}

export function resolveInitialLanguage({
  app,
  tenantDefaultLanguage,
  backendPreferredLanguage,
}: ResolveLanguageOptions): SupportedLanguageCode {

  if (
    isSupportedLanguage(
      backendPreferredLanguage,
    )
  ) {
    return backendPreferredLanguage;
  }

  const stored =
    getStoredAppLanguage(app);

  if (stored) {
    return stored;
  }

  if (
    isSupportedLanguage(
      tenantDefaultLanguage,
    )
  ) {
    return tenantDefaultLanguage;
  }

  return FALLBACK_LANGUAGE;
}

export function applyLanguageToDocument(
  language: SupportedLanguageCode,
): void {
  const meta =
    getLanguageMeta(language);

  document.documentElement.lang =
    meta.code;

  document.documentElement.dir =
    meta.direction;
}