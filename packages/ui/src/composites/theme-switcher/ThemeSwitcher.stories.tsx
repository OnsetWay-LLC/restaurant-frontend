import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ThemeSwitcher,
  type ThemeSwitcherValue,
} from "./ThemeSwitcher";

const meta = {
  title:
    "Composite Components/ThemeSwitcher",

  component:
    ThemeSwitcher,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<
  typeof ThemeSwitcher
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

function ThemeExample() {
  const { t } =
    useTranslation("common");

  const [
    theme,
    setTheme,
  ] =
    useState<
      ThemeSwitcherValue
    >("light");

  return (
    <ThemeSwitcher
      theme={theme}
      onThemeChange={
        setTheme
      }
      switchToLightLabel={
        t(
          "theme.switchToLight",
        )
      }
      switchToDarkLabel={
        t(
          "theme.switchToDark",
        )
      }
    />
  );
}

export const Interactive: Story = {
  render: () => (
    <ThemeExample />
  ),
};