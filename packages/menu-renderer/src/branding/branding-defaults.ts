import {
  CONTACT_FIELDS,
} from "./branding.types";

import type {
  BrandingDisplay,
  BrandingFonts,
  ContactField,
  ContactShow,
  FontRole,
  MenuBranding,
  MenuTemplate,
  PaletteRole,
} from "./branding.types";

import type {
  MenuFontId,
} from "../fonts/font-catalog";


import {
  defaultSetup,
} from "../builder/ingredients";

/*
 * ==========================================
 * TEMPLATE STARTING POINTS
 * ==========================================
 *
 * Picking a template sets its colors and
 * fonts; the owner changes them after.
 *
 * Each design's own colors and fonts, as in
 * the reference menus it comes from.
 */
export interface TemplatePreset {
  colors: Record<PaletteRole, string>;
  colorCount: MenuBranding["colorCount"];
  heading: MenuFontId;
  body: MenuFontId;

  /*
   * Roles that differ from the heading / body
   * pair (e.g. hand-written prices).
   */
  roles?: Partial<Record<FontRole, MenuFontId>>;
}

export const TEMPLATE_PRESETS: Record<MenuTemplate, TemplatePreset> = {
  burger: {
    colorCount: 5,
    colors: { primary: "#FFC21A", accent: "#E63922", background: "#121212", surface: "#1E1E1E", text: "#F7F3EA" },
    heading: "bebas",
    body: "poppins",
  },
  pizza: {
    colorCount: 5,
    colors: { primary: "#C8102E", accent: "#2E7D32", background: "#FFF6E9", surface: "#FFFFFF", text: "#2A1A12" },
    heading: "playfair",
    body: "nunito",
    roles: { price: "script" },
  },
  cafe: {
    colorCount: 5,
    colors: { primary: "#8B5A3C", accent: "#D4A373", background: "#FBF6F1", surface: "#FFFFFF", text: "#2B1D14" },
    heading: "poppins",
    body: "nunito",
  },
  fine: {
    colorCount: 5,
    colors: { primary: "#C9A96E", accent: "#8C7853", background: "#0E0E0E", surface: "#171717", text: "#EDE6D8" },
    heading: "playfair",
    body: "lora",
  },
  world: {
    colorCount: 5,
    colors: { primary: "#D35400", accent: "#1F7A8C", background: "#FFFBF5", surface: "#FFFFFF", text: "#1E1B18" },
    heading: "dm-serif",
    body: "poppins",
  },
  levantine: {
    colorCount: 5,
    colors: { primary: "#1F4D3A", accent: "#B8902B", background: "#FBF7EE", surface: "#FFFFFF", text: "#1E2A22" },
    heading: "playfair",
    body: "lora",
  },
  grill: {
    colorCount: 5,
    colors: { primary: "#D32F2F", accent: "#F5A623", background: "#161616", surface: "#222222", text: "#F4F1EC" },
    heading: "bebas",
    body: "montserrat",
  },
  street: {
    colorCount: 5,
    colors: { primary: "#F2C14E", accent: "#F25C54", background: "#1B1B1B", surface: "#262626", text: "#F4F1E8" },
    heading: "bebas",
    body: "poppins",
    roles: { section: "script" },
  },
  healthy: {
    colorCount: 5,
    colors: { primary: "#2E9E5B", accent: "#F4A259", background: "#F6FBF7", surface: "#FFFFFF", text: "#17301F" },
    heading: "poppins",
    body: "nunito",
  },
  editorial: {
    colorCount: 3,
    colors: { primary: "#1F3A93", accent: "#F28C28", background: "#FFFFFF", surface: "#EEF2FB", text: "#14213D" },
    heading: "dm-serif",
    body: "poppins",
  },
  split: {
    colorCount: 3,
    colors: { primary: "#4B5A3A", accent: "#C9A15A", background: "#F5EFE4", surface: "#FFFFFF", text: "#2B2B22" },
    heading: "playfair",
    body: "montserrat",
  },
  app: {
    colorCount: 3,
    colors: { primary: "#D62828", accent: "#F5B700", background: "#FFF8F0", surface: "#FFFFFF", text: "#1E1E1E" },
    heading: "poppins",
    body: "nunito",
  },
  luxe: {
    colorCount: 3,
    colors: { primary: "#C08552", accent: "#E8C27A", background: "#120D0A", surface: "#1E1712", text: "#F5EBDD" },
    heading: "playfair",
    body: "montserrat",
  },
  pastel: {
    colorCount: 3,
    colors: { primary: "#B5838D", accent: "#F4ACB7", background: "#FFF5F3", surface: "#FFFFFF", text: "#4A3B3E" },
    heading: "dm-serif",
    body: "nunito",
    roles: { price: "script" },
  },
  trifold: {
    colorCount: 3,
    colors: { primary: "#2F7A78", accent: "#E63946", background: "#FFFFFF", surface: "#EAF4F3", text: "#1D3331" },
    heading: "bebas",
    body: "poppins",
  },
};

const DISPLAY: BrandingDisplay = {
  showImages: true,
  showDescriptions: true,
  showPrices: true,
  showCalories: false,
  showAllergens: false,
  showBadges: true,
  categoryStyle: "title_image",
};

/*
 * A restaurant with no branding yet starts
 * here. Print leaves photos out by default:
 * they cost ink and crowd a sheet.
 */
/*
 * The template's fonts for every role.
 */
export function presetFonts(template: MenuTemplate): BrandingFonts {
  const preset = TEMPLATE_PRESETS[template];

  return {
    unified: false,
    brand: preset.heading,
    section: preset.heading,
    item: preset.heading,
    price: preset.body,
    body: preset.body,
    accent: "script",
    ...preset.roles,
  };
}

/*
 * Everything shows on both menus until the
 * owner says otherwise.
 */
export function defaultContactShow(): Record<ContactField, ContactShow> {
  return Object.fromEntries(CONTACT_FIELDS.map((field) => [field, { digital: true, print: true }])) as Record<ContactField, ContactShow>;
}

export function createDefaultBranding(template: MenuTemplate = "editorial"): MenuBranding {
  const preset = TEMPLATE_PRESETS[template];

  return {
    template,
    brandMark: "both",
    logoPlacement: "auto",
    logoScale: 1,
    colorCount: preset.colorCount,
    colors: { ...preset.colors },
    fonts: {
      digital: presetFonts(template),
      print: presetFonts(template),
    },
    digital: { ...DISPLAY, introAnimation: true, introStyle: "ring", entrance: "rise", cartEffect: "arc", builder: true, builders: { burger: defaultSetup("burger"), pizza: defaultSetup("pizza") }, orderingEnabled: true },
    print: { ...DISPLAY, showImages: false, categoryStyle: "title", pageSize: "a4", includeQr: true },
    contact: { phone: "", whatsapp: "", email: "", website: "", address: {}, social: {}, show: defaultContactShow() },
    texts: { name: {}, tagline: {}, footer: {} },
    images: { sections: "auto", cover: "auto" },
    look: {},
    logoUrl: null,
    logoDarkUrl: null,
    coverUrl: null,
  };
}

/*
 * Switching template: its colors and fonts
 * come in, everything the owner wrote
 * (contact, texts, what to show, logo) stays.
 */
export function applyTemplate(branding: MenuBranding, template: MenuTemplate): MenuBranding {
  const preset = TEMPLATE_PRESETS[template];

  return {
    ...branding,
    template,
    look: {},
    colorCount: preset.colorCount,
    colors: { ...preset.colors },
    fonts: {
      digital: presetFonts(template),
      print: presetFonts(template),
    },
  };
}
