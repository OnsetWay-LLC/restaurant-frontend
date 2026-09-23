import {
  Suspense,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type {
  Decorator,
} from "@storybook/react-vite";

import {
  FALLBACK_LANGUAGE,
  I18nextProvider,
  applyLanguageToDocument,
  i18n,
  initializeI18n,
  isSupportedLanguage,
  type SupportedLanguageCode,
} from "@onsetway/i18n";

interface I18nEnvironmentProps {
  language: SupportedLanguageCode;
  children: ReactNode;
}

function I18nEnvironment({
  language,
  children,
}: I18nEnvironmentProps) {
  const [isReady, setIsReady] =
    useState(i18n.isInitialized);

  useEffect(() => {
    let cancelled = false;

    async function syncLanguage() {
      setIsReady(false);

      if (!i18n.isInitialized) {
        await initializeI18n({
          initialLanguage: language,
          initialNamespaces: [
            "common",
          ],
        });
      } else {
        await i18n.changeLanguage(
          language,
        );
      }

      applyLanguageToDocument(
        language,
      );

      if (!cancelled) {
        setIsReady(true);
      }
    }

    void syncLanguage();

    return () => {
      cancelled = true;
    };
  }, [language]);

  if (!isReady) {
    return (
      <div className="p-6 type-body text-fg">
        Loading translations...
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="p-6 type-body text-fg">
          Loading translations...
        </div>
      }
    >
      <I18nextProvider i18n={i18n}>
        {children}
      </I18nextProvider>
    </Suspense>
  );
}

export const withI18n: Decorator = (
  Story,
  context,
) => {
  const rawLocale =
    context.globals.locale;

  const language =
    isSupportedLanguage(rawLocale)
      ? rawLocale
      : FALLBACK_LANGUAGE;

  return (
    <I18nEnvironment
      language={language}
    >
      <Story />
    </I18nEnvironment>
  );
};