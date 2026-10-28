import {
  createContext,
  useContext,
} from "react";

import type {
  MenuBranding,
} from "@onsetway/menu-renderer";

import type {
  BrandingStep,
} from "./menu-branding-logic";

import type {
  BrandingEditor,
} from "./use-branding-editor";

/*
 * What every step of the branding page reads:
 * the working copy and how to change it, the
 * menu languages, the restaurant's name and
 * currency (for the preview), the rights.
 */
export interface BrandingPageValue {
  editor: BrandingEditor;
  branding: MenuBranding;
  update: (change: (current: MenuBranding) => MenuBranding) => void;
  canEdit: boolean;
  canEditLanguages: boolean;
  languages: string[];
  restaurantName: string;

  /*
   * The name the menu shows (owner's own, in
   * the first menu language, or the registered
   * name).
   */
  displayName: string;
  currency: string;

  /*
   * Host of uploaded images (logo, photos).
   */
  mediaBase: string;
  goTo: (step: BrandingStep) => void;

  /*
   * Bring the preview to the menu being set up
   * (a step's "which menu" switch moves it).
   */
  showPreview: (medium: "digital" | "print") => void;
}

export const BrandingPageContext = createContext<BrandingPageValue | null>(null);

export function useBrandingPage(): BrandingPageValue {
  const value = useContext(BrandingPageContext);

  if (!value) {
    throw new Error("useBrandingPage() outside the menu branding page");
  }

  return value;
}
