export type ThemeMode = "light" | "dark";

export const THEME_STORAGE_KEY = "onsetway-theme";

export function getSystemTheme(): ThemeMode {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function getStoredTheme(): ThemeMode | null {
  const value = localStorage.getItem(THEME_STORAGE_KEY);

  if (value === "light" || value === "dark") {
    return value;
  }

  return null;
}

export function getInitialTheme(): ThemeMode {
  return getStoredTheme() ?? getSystemTheme();
}

export function applyTheme(theme: ThemeMode) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

export function toggleTheme(currentTheme: ThemeMode): ThemeMode {
  const nextTheme = currentTheme === "light" ? "dark" : "light";
  applyTheme(nextTheme);
  return nextTheme;
}