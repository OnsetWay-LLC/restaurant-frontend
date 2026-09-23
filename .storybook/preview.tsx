import type {
  Preview,
} from "@storybook/react-vite";

import {
  withThemeByDataAttribute,
} from "@storybook/addon-themes";

import {
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  withI18n,
} from "./with-i18n";

import "./preview.css";

const preview: Preview = {
  decorators: [
    /*
     * Light / Dark
     */
    withThemeByDataAttribute({
      themes: {
        light: "light",
        dark: "dark",
      },

      defaultTheme: "light",

      attributeName:
        "data-theme",
    }),

    /*
     * Languages + RTL/LTR
     */
    withI18n,

    /*
     * Common preview surface
     */
    (Story) => (
      <div className="min-h-screen bg-app-bg p-8 text-fg">
        <Story />
      </div>
    ),
  ],

  globalTypes: {
    locale: {
      description:
        "Language used to render components",

      toolbar: {
        icon: "globe",

        items:
          SUPPORTED_LANGUAGES.map(
            (language) => ({
              value:
                language.code,

              title:
                language.nativeName,
            }),
          ),

        dynamicTitle: true,
      },
    },
  },

  initialGlobals: {
    locale: "en",
  },

  parameters: {
    controls: {
      expanded: true,
    },
  },
};

export default preview;