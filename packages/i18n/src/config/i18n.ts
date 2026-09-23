/// <reference types="vite/client" />

import i18n from "i18next";

import resourcesToBackend from "i18next-resources-to-backend";

import { initReactI18next } from "react-i18next";

import {
  FALLBACK_LANGUAGE,
  SUPPORTED_LANGUAGE_CODES,
  isSupportedLanguage,
  type SupportedLanguageCode,
} from "../languages";

import { applyLanguageToDocument } from "./language-resolver";

const translationModules = import.meta.glob("../locales/**/*.json");

function loadTranslationResource(language: string, namespace: string) {
  const path = `../locales/${language}/${namespace}.json`;

  const loader = translationModules[path];

  if (!loader) {
    return Promise.reject(new Error(`Translation file not found: ${path}`));
  }

  return loader();
}

let listenerRegistered = false;

function registerLanguageListener() {
  if (listenerRegistered) {
    return;
  }

  i18n.on("languageChanged", (language) => {
    if (isSupportedLanguage(language)) {
      applyLanguageToDocument(language);
    }
  });

  listenerRegistered = true;
}

export interface InitializeI18nOptions {
  initialLanguage: SupportedLanguageCode;

  initialNamespaces?: string[];
}

export async function initializeI18n({
  initialLanguage,
  initialNamespaces = [],
}: InitializeI18nOptions) {
  registerLanguageListener();

  if (i18n.isInitialized) {
    await i18n.changeLanguage(initialLanguage);

    return i18n;
  }

  await i18n
    .use(resourcesToBackend(loadTranslationResource))
    .use(initReactI18next)
    .init({
      lng: initialLanguage,

      fallbackLng: FALLBACK_LANGUAGE,

      supportedLngs: [...SUPPORTED_LANGUAGE_CODES],

      ns: ["common", ...initialNamespaces],

      defaultNS: "common",

      interpolation: {
        escapeValue: false,
      },

      react: {
        useSuspense: true,
      },
    });

  applyLanguageToDocument(initialLanguage);

  return i18n;
}

export { i18n };
