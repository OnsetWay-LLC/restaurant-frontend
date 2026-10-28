/*
 * ==========================================
 * MENU BRANDING (front proposal, mock only)
 * ==========================================
 *
 * One look for the whole restaurant, used by
 * the two menus it publishes:
 *
 * - digital: the QR menu guests order from
 * - print:   the sheet put on the tables
 *
 * Not in the contract yet: built on the mock,
 * sent to the Backend as one request file at
 * the end of the branding phases.
 *
 *   GET    /menu/branding                  mnu.branding.view
 *   PUT    /menu/branding/draft            mnu.branding.configure (tenant)
 *   POST   /menu/branding/draft/logo?variant=light|dark   (multipart "file")
 *   DELETE /menu/branding/draft/logo?variant=light|dark
 *   POST   /menu/branding/publish
 *   POST   /menu/branding/draft/discard
 *
 * The published version keeps serving guests
 * while the owner edits a draft.
 */

import type {
  BuilderKind,
} from "../builder/layer-art";

/*
 * Fifteen designs, many made for one kind of
 * restaurant (see design-recipes.ts):
 *
 * burger     dark, flames, promo banner, photo icons
 * pizza      cream and tomato red, wood-fired cover
 * cafe       coffee-house app, tall cards, round cups
 * fine       five-star: black and gold, text only
 * world      many kitchens: photo mosaic and banners
 * levantine  Levantine house: arabesque, deep green
 * grill      grill & steak flyer: circles and badges
 * street     street food chalkboard: a winding path
 * healthy    fresh greens, rounded cards
 * app        delivery app: search, icons, big cards
 * pastel     bakery & sweets: soft cards, torn paper
 * luxe       dark café, cinematic cover
 * split      café board: brand panel, dotted lists
 * trifold    sushi / Asian; prints as a 3-panel brochure
 * editorial  bold blue, waves, zig-zag rows
 */
export const MENU_TEMPLATES = [
  "burger",
  "pizza",
  "cafe",
  "fine",
  "world",
  "levantine",
  "grill",
  "street",
  "healthy",
  "app",
  "pastel",
  "luxe",
  "split",
  "trifold",
  "editorial",
] as const;

export type MenuTemplate = (typeof MENU_TEMPLATES)[number];

/* ------------------------------------------
 * THE DESIGN'S PARTS (owner can swap each)
 * ------------------------------------------
 *
 * Every design is a recipe of these parts;
 * "auto" keeps the design's own choice.
 */
export const HERO_STYLES = ["wave", "board", "app", "cinema", "soft", "curve", "promo", "minimal", "mosaic", "ornament"] as const;

export type HeroStyle = (typeof HERO_STYLES)[number];

export const NAV_STYLES = ["chips", "underline", "icons", "tiles"] as const;

export type NavStyle = (typeof NAV_STYLES)[number];

export const HEADING_STYLES = ["ribbon", "caps", "bold", "serif", "script", "rules", "banner", "ornament"] as const;

export type HeadingStyle = (typeof HEADING_STYLES)[number];

/*
 * "float" shows dishes as plates floating on
 * the page: it needs cut-out photos (the
 * picker warns).
 */
export const CARD_STYLES = ["zigzag", "board", "grid", "list", "feature", "circle", "text", "path", "float"] as const;

export type CardStyle = (typeof CARD_STYLES)[number];

export const EDGE_STYLES = ["none", "wave", "torn", "curve"] as const;

export type EdgeStyle = (typeof EDGE_STYLES)[number];

export const PATTERN_STYLES = ["none", "doodles", "dots", "arabesque", "grain"] as const;

export type PatternStyle = (typeof PATTERN_STYLES)[number];

export const CORNER_STYLES = ["sharp", "soft", "round"] as const;

export type CornerStyle = (typeof CORNER_STYLES)[number];

export const DENSITY_STYLES = ["cozy", "compact"] as const;

export type DensityStyle = (typeof DENSITY_STYLES)[number];

/*
 * How the printed menu looks: six paper
 * layouts (the tri-fold prints landscape,
 * folded in three).
 */
export const PRINT_STYLES = ["editorial", "split", "app", "luxe", "pastel", "trifold"] as const;

export type PrintStyle = (typeof PRINT_STYLES)[number];

export interface DesignLook {
  hero: HeroStyle;
  nav: NavStyle;
  heading: HeadingStyle;
  card: CardStyle;
  edge: EdgeStyle;
  pattern: PatternStyle;
  corners: CornerStyle;
  density: DensityStyle;
  print: PrintStyle;
}

export type LookPart = keyof DesignLook;

export const LOOK_PARTS = ["hero", "nav", "heading", "card", "edge", "pattern", "corners", "density", "print"] as const satisfies readonly LookPart[];

export const LOOK_CHOICES: { [K in LookPart]: readonly DesignLook[K][] } = {
  hero: HERO_STYLES,
  nav: NAV_STYLES,
  heading: HEADING_STYLES,
  card: CARD_STYLES,
  edge: EDGE_STYLES,
  pattern: PATTERN_STYLES,
  corners: CORNER_STYLES,
  density: DENSITY_STYLES,
  print: PRINT_STYLES,
};

/*
 * The owner's changes to the design's parts
 * (a missing part = the design's own).
 */
export type LookOverrides = Partial<DesignLook>;

/*
 * The owner picks how many colors (2–5); the
 * roles fill in this order, the rest are
 * derived (see theme/palette.ts).
 */
export const PALETTE_ROLES = ["primary", "accent", "background", "surface", "text"] as const;

export type PaletteRole = (typeof PALETTE_ROLES)[number];

export const COLOR_COUNTS = [2, 3, 4, 5] as const;

export type ColorCount = (typeof COLOR_COUNTS)[number];

export const MENU_MEDIA = ["digital", "print"] as const;

export type MenuMedium = (typeof MENU_MEDIA)[number];

export const CATEGORY_STYLES = ["title", "title_image"] as const;

export type CategoryStyle = (typeof CATEGORY_STYLES)[number];

export const PAGE_SIZES = ["a4", "a5", "letter"] as const;

export type PageSize = (typeof PAGE_SIZES)[number];

export const SOCIAL_NETWORKS = ["instagram", "facebook", "tiktok", "x", "snapchat", "youtube"] as const;

export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

export const LOGO_VARIANTS = ["light", "dark"] as const;

/*
 * Pictures the owner uploads in the branding:
 * the two logos and the design's cover.
 *
 *   POST/DELETE /menu/branding/draft/logo?variant=light|dark
 *   POST/DELETE /menu/branding/draft/cover
 */
export const BRANDING_UPLOADS = ["light", "dark", "cover"] as const;

export type BrandingUpload = (typeof BRANDING_UPLOADS)[number];

/*
 * What heads the menu: the logo, the
 * restaurant's name, or both.
 */
export const BRAND_MARKS = ["both", "logo", "name"] as const;

export type BrandMark = (typeof BRAND_MARKS)[number];

export type LogoVariant = (typeof LOGO_VARIANTS)[number];

/*
 * Every kind of text on the menu has its own
 * font; "one font for everything" sets them
 * all to the same face.
 *
 * brand    the restaurant's name
 * section  category titles
 * item     dish names
 * price    prices
 * body     descriptions and small text
 * accent   hand-written touches (taglines…)
 */
export const FONT_ROLES = ["brand", "section", "item", "price", "body", "accent"] as const;

export type FontRole = (typeof FONT_ROLES)[number];

/*
 * Each piece of contact info can show on the
 * digital menu, the printed one, both or
 * neither.
 */
export const CONTACT_FIELDS = ["phone", "whatsapp", "email", "website", "address", ...SOCIAL_NETWORKS] as const;

export type ContactField = (typeof CONTACT_FIELDS)[number];

export type ContactShow = Record<MenuMedium, boolean>;

/*
 * Where the logo sits at the top of the menu.
 * "auto" = as the design draws it.
 *
 * center  logo above the name, centred
 * start   logo beside the name, at the start
 * banner  the logo wide across the screen
 */
export const LOGO_PLACEMENTS = ["auto", "center", "start", "banner"] as const;

export type LogoPlacement = (typeof LOGO_PLACEMENTS)[number];

/*
 * The logo's size as a share of the size the
 * design draws it at (1 = the design's own),
 * in every placement and on both menus.
 */
export const LOGO_SCALE = { min: 0.5, max: 2, step: 0.05 } as const;

/*
 * The first seconds after the QR scan.
 *
 * ring       a ring draws itself round the logo
 * curtain    two doors in the menu's color open
 * plate      a plate drops and spins, the logo lands
 * steam      the logo with warm steam rising
 * sketch     the name writes itself by hand
 * burst      the logo pops in a burst of color
 * spotlight  a spotlight sweeps a dark stage
 * bounce     the logo drops, bounces, settles
 * spin       the logo spins in and settles
 * flip       the logo turns over like a coin
 * zoom       the logo comes from far, out of focus
 * elastic    stretches and springs into shape
 * stamp      pressed onto the page, a little shake
 * heartbeat  two soft beats
 * shine      a light sweeps across the logo
 * typewriter the name types itself
 * letters    the name's letters fly together
 * neon       a neon sign flickers on
 * wipe       a color bar wipes the brand in
 * shutter    blinds open onto the brand
 * orbit      dots circle and gather into the logo
 * liquid     the logo fills like a glass
 * ripple     rings ripple out as on water
 */
export const INTRO_STYLES = [
  "ring",
  "curtain",
  "plate",
  "steam",
  "sketch",
  "burst",
  "spotlight",
  "bounce",
  "spin",
  "flip",
  "zoom",
  "elastic",
  "stamp",
  "heartbeat",
  "shine",
  "typewriter",
  "letters",
  "neon",
  "wipe",
  "shutter",
  "orbit",
  "liquid",
  "ripple",
] as const;

export type IntroStyle = (typeof INTRO_STYLES)[number];

/*
 * How dishes appear while the guest scrolls.
 */
export const ENTRANCE_STYLES = ["rise", "fade", "zoom", "slide", "flip", "blur", "drop", "swing", "pop", "alternate", "tilt", "unfold", "rotate", "none"] as const;

export type EntranceStyle = (typeof ENTRANCE_STYLES)[number];

/*
 * What adding to the cart looks like.
 *
 * arc       the dish flies in an arc into the cart
 * drop      the dish falls into the bag, which gulps
 * showcase  the dish comes to the middle, big, with its
 *           name — then zips into the cart
 * comet     flies with a trail of fading copies
 * hops      hops three times on its way to the cart
 * whirl     spirals into the cart, spinning
 * confetti  arcs in and bursts into confetti there
 * tray      lands on a serving tray that slides into the cart
 */
export const CART_EFFECTS = ["arc", "drop", "showcase", "comet", "hops", "whirl", "confetti", "tray"] as const;

/*
 * Where pictures come from.
 *
 * Section pictures:
 *   auto  a photo chosen from the section's
 *         name (e.g. "Burgers" → a burger)
 *   own   the picture uploaded with each
 *         category in the menu
 *
 * The design's cover:
 *   auto  the photo the design comes with
 *   own   one the owner uploads here
 */
export const IMAGE_SOURCES = ["auto", "own"] as const;

export type ImageSource = (typeof IMAGE_SOURCES)[number];

export type CartEffect = (typeof CART_EFFECTS)[number];

/*
 * "Build your order", per kind of dish (a
 * kind left out is not offered):
 *
 * offered  the ingredient keys guests see
 *          (builder/ingredients.ts)
 * prices   the owner's price for an
 *          ingredient ("0.5000"; missing =
 *          the library's)
 * limits   per group, how many the guest
 *          picks: at least `min` (1+ = must
 *          choose), at most `max` (missing =
 *          the library's)
 */
export interface BuilderGroupLimit {
  min: number;
  max: number;
}

export interface BuilderSetup {
  offered: string[];
  prices: Record<string, string>;
  limits: Record<string, BuilderGroupLimit>;
}

export type BuilderOffer = Partial<Record<BuilderKind, BuilderSetup>>;

/*
 * Same shape as menu names (Menu v2.0 §1.3):
 * one text per menu language, the first
 * language is the main one.
 */
export type LocalizedText = Record<string, string>;

/* ------------------------------------------
 * DTO (wire, snake_case)
 * ------------------------------------------ */

export type BrandingFontsDto = Record<FontRole, string> & {
  unified: boolean;
};

export interface BrandingDisplayDto {
  show_images: boolean;
  show_descriptions: boolean;
  show_prices: boolean;
  show_calories: boolean;
  show_allergens: boolean;
  show_badges: boolean;
  category_style: CategoryStyle;
}

export interface BrandingDigitalDto extends BrandingDisplayDto {
  intro_animation: boolean;
  intro_style: IntroStyle;
  entrance: EntranceStyle;
  cart_effect: CartEffect;
  builder: boolean;
  builders: BuilderOffer;
  ordering_enabled: boolean;
}

export interface BrandingPrintDto extends BrandingDisplayDto {
  page_size: PageSize;
  include_qr: boolean;
}

export interface BrandingContactDto {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  address: LocalizedText;
  social: Partial<Record<SocialNetwork, string>>;
  show: Partial<Record<ContactField, ContactShow>>;
}

export interface BrandingImagesDto {
  sections: ImageSource;
  cover: ImageSource;
}

export interface BrandingTextsDto {
  /*
   * The name printed on the menu, per menu
   * language (empty → the restaurant's name).
   */
  name: LocalizedText;
  tagline: LocalizedText;
  footer: LocalizedText;
}

/*
 * PUT /menu/branding/draft body (logos have
 * their own upload).
 */
export interface MenuBrandingBodyDto {
  template: MenuTemplate;
  brand_mark: BrandMark;
  logo_placement: LogoPlacement;
  logo_scale: number;
  color_count: ColorCount;
  colors: Partial<Record<PaletteRole, string>>;
  fonts: Record<MenuMedium, BrandingFontsDto>;
  digital: BrandingDigitalDto;
  print: BrandingPrintDto;
  contact: BrandingContactDto;
  texts: BrandingTextsDto;
  images: BrandingImagesDto;
  look: LookOverrides;
}

export interface MenuBrandingVersionDto extends MenuBrandingBodyDto {
  version: number;
  status: "draft" | "published";
  logo_url: string | null;
  logo_dark_url: string | null;
  cover_url: string | null;
  updated_at: string;
  updated_by_name: string | null;
  published_at: string | null;
  published_by_name: string | null;
}

export interface MenuBrandingResponseDto {
  menu_languages: string[];
  published: MenuBrandingVersionDto | null;
  draft: MenuBrandingVersionDto | null;
}

/* ------------------------------------------
 * MODEL (front, camelCase)
 * ------------------------------------------ */

export type BrandingFonts = Record<FontRole, string> & {
  unified: boolean;
};

export interface BrandingDisplay {
  showImages: boolean;
  showDescriptions: boolean;
  showPrices: boolean;
  showCalories: boolean;
  showAllergens: boolean;
  showBadges: boolean;
  categoryStyle: CategoryStyle;
}

export interface BrandingDigital extends BrandingDisplay {
  introAnimation: boolean;
  introStyle: IntroStyle;
  entrance: EntranceStyle;
  cartEffect: CartEffect;

  /*
   * Dishes made to be built show the build
   * stage (off: the usual option list).
   */
  builder: boolean;

  /*
   * Which kinds of dish the restaurant lets
   * guests build, and the ingredients offered
   * for each (keys of builder/ingredients.ts).
   */
  builders: BuilderOffer;
  orderingEnabled: boolean;
}

export interface BrandingPrint extends BrandingDisplay {
  pageSize: PageSize;
  includeQr: boolean;
}

export interface BrandingContact {
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  address: LocalizedText;
  social: Partial<Record<SocialNetwork, string>>;
  show: Record<ContactField, ContactShow>;
}

export interface BrandingTexts {
  name: LocalizedText;
  tagline: LocalizedText;
  footer: LocalizedText;
}

export interface MenuBranding {
  template: MenuTemplate;
  brandMark: BrandMark;
  logoPlacement: LogoPlacement;
  logoScale: number;
  colorCount: ColorCount;

  /*
   * Only the roles inside colorCount are
   * meaningful; the others stay as the
   * owner left them (so going 3 → 5 → 3
   * doesn't lose a pick).
   */
  colors: Record<PaletteRole, string>;
  fonts: Record<MenuMedium, BrandingFonts>;
  digital: BrandingDigital;
  print: BrandingPrint;
  contact: BrandingContact;
  texts: BrandingTexts;
  images: BrandingImagesDto;
  look: LookOverrides;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  coverUrl: string | null;
}

export interface MenuBrandingVersion {
  branding: MenuBranding;
  version: number;
  status: "draft" | "published";
  updatedAt: string;
  updatedByName: string | null;
  publishedAt: string | null;
  publishedByName: string | null;
}

export interface MenuBrandingState {
  menuLanguages: string[];
  published: MenuBrandingVersion | null;
  draft: MenuBrandingVersion | null;
}
