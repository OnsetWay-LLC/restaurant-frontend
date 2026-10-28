import type { StorybookConfig } from "@storybook/react-vite";

import tailwindcss from "@tailwindcss/vite";

const config: StorybookConfig = {
 stories: [
  "../packages/ui/src/**/*.stories.@(ts|tsx)",
  "../packages/error-pages/src/**/*.stories.@(ts|tsx)",
  "../packages/brand/src/**/*.stories.@(ts|tsx)",
  "../packages/menu-renderer/src/**/*.stories.@(ts|tsx)",
  "../apps/*/src/**/*.stories.@(ts|tsx)",
],
  addons: [
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
    "@storybook/addon-themes",
  ],

  framework: {
    name: "@storybook/react-vite",
    options: {},
  },

  async viteFinal(config) {
    config.plugins = [...(config.plugins ?? []), tailwindcss()];

    return config;
  },
};

export default config;
