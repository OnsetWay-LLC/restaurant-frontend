import {
  Moon,
  Sun,
} from "lucide-react";

import {
  IconButton,
} from "../../components/icon-button";

import {
  Tooltip,
} from "../../components/tooltip";

export type ThemeSwitcherValue =
  | "light"
  | "dark";

export interface ThemeSwitcherProps {
  theme:
    ThemeSwitcherValue;

  onThemeChange:
    (
      theme:
        ThemeSwitcherValue,
    ) => void;

  switchToLightLabel:
    string;

  switchToDarkLabel:
    string;
}

export function ThemeSwitcher({
  theme,
  onThemeChange,
  switchToLightLabel,
  switchToDarkLabel,
}: ThemeSwitcherProps) {
  const isDark =
    theme === "dark";

  const nextTheme:
    ThemeSwitcherValue =
      isDark
        ? "light"
        : "dark";

  const label =
    isDark
      ? switchToLightLabel
      : switchToDarkLabel;

  return (
    <Tooltip
      content={label}
    >
      <IconButton
        variant="ghost"
        aria-label={label}
        icon={
          isDark ? (
            <Sun
              aria-hidden="true"
              className="size-5"
            />
          ) : (
            <Moon
              aria-hidden="true"
              className="size-5"
            />
          )
        }
        onClick={() =>
          onThemeChange(
            nextTheme,
          )
        }
      />
    </Tooltip>
  );
}