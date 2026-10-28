import {
  checkPalette,
  hasContact,
} from "@onsetway/menu-renderer";

import type {
  MenuBranding,
  MenuBrandingState,
} from "@onsetway/menu-renderer";

/*
 * ==========================================
 * MENU BRANDING — SCREEN LOGIC
 * ==========================================
 */

/*
 * Menu v2.0 §1.1: one or two languages, the
 * first is the main one.
 */
export const MENU_LANGUAGE_LIMIT = 2;

/*
 * Tap a language: on → off; off → on (while
 * there is room). The order stays as picked.
 */
export function toggleMenuLanguage(current: readonly string[], code: string): string[] {
  if (current.includes(code)) {
    return current.filter((entry) => entry !== code);
  }

  return current.length >= MENU_LANGUAGE_LIMIT ? [...current] : [...current, code];
}

export function makeMainLanguage(current: readonly string[], code: string): string[] {
  return current.includes(code) ? [code, ...current.filter((entry) => entry !== code)] : [...current];
}

export function sameLanguages(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((code, index) => code === b[index]);
}

/* ------------------------------------------
 * STEPS
 * ------------------------------------------ */

export const BRANDING_STEPS = ["languages", "design", "colors", "identity", "content", "motion", "contact", "review"] as const;

export type BrandingStep = (typeof BRANDING_STEPS)[number];

export function isBrandingStep(value: string | null): value is BrandingStep {
  return value !== null && (BRANDING_STEPS as readonly string[]).includes(value);
}

export type StepStatus = "todo" | "done" | "attention";

/*
 * What the step list shows next to each step.
 * "attention" = something to look at (no
 * language, colors hard to read); "todo" =
 * optional but recommended (logo, contact).
 */
export function stepStatuses(branding: MenuBranding, languages: readonly string[]): Record<BrandingStep, StepStatus> {
  const unreadable = checkPalette(branding.colors, branding.colorCount).length > 0;

  return {
    languages: languages.length ? "done" : "attention",
    design: "done",
    colors: unreadable ? "attention" : "done",
    identity: branding.logoUrl ? "done" : "todo",
    content: "done",
    motion: "done",
    contact: hasContact(branding.contact) ? "done" : "todo",
    review: "todo",
  };
}

/* ------------------------------------------
 * BEFORE PUBLISHING
 * ------------------------------------------ */

export interface PublishCheck {
  key: "languages" | "readable" | "logo" | "contact";
  ok: boolean;

  /*
   * Recommended only: publishing isn't blocked.
   */
  optional: boolean;
  step: BrandingStep;
}

export function publishChecks(branding: MenuBranding, languages: readonly string[]): PublishCheck[] {
  return [
    { key: "languages", ok: languages.length > 0, optional: false, step: "languages" },
    { key: "readable", ok: checkPalette(branding.colors, branding.colorCount).length === 0, optional: true, step: "colors" },
    { key: "logo", ok: Boolean(branding.logoUrl), optional: true, step: "identity" },
    { key: "contact", ok: hasContact(branding.contact), optional: true, step: "contact" },
  ];
}

export function canPublish(checks: readonly PublishCheck[], hasDraft: boolean): boolean {
  return hasDraft && checks.every((check) => check.ok || check.optional);
}

/*
 * Where the menu stands, for the header.
 */
export type BrandingStatus =
  | { kind: "new" }
  | { kind: "draft"; version: number | null }
  | { kind: "published"; version: number };

export function brandingStatus(state: MenuBrandingState): BrandingStatus {
  if (state.draft) {
    return { kind: "draft", version: state.published?.version ?? null };
  }

  if (state.published) {
    return { kind: "published", version: state.published.version };
  }

  return { kind: "new" };
}

/* ------------------------------------------
 * PRINTING ONE LANGUAGE OR BOTH
 * ------------------------------------------ */

export type PrintLanguageChoice = "both" | string;

export function printLanguageChoices(languages: readonly string[]): PrintLanguageChoice[] {
  return languages.length > 1 ? ["both", ...languages] : [...languages];
}

export function printLanguageProps(choice: PrintLanguageChoice, languages: readonly string[]): { language: string | undefined; singleLanguage: boolean } {
  if (choice === "both" || !languages.includes(choice)) {
    return { language: languages[0], singleLanguage: languages.length < 2 };
  }

  return { language: choice, singleLanguage: true };
}
