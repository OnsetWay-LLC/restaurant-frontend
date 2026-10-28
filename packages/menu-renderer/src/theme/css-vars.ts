import type {
  MenuBranding,
  MenuMedium,
} from "../branding/branding.types";

import {
  resolveLook,
} from "../branding/design-recipes";

import {
  fontStack,
} from "../fonts/font-catalog";

import {
  resolveTheme,
} from "./palette";

import type {
  MenuTheme,
} from "./palette";

/*
 * ==========================================
 * THEME → CSS VARIABLES
 * ==========================================
 *
 * The menus are styled only through these
 * variables (--mr-*), set on their root
 * element. They never read the admin app's
 * tokens, so the owner's dark mode can't
 * change how the guests' menu looks.
 */
export type MenuCssVars = Record<`--mr-${string}`, string>;

export function themeToCssVars(theme: MenuTheme): MenuCssVars {
  return {
    "--mr-primary": theme.primary,
    "--mr-on-primary": theme.onPrimary,
    "--mr-accent": theme.accent,
    "--mr-on-accent": theme.onAccent,
    "--mr-bg": theme.background,
    "--mr-surface": theme.surface,
    "--mr-text": theme.text,
    "--mr-muted": theme.muted,
    "--mr-border": theme.border,
    "--mr-primary-soft": theme.primarySoft,
    "--mr-primary-text": theme.primaryText,
    "--mr-accent-text": theme.accentText,
  };
}

/*
 * Corners and spacing the owner chose for the
 * design (cards, pictures, buttons).
 */
const CORNERS = {
  sharp: { card: "4px", picture: "2px", button: "6px" },
  soft: { card: "14px", picture: "10px", button: "12px" },
  round: { card: "26px", picture: "18px", button: "999px" },
} as const;

const DENSITY = {
  cozy: { gap: "0.75rem", pad: "0.75rem", section: "1.75rem" },
  compact: { gap: "0.5rem", pad: "0.5rem", section: "1.1rem" },
} as const;

export function brandingCssVars(branding: MenuBranding, medium: MenuMedium): MenuCssVars {
  const fonts = branding.fonts[medium];
  const look = resolveLook(branding);
  const corners = CORNERS[look.corners];
  const density = DENSITY[look.density];

  return {
    ...themeToCssVars(resolveTheme(branding.colors, branding.colorCount)),
    "--mr-font-brand": fontStack(fonts.brand),
    "--mr-font-section": fontStack(fonts.section),
    "--mr-font-item": fontStack(fonts.item),
    "--mr-font-price": fontStack(fonts.price),
    "--mr-font-body": fontStack(fonts.body),
    "--mr-font-accent": fontStack(fonts.accent),
    // older name, kept for titles that aren't one of the roles
    "--mr-font-heading": fontStack(fonts.section),
    "--mr-r": corners.card,
    "--mr-r-pic": corners.picture,
    "--mr-r-btn": corners.button,
    "--mr-gap": density.gap,
    "--mr-pad": density.pad,
    "--mr-section-gap": density.section,
  };
}
