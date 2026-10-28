import type {
  MenuBranding,
  MenuTemplate,
  PrintStyle,
} from "./branding.types";

import {
  resolveLook,
} from "./design-recipes";

/*
 * ==========================================
 * WHAT EACH TEMPLATE ASKS OF THE OWNER
 * ==========================================
 *
 * Some designs only shine with CUT-OUT photos
 * (PNG with a transparent background: a
 * burger floating on the page color). The
 * template picker says so up front, so the
 * owner knows what photos to prepare.
 *
 * photos  plain photos are fine (cropped to
 *         circles / squares)
 * cutouts needs transparent PNG photos
 */
export type TemplatePhotos = "photos" | "cutouts";

export interface TemplateInfo {
  id: MenuTemplate;
  photos: TemplatePhotos;

  /*
   * Dark page by default (prints with lots of
   * ink — the print step says so).
   */
  dark: boolean;
}

export const TEMPLATE_INFO: Record<MenuTemplate, TemplateInfo> = {
  burger: { id: "burger", photos: "photos", dark: true },
  pizza: { id: "pizza", photos: "photos", dark: false },
  cafe: { id: "cafe", photos: "photos", dark: false },
  fine: { id: "fine", photos: "photos", dark: true },
  world: { id: "world", photos: "photos", dark: false },
  levantine: { id: "levantine", photos: "photos", dark: false },
  grill: { id: "grill", photos: "photos", dark: true },
  street: { id: "street", photos: "photos", dark: true },
  healthy: { id: "healthy", photos: "photos", dark: false },
  app: { id: "app", photos: "photos", dark: false },
  pastel: { id: "pastel", photos: "photos", dark: false },
  luxe: { id: "luxe", photos: "photos", dark: true },
  split: { id: "split", photos: "photos", dark: false },
  trifold: { id: "trifold", photos: "photos", dark: false },
  editorial: { id: "editorial", photos: "photos", dark: false },
};

/*
 * The design as the owner set it up needs
 * cut-out photos only with "floating plates"
 * cards.
 */
export function needsCutouts(branding: Pick<MenuBranding, "template" | "look">): boolean {
  return resolveLook(branding).card === "float";
}

/*
 * The tri-fold prints landscape, folded in
 * three; the others print portrait pages.
 */
export function printsAsTrifold(style: PrintStyle): boolean {
  return style === "trifold";
}
