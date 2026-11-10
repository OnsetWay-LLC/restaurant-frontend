import {
  createDefaultBranding,
  defaultContactShow,
  presetFonts,
  TEMPLATE_PRESETS,
} from "./branding-defaults";

import {
  BRAND_MARKS,
  CART_EFFECTS,
  CATEGORY_STYLES,
  COLOR_COUNTS,
  CONTACT_FIELDS,
  ENTRANCE_STYLES,
  FONT_ROLES,
  IMAGE_SOURCES,
  INTRO_STYLES,
  LOOK_CHOICES,
  LOOK_PARTS,
  LOGO_PLACEMENTS,
  LOGO_SCALE,
  MENU_TEMPLATES,
  PAGE_SIZES,
  PALETTE_ROLES,
  SOCIAL_NETWORKS,
} from "./branding.types";

import type {
  BrandingContactDto,
  BrandingDigital,
  BrandingDigitalDto,
  BrandingDisplay,
  BrandingDisplayDto,
  BrandingFonts,
  BrandingFontsDto,
  BrandingPrint,
  BrandingPrintDto,
  ColorCount,
  BuilderOffer,
  BuilderSetup,
  FontRole,
  LocalizedText,
  LookOverrides,
  MenuBranding,
  MenuBrandingBodyDto,
  MenuBrandingResponseDto,
  MenuBrandingState,
  MenuBrandingVersion,
  MenuBrandingVersionDto,
  PaletteRole,
} from "./branding.types";

import {
  isMenuFontId,
} from "../fonts/font-catalog";

import {
  normalizeHex,
} from "../theme/color";


import {
  BUILDER_KINDS,
} from "../builder/layer-art";

import {
  BUILDER_GROUPS,
  cleanPrice,
  ingredientsOf,
} from "../builder/ingredients";

/*
 * ==========================================
 * WIRE ↔ MODEL
 * ==========================================
 *
 * The reader is forgiving (an unknown font or
 * a broken color falls back to the
 * template's), so a bad row never breaks the
 * guests' menu. The writer sends clean values
 * only.
 */

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T): T =>
  (list as readonly unknown[]).includes(value) ? (value as T) : fallback;

const clampScale = (value: number) => Math.round(Math.min(LOGO_SCALE.max, Math.max(LOGO_SCALE.min, value)) * 100) / 100;

/*
 * The logo's scale; rows saved before it was
 * a slider carry a size word instead.
 */
function readLogoScale(dto: { logo_scale?: unknown; logo_size?: unknown }): number {
  if (typeof dto.logo_scale === "number" && Number.isFinite(dto.logo_scale)) {
    return clampScale(dto.logo_scale);
  }

  return ({ sm: 0.75, md: 1, lg: 1.4 } as Record<string, number>)[String(dto.logo_size)] ?? 1;
}

/*
 * Known kinds with known ingredients only; a
 * plain list (the first drafts) is the
 * offered ingredients. Prices must read as
 * money, limits as whole numbers.
 */
function readBuilders(wire: unknown, fallback: BuilderOffer): BuilderOffer {
  if (!wire || typeof wire !== "object") {
    return fallback;
  }

  const out: BuilderOffer = {};

  for (const kind of BUILDER_KINDS) {
    const entry = (wire as Record<string, unknown>)[kind];
    const raw = (Array.isArray(entry) ? { offered: entry } : entry) as { offered?: unknown; prices?: unknown; limits?: unknown } | null;

    if (!raw || typeof raw !== "object" || !Array.isArray(raw.offered)) {
      continue;
    }

    const known = new Set(ingredientsOf(kind).map((ingredient) => ingredient.key));
    const groups = new Set(BUILDER_GROUPS[kind].map((group) => group.id));
    const prices: BuilderSetup["prices"] = {};
    const limits: BuilderSetup["limits"] = {};

    for (const [key, value] of Object.entries((raw.prices as Record<string, unknown>) ?? {})) {
      const price = typeof value === "string" || typeof value === "number" ? cleanPrice(String(value)) : null;

      if (known.has(key) && price) {
        prices[key] = price;
      }
    }

    for (const [key, value] of Object.entries((raw.limits as Record<string, unknown>) ?? {})) {
      const { min, max } = (value ?? {}) as { min?: unknown; max?: unknown };

      if (groups.has(key) && Number.isInteger(min) && Number.isInteger(max) && (min as number) >= 0 && (max as number) >= (min as number) && (max as number) <= 50) {
        limits[key] = { min: min as number, max: max as number };
      }
    }

    out[kind] = { offered: raw.offered.filter((key): key is string => typeof key === "string" && known.has(key)), prices, limits };
  }

  return out;
}

/*
 * Only known parts with known values survive
 * (an old or foreign value = the design's).
 */
function readLook(wire: unknown): LookOverrides {
  const out: Record<string, string> = {};

  if (wire && typeof wire === "object") {
    for (const part of LOOK_PARTS) {
      const value = (wire as Record<string, unknown>)[part];

      if (typeof value === "string" && (LOOK_CHOICES[part] as readonly string[]).includes(value)) {
        out[part] = value;
      }
    }
  }

  return out as LookOverrides;
}

/*
 * Trimmed, empty languages dropped.
 */
export function cleanLocalized(value: LocalizedText | null | undefined): LocalizedText {
  const out: LocalizedText = {};

  for (const [language, text] of Object.entries(value ?? {})) {
    const trimmed = typeof text === "string" ? text.trim() : "";

    if (trimmed) {
      out[language] = trimmed;
    }
  }

  return out;
}

function readDisplay(dto: Partial<BrandingDisplayDto> | undefined, fallback: BrandingDisplay): BrandingDisplay {
  return {
    showImages: dto?.show_images ?? fallback.showImages,
    showDescriptions: dto?.show_descriptions ?? fallback.showDescriptions,
    showPrices: dto?.show_prices ?? fallback.showPrices,
    showCalories: dto?.show_calories ?? fallback.showCalories,
    showAllergens: dto?.show_allergens ?? fallback.showAllergens,
    showBadges: dto?.show_badges ?? fallback.showBadges,
    categoryStyle: oneOf(CATEGORY_STYLES, dto?.category_style, fallback.categoryStyle),
  };
}

function writeDisplay(display: BrandingDisplay): BrandingDisplayDto {
  return {
    show_images: display.showImages,
    show_descriptions: display.showDescriptions,
    show_prices: display.showPrices,
    show_calories: display.showCalories,
    show_allergens: display.showAllergens,
    show_badges: display.showBadges,
    category_style: display.categoryStyle,
  };
}

export function mapBranding(dto: MenuBrandingVersionDto): MenuBranding {
  const template = oneOf(MENU_TEMPLATES, dto.template, "editorial");
  const base = createDefaultBranding(template);
  const preset = TEMPLATE_PRESETS[template];

  const colors = Object.fromEntries(
    PALETTE_ROLES.map((role) => [role, normalizeHex(dto.colors?.[role] ?? "") ?? preset.colors[role]]),
  ) as Record<PaletteRole, string>;

  const font = (value: unknown, fallback: string) => (isMenuFontId(value) ? value : fallback);

  const readFonts = (wire: Partial<BrandingFontsDto> & { heading?: string } | undefined): BrandingFonts => {
    const start = presetFonts(template);
    const roles = Object.fromEntries(
      FONT_ROLES.map((role) => [role, font(wire?.[role] ?? (role === "body" || role === "price" ? undefined : wire?.heading), start[role])]),
    ) as Record<FontRole, string>;

    return { ...roles, unified: Boolean(wire?.unified) };
  };

  const show = defaultContactShow();

  for (const field of CONTACT_FIELDS) {
    const wire = dto.contact?.show?.[field];

    show[field] = { digital: wire?.digital ?? true, print: wire?.print ?? true };
  }

  const digital: BrandingDigital = {
    ...readDisplay(dto.digital, base.digital),
    introAnimation: dto.digital?.intro_animation ?? base.digital.introAnimation,
    introStyle: oneOf(INTRO_STYLES, dto.digital?.intro_style, base.digital.introStyle),
    entrance: oneOf(ENTRANCE_STYLES, dto.digital?.entrance, base.digital.entrance),
    cartEffect: oneOf(CART_EFFECTS, dto.digital?.cart_effect, base.digital.cartEffect),
    builder: dto.digital?.builder ?? base.digital.builder,
    builders: readBuilders(dto.digital?.builders, base.digital.builders),
    orderingEnabled: dto.digital?.ordering_enabled ?? base.digital.orderingEnabled,
  };

  const print: BrandingPrint = {
    ...readDisplay(dto.print, base.print),
    pageSize: oneOf(PAGE_SIZES, dto.print?.page_size, base.print.pageSize),
    includeQr: dto.print?.include_qr ?? base.print.includeQr,
  };

  const social: MenuBranding["contact"]["social"] = {};

  for (const network of SOCIAL_NETWORKS) {
    const link = dto.contact?.social?.[network]?.trim();

    if (link) {
      social[network] = link;
    }
  }

  return {
    template,
    brandMark: oneOf(BRAND_MARKS, dto.brand_mark, "both"),
    logoPlacement: oneOf(LOGO_PLACEMENTS, dto.logo_placement, "auto"),
    logoScale: readLogoScale(dto),
    colorCount: (COLOR_COUNTS as readonly number[]).includes(dto.color_count) ? dto.color_count : base.colorCount,
    colors,
    fonts: {
      digital: readFonts(dto.fonts?.digital),
      print: readFonts(dto.fonts?.print),
    },
    digital,
    print,
    contact: {
      phone: dto.contact?.phone ?? "",
      whatsapp: dto.contact?.whatsapp ?? "",
      email: dto.contact?.email ?? "",
      website: dto.contact?.website ?? "",
      address: cleanLocalized(dto.contact?.address),
      social,
      show,
    },
    texts: {
      name: cleanLocalized(dto.texts?.name),
      tagline: cleanLocalized(dto.texts?.tagline),
      footer: cleanLocalized(dto.texts?.footer),
    },
    look: readLook(dto.look),
    images: {
      sections: oneOf(IMAGE_SOURCES, dto.images?.sections, "auto"),
      cover: oneOf(IMAGE_SOURCES, dto.images?.cover, "auto"),
    },
    logoUrl: dto.logo_url ?? null,
    logoDarkUrl: dto.logo_dark_url ?? null,
    coverUrl: dto.cover_url ?? null,
  };
}

function mapVersion(dto: MenuBrandingVersionDto | null): MenuBrandingVersion | null {
  if (!dto) {
    return null;
  }

  return {
    branding: mapBranding(dto),
    version: dto.version,
    status: dto.status,
    updatedAt: dto.updated_at,
    updatedByName: dto.updated_by_name,
    publishedAt: dto.published_at,
    publishedByName: dto.published_by_name,
  };
}

export function mapBrandingState(dto: MenuBrandingResponseDto): MenuBrandingState {
  return {
    menuLanguages: dto.menu_languages?.length ? dto.menu_languages : ["en"],
    published: mapVersion(dto.published),
    draft: mapVersion(dto.draft),
  };
}

/*
 * What the editor opens: the draft if there
 * is one, else the live version, else the
 * starting template.
 */
export function workingBranding(state: MenuBrandingState): MenuBranding {
  return state.draft?.branding ?? state.published?.branding ?? createDefaultBranding();
}

const blankToNull = (value: string) => (value.trim() ? value.trim() : null);

/*
 * Only the roles inside the color count are
 * sent; the rest are derived on display.
 */
export function rolesInUse(count: ColorCount): PaletteRole[] {
  switch (count) {
    case 2:
      return ["primary", "background"];
    case 3:
      return ["primary", "accent", "background"];
    case 4:
      return ["primary", "accent", "background", "text"];
    default:
      return [...PALETTE_ROLES];
  }
}

/*
 * `languages` (the restaurant's menu
 * languages, M1 v2.1 §2): texts in any other
 * language are left out, since the server
 * refuses them (422 LANGUAGE_NOT_ENABLED),
 * e.g. after a language was turned off.
 */
function onlyLanguages(value: LocalizedText, languages?: readonly string[]): LocalizedText {
  const clean = cleanLocalized(value);

  if (!languages?.length) {
    return clean;
  }

  return Object.fromEntries(Object.entries(clean).filter(([language]) => languages.includes(language)));
}

export function toBrandingBody(branding: MenuBranding, languages?: readonly string[]): MenuBrandingBodyDto {
  const colors: Partial<Record<PaletteRole, string>> = {};

  for (const role of rolesInUse(branding.colorCount)) {
    colors[role] = normalizeHex(branding.colors[role]) ?? TEMPLATE_PRESETS[branding.template].colors[role];
  }

  const social: BrandingContactDto["social"] = {};

  for (const network of SOCIAL_NETWORKS) {
    const link = branding.contact.social[network]?.trim();

    if (link) {
      social[network] = link;
    }
  }

  const digital: BrandingDigitalDto = {
    ...writeDisplay(branding.digital),
    intro_animation: branding.digital.introAnimation,
    intro_style: branding.digital.introStyle,
    entrance: branding.digital.entrance,
    cart_effect: branding.digital.cartEffect,
    builder: branding.digital.builder,
    builders: structuredClone(branding.digital.builders),
    ordering_enabled: branding.digital.orderingEnabled,
  };

  const print: BrandingPrintDto = {
    ...writeDisplay(branding.print),
    page_size: branding.print.pageSize,
    include_qr: branding.print.includeQr,
  };

  return {
    template: branding.template,
    brand_mark: branding.brandMark,
    logo_placement: branding.logoPlacement,
    logo_scale: clampScale(branding.logoScale),
    color_count: branding.colorCount,
    colors,
    fonts: {
      digital: { ...branding.fonts.digital },
      print: { ...branding.fonts.print },
    },
    digital,
    print,
    contact: {
      phone: blankToNull(branding.contact.phone),
      whatsapp: blankToNull(branding.contact.whatsapp),
      email: blankToNull(branding.contact.email),
      website: blankToNull(branding.contact.website),
      address: onlyLanguages(branding.contact.address, languages),
      social,
      show: structuredClone(branding.contact.show),
    },
    texts: {
      name: onlyLanguages(branding.texts.name, languages),
      tagline: onlyLanguages(branding.texts.tagline, languages),
      footer: onlyLanguages(branding.texts.footer, languages),
    },
    images: { ...branding.images },
    look: { ...branding.look },
  };
}

/*
 * Draft differs from the live menu? (Drives
 * the "unpublished changes" badge.) Logos
 * count too.
 */
export function brandingChanged(a: MenuBranding | null, b: MenuBranding | null): boolean {
  if (!a || !b) {
    return a !== b;
  }

  return (
    JSON.stringify(toBrandingBody(a)) !== JSON.stringify(toBrandingBody(b)) ||
    a.logoUrl !== b.logoUrl ||
    a.logoDarkUrl !== b.logoDarkUrl ||
    a.coverUrl !== b.coverUrl
  );
}

