import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useGlobals,
} from "storybook/preview-api";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  LanguageSwitcher,
} from "./LanguageSwitcher";

const languages = [
  {
    value: "en",
    label: "English",
  },

  {
    value: "ar",
    label: "العربية",
  },

  {
    value: "zh",
    label: "中文",
  },

  {
    value: "de",
    label: "Deutsch",
  },

  {
    value: "es",
    label: "Español",
  },

  {
    value: "pt",
    label: "Português",
  },

  {
    value: "it",
    label: "Italiano",
  },

  {
    value: "fr",
    label: "Français",
  },

  {
    value: "tr",
    label: "Türkçe",
  },
];

const meta = {
  title:
    "Composite Components/LanguageSwitcher",

  component:
    LanguageSwitcher,

  parameters: {
    layout:
      "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    languages,

    ariaLabel:
      "Language",
  },
} satisfies Meta<
  typeof LanguageSwitcher
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

/*
 * هاي React Component عادية.
 *
 * مسموح تستخدم React/i18next hooks.
 *
 * لكن ما تستخدم Storybook useGlobals.
 */
interface LanguageExampleProps {
  locale: string;

  onLocaleChange:
    (language: string) => void;
}

function LanguageExample({
  locale,
  onLocaleChange,
}: LanguageExampleProps) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "common",
    );

  return (
    <LanguageSwitcher
      languages={
        languages
      }
      value={
        locale
      }
      dir={
        i18n.dir()
      }
      ariaLabel={
        t(
          "composite.language",
        )
      }
      placeholder={
        t(
          "composite.chooseLanguage",
        )
      }
      onValueChange={
        onLocaleChange
      }
    />
  );
}

/*
 * هون Storybook hook صحيحة.
 *
 * useGlobals موجودة مباشرة داخل Story render.
 */
export const Interactive: Story = {
  render:
    function Render() {
      const [
        globals,
        updateGlobals,
      ] =
        useGlobals();

      const locale =
        typeof globals.locale ===
        "string"
          ? globals.locale
          : "en";

      return (
        <LanguageExample
          locale={
            locale
          }
          onLocaleChange={(
            language,
          ) => {
            updateGlobals({
              locale:
                language,
            });
          }}
        />
      );
    },
};