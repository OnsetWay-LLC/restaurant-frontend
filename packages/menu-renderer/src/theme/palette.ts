import {
  rolesInUse,
} from "../branding/branding-mapper";

import type {
  ColorCount,
  PaletteRole,
} from "../branding/branding.types";

import {
  contrastRatio,
  hexToOklch,
  isDark,
  mix,
  normalizeHex,
  oklchToHex,
} from "./color";

import {
  CONTRAST_LARGE,
  CONTRAST_TEXT,
  CONTRAST_VISIBLE,
  ensureContrast,
  readableOptions,
  readableOn,
} from "./contrast";

/*
 * ==========================================
 * FROM 2–5 PICKED COLORS TO A FULL THEME
 * ==========================================
 *
 * The owner picks only what they care about;
 * every other shade the menu needs is made
 * from those picks.
 *
 *   2  primary, background
 *   3  + accent
 *   4  + text
 *   5  + surface (cards)
 */
export interface MenuTheme {
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  background: string;
  surface: string;
  text: string;

  /*
   * Secondary text (descriptions, notes).
   */
  muted: string;
  border: string;

  /*
   * Primary on a light wash: chips, badges.
   */
  primarySoft: string;

  /*
   * Primary / accent as TEXT on the page
   * (prices, titles): nudged until readable.
   */
  primaryText: string;
  accentText: string;
  isDark: boolean;
}

/*
 * Accent when the owner didn't pick one: the
 * primary's hue turned a third of the wheel,
 * warmer and a bit lighter. Reads as "goes
 * with" rather than "same".
 */
function deriveAccent(primary: string): string {
  const color = hexToOklch(primary);

  return oklchToHex({
    l: Math.min(0.82, Math.max(0.55, color.l + 0.08)),
    c: Math.max(0.08, color.c * 0.9),
    h: (color.h + 40) % 360,
  });
}

/*
 * Text when not picked: almost black / almost
 * white, tinted with the primary's hue so it
 * belongs to the palette.
 */
function deriveText(background: string, primary: string): string {
  const hue = hexToOklch(primary).h;

  return isDark(background)
    ? oklchToHex({ l: 0.95, c: 0.015, h: hue })
    : oklchToHex({ l: 0.24, c: 0.02, h: hue });
}

function deriveSurface(background: string, text: string): string {
  return isDark(background) ? mix(background, text, 0.07) : mix(background, "#FFFFFF", 0.6);
}

export function resolveTheme(colors: Record<PaletteRole, string>, count: ColorCount): MenuTheme {
  const used = new Set(rolesInUse(count));
  const pick = (role: PaletteRole) => (used.has(role) ? normalizeHex(colors[role]) : null);

  const primary = pick("primary") ?? "#2F4A2B";
  const background = pick("background") ?? "#FFFFFF";
  const accent = pick("accent") ?? deriveAccent(primary);
  const text = pick("text") ?? deriveText(background, primary);
  const surface = pick("surface") ?? deriveSurface(background, text);
  const dark = isDark(background);

  return {
    primary,
    onPrimary: readableOn(primary),
    accent,
    onAccent: readableOn(accent),
    background,
    surface,
    text,
    muted: ensureContrast(mix(text, background, 0.32), background, CONTRAST_TEXT),
    border: mix(text, background, dark ? 0.82 : 0.86),
    primarySoft: mix(background, primary, dark ? 0.22 : 0.12),
    primaryText: ensureContrast(primary, background, CONTRAST_LARGE),
    accentText: ensureContrast(accent, background, CONTRAST_LARGE),
    isDark: dark,
  };
}

/* ------------------------------------------
 * CHECKS SHOWN TO THE OWNER
 * ------------------------------------------ */

export type PaletteIssueKind =
  | "text_on_background"
  | "text_on_surface"
  | "primary_on_background"
  | "accent_on_background"
  | "button_text";

export interface PaletteIssue {
  kind: PaletteIssueKind;
  ratio: number;
  min: number;

  /*
   * The picked color to change, and to what
   * ("Fix" button). null when nothing the
   * owner picked is to blame.
   */
  role: PaletteRole | null;
  suggestion: string | null;

  /*
   * Readable colors the owner can pick from
   * (the first is `suggestion`).
   */
  options: string[];
}

const round = (value: number) => Math.round(value * 100) / 100;

/*
 * Only colors the OWNER picked are reported:
 * derived ones are already made readable.
 */
export function checkPalette(colors: Record<PaletteRole, string>, count: ColorCount): PaletteIssue[] {
  const used = new Set(rolesInUse(count));
  const theme = resolveTheme(colors, count);
  const issues: PaletteIssue[] = [];

  /*
   * `aim` > `min` for the "melts into the page"
   * checks: a fix that only just clears 1.5
   * still looks washed out, so it aims for 3.
   */
  const check = (kind: PaletteIssueKind, fg: string, bg: string, min: number, role: PaletteRole | null, aim = min) => {
    const ratio = contrastRatio(fg, bg);

    if (ratio < min) {
      issues.push({
        kind,
        ratio: round(ratio),
        min,
        role,
        suggestion: role ? ensureContrast(fg, bg, aim) : null,
        options: role ? readableOptions(fg, bg, aim) : [],
      });
    }
  };

  if (used.has("text")) {
    check("text_on_background", theme.text, theme.background, CONTRAST_TEXT, "text");

    if (used.has("surface")) {
      check("text_on_surface", theme.text, theme.surface, CONTRAST_TEXT, "surface");
    }
  } else if (used.has("surface")) {
    check("text_on_surface", theme.text, theme.surface, CONTRAST_TEXT, "surface");
  }

  /*
   * Primary / accent as TEXT are nudged on
   * their own (primaryText, accentText); what
   * the owner must hear about is a color that
   * melts into the page (buttons, ribbons,
   * dividers disappear).
   */
  check("primary_on_background", theme.primary, theme.background, CONTRAST_VISIBLE, "primary", CONTRAST_LARGE);

  if (used.has("accent")) {
    check("accent_on_background", theme.accent, theme.background, CONTRAST_VISIBLE, "accent", CONTRAST_LARGE);
  }

  /*
   * Neither white nor black reads on the
   * primary (mid-grey-ish): buttons suffer.
   */
  if (contrastRatio(theme.onPrimary, theme.primary) < CONTRAST_LARGE) {
    issues.push({
      kind: "button_text",
      ratio: round(contrastRatio(theme.onPrimary, theme.primary)),
      min: CONTRAST_LARGE,
      role: "primary",
      suggestion: ensureContrast(theme.primary, theme.onPrimary, CONTRAST_LARGE),
      options: readableOptions(theme.primary, theme.onPrimary, CONTRAST_LARGE),
    });
  }

  /*
   * A surface fix changes the card, not the
   * text: make it the background's side.
   */
  return issues.map((issue) =>
    issue.kind === "text_on_surface" && issue.role === "surface"
      ? { ...issue, suggestion: ensureContrast(theme.surface, theme.text, CONTRAST_TEXT), options: readableOptions(theme.surface, theme.text, CONTRAST_TEXT) }
      : issue,
  );
}
