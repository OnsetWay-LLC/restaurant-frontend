import {
  i18n,
} from "./i18n";

import {
  isSupportedLanguage,
  type SupportedLanguageCode,
} from "../languages";

import type {
  OnsetwayApp,
} from "../types/languages.ts";

import {
  saveAppLanguage,
} from "./language-storage";

export async function changeAppLanguage(
  app: OnsetwayApp,
  language: SupportedLanguageCode,
): Promise<void> {

  if (!isSupportedLanguage(language)) {
    return;
  }

  await i18n.changeLanguage(
    language,
  );

  saveAppLanguage(
    app,
    language,
  );
}