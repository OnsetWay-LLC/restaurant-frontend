import type {
  DesignLook,
  MenuBranding,
  MenuTemplate,
  PrintStyle,
} from "./branding.types";

/*
 * ==========================================
 * EACH DESIGN = A RECIPE OF PARTS
 * ==========================================
 *
 * The parts library (templates/parts) draws
 * every hero, section switcher, title, card,
 * edge and pattern; a design picks one of
 * each, plus its colors, fonts and cover
 * (branding-defaults.ts, photo-library.ts).
 * The owner can swap any part afterwards
 * (branding.look), so two restaurants on the
 * same design still look their own.
 */
export interface DesignRecipe extends DesignLook {
  /*
   * Item page header: a framed photo, or the
   * dish on a color stage.
   */
  sheet: "photo" | "stage";
}

export const DESIGN_RECIPES: Record<MenuTemplate, DesignRecipe> = {
  burger: { hero: "promo", nav: "icons", heading: "bold", card: "grid", edge: "none", pattern: "doodles", corners: "round", density: "cozy", print: "app", sheet: "stage" },
  pizza: { hero: "cinema", nav: "chips", heading: "script", card: "feature", edge: "none", pattern: "dots", corners: "round", density: "cozy", print: "editorial", sheet: "photo" },
  cafe: { hero: "app", nav: "chips", heading: "bold", card: "feature", edge: "none", pattern: "none", corners: "round", density: "cozy", print: "split", sheet: "stage" },
  fine: { hero: "minimal", nav: "underline", heading: "rules", card: "text", edge: "none", pattern: "none", corners: "sharp", density: "cozy", print: "luxe", sheet: "photo" },
  world: { hero: "mosaic", nav: "icons", heading: "banner", card: "list", edge: "none", pattern: "none", corners: "soft", density: "cozy", print: "editorial", sheet: "photo" },
  levantine: { hero: "ornament", nav: "underline", heading: "ornament", card: "list", edge: "none", pattern: "arabesque", corners: "soft", density: "cozy", print: "split", sheet: "photo" },
  grill: { hero: "promo", nav: "tiles", heading: "ribbon", card: "circle", edge: "none", pattern: "grain", corners: "soft", density: "cozy", print: "app", sheet: "stage" },
  street: { hero: "cinema", nav: "chips", heading: "caps", card: "path", edge: "torn", pattern: "doodles", corners: "soft", density: "cozy", print: "luxe", sheet: "photo" },
  healthy: { hero: "app", nav: "icons", heading: "bold", card: "grid", edge: "curve", pattern: "none", corners: "round", density: "cozy", print: "pastel", sheet: "stage" },
  app: { hero: "app", nav: "icons", heading: "bold", card: "grid", edge: "none", pattern: "none", corners: "round", density: "cozy", print: "app", sheet: "stage" },
  pastel: { hero: "soft", nav: "chips", heading: "serif", card: "grid", edge: "torn", pattern: "dots", corners: "round", density: "cozy", print: "pastel", sheet: "photo" },
  luxe: { hero: "cinema", nav: "underline", heading: "serif", card: "list", edge: "none", pattern: "grain", corners: "soft", density: "cozy", print: "luxe", sheet: "photo" },
  split: { hero: "board", nav: "underline", heading: "caps", card: "board", edge: "none", pattern: "none", corners: "soft", density: "cozy", print: "split", sheet: "photo" },
  trifold: { hero: "curve", nav: "chips", heading: "caps", card: "list", edge: "curve", pattern: "none", corners: "soft", density: "cozy", print: "trifold", sheet: "photo" },
  editorial: { hero: "wave", nav: "chips", heading: "ribbon", card: "zigzag", edge: "wave", pattern: "none", corners: "round", density: "cozy", print: "editorial", sheet: "stage" },
};

/*
 * The design as it will show: its recipe with
 * the owner's swaps on top.
 */
export function resolveLook(branding: Pick<MenuBranding, "template" | "look">): DesignRecipe {
  return { ...DESIGN_RECIPES[branding.template], ...branding.look };
}

export function printStyleOf(branding: Pick<MenuBranding, "template" | "look">): PrintStyle {
  return resolveLook(branding).print;
}

/*
 * Kinds of restaurant, to filter the designs
 * in the picker.
 */
export const DESIGN_KINDS = ["burger", "pizza", "cafe", "fine", "world", "oriental", "grill", "street", "healthy", "sweets", "asian", "general"] as const;

export type DesignKind = (typeof DESIGN_KINDS)[number];

export const DESIGN_FOR: Record<MenuTemplate, DesignKind[]> = {
  burger: ["burger", "street"],
  pizza: ["pizza"],
  cafe: ["cafe", "sweets"],
  fine: ["fine"],
  world: ["world", "general"],
  levantine: ["oriental", "grill"],
  grill: ["grill", "burger"],
  street: ["street", "burger"],
  healthy: ["healthy", "cafe"],
  app: ["general", "burger", "pizza"],
  pastel: ["sweets", "cafe"],
  luxe: ["cafe", "fine"],
  split: ["cafe", "general"],
  trifold: ["asian", "general"],
  editorial: ["general", "burger"],
};
