import { describe, expect, it } from "vitest";

import {
  applyTemplate,
  createDefaultBranding,
} from "./branding-defaults";

import {
  brandingChanged,
  cleanLocalized,
  mapBranding,
  mapBrandingState,
  rolesInUse,
  toBrandingBody,
  workingBranding,
} from "./branding-mapper";

import type {
  MenuBrandingVersionDto,
} from "./branding.types";

import {
  brandLayout,
  logoZoom,
} from "../shared/brand-layout";

import {
  contactFor,
} from "../shared/contact";

import {
  createSampleMenu,
  isSampleId,
  SAMPLE_ART,
} from "../menu/sample-menu";

import {
  menuLanguageFor,
  pickText,
} from "../menu/localized";

import {
  MENU_FONT_IDS,
  fontStack,
} from "../fonts/font-catalog";

const versionDto = (over: Partial<MenuBrandingVersionDto> = {}): MenuBrandingVersionDto => ({
  ...toBrandingBody(createDefaultBranding("split")),
  version: 2,
  status: "published",
  logo_url: "/uploads/menu-branding/logo.png",
  logo_dark_url: null,
  updated_at: "2026-10-22T10:00:00Z",
  updated_by_name: "Owner",
  published_at: "2026-10-22T10:00:00Z",
  published_by_name: "Owner",
  ...over,
});

describe("branding wire ↔ model", () => {
  it("round-trips without losing anything", () => {
    const branding = createDefaultBranding("luxe");

    branding.colorCount = 5;
    branding.contact.phone = " +962790000000 ";
    branding.contact.social = { instagram: "https://instagram.com/x" };
    branding.texts.tagline = { ar: " قهوة جيدة ", en: "" };
    branding.print.pageSize = "a5";

    const body = toBrandingBody(branding);

    expect(body.contact.phone).toBe("+962790000000");
    expect(body.contact.email).toBeNull();
    expect(body.texts.tagline).toEqual({ ar: "قهوة جيدة" });
    expect(Object.keys(body.colors)).toHaveLength(5);

    const back = mapBranding({ ...versionDto(), ...body });

    expect(back.template).toBe("luxe");
    expect(back.print.pageSize).toBe("a5");
    expect(back.contact.social.instagram).toBe("https://instagram.com/x");
    expect(back.logoUrl).toBe("/uploads/menu-branding/logo.png");
  });

  it("leaves out texts in languages the menu doesn't have (M1 v2.1 §2)", () => {
    const branding = createDefaultBranding();

    branding.texts.name = { ar: "الدار", en: "Dar", fr: "Maison" };
    branding.contact.address = { fr: "Paris", ar: "عمّان" };

    const body = toBrandingBody(branding, ["ar", "en"]);

    expect(body.texts.name).toEqual({ ar: "الدار", en: "Dar" });
    expect(body.contact.address).toEqual({ ar: "عمّان" });
    expect(toBrandingBody(branding).texts.name).toHaveProperty("fr");
  });

  it("sends empty contact fields as null, never \"\"", () => {
    const branding = createDefaultBranding();

    branding.contact.website = "  ";
    branding.contact.social = { instagram: " " };

    const body = toBrandingBody(branding);

    expect(body.contact.website).toBeNull();
    expect(body.contact.social).toEqual({});
  });

  it("sends only the colors inside the count", () => {
    expect(rolesInUse(2)).toEqual(["primary", "background"]);
    expect(rolesInUse(4)).toEqual(["primary", "accent", "background", "text"]);

    const branding = createDefaultBranding();

    branding.colorCount = 2;

    expect(Object.keys(toBrandingBody(branding).colors)).toEqual(["primary", "background"]);
  });

  it("survives bad rows: unknown template, font, color", () => {
    const branding = mapBranding(
      versionDto({
        template: "neon" as never,
        colors: { primary: "not-a-color" },
        fonts: { digital: { heading: "comic-sans", body: "lora" }, print: { heading: "x", body: "y" } },
      }),
    );

    expect(branding.template).toBe("editorial");
    expect(branding.colors.primary).toBe("#1F3A93");
    expect(branding.fonts.digital.section).toBe("dm-serif");
    expect(branding.fonts.digital.brand).toBe("dm-serif");
    expect(branding.fonts.digital.body).toBe("lora");
  });

  it("opens the draft, else the live one, else a template", () => {
    const published = versionDto();
    const draft = versionDto({ status: "draft", template: "app", version: 3 });

    expect(workingBranding(mapBrandingState({ menu_languages: ["ar", "en"], published, draft })).template).toBe("app");
    expect(workingBranding(mapBrandingState({ menu_languages: ["ar"], published, draft: null })).template).toBe("split");
    expect(workingBranding(mapBrandingState({ menu_languages: [], published: null, draft: null })).template).toBe("editorial");
    expect(mapBrandingState({ menu_languages: [], published: null, draft: null }).menuLanguages).toEqual(["en"]);
  });

  it("knows when the draft differs from the live menu", () => {
    const live = createDefaultBranding();
    const same = createDefaultBranding();

    expect(brandingChanged(live, same)).toBe(false);
    expect(brandingChanged(live, { ...same, logoUrl: "/x.png" })).toBe(true);
    expect(brandingChanged(live, applyTemplate(same, "luxe"))).toBe(true);
    expect(brandingChanged(null, live)).toBe(true);
  });

  it("switching template keeps what the owner wrote", () => {
    const branding = createDefaultBranding();

    branding.contact.phone = "+962790000000";
    branding.print.showImages = true;

    const switched = applyTemplate(branding, "app");

    expect(switched.colors.primary).toBe("#D62828");
    expect(switched.fonts.digital.section).toBe("poppins");
    expect(switched.contact.phone).toBe("+962790000000");
    expect(switched.print.showImages).toBe(true);
  });

  it("print leaves photos out by default", () => {
    const branding = createDefaultBranding();

    expect(branding.digital.showImages).toBe(true);
    expect(branding.print.showImages).toBe(false);
    expect(cleanLocalized({ ar: " ", en: " x " })).toEqual({ en: "x" });
  });
});

describe("sample menu", () => {
  it("is a full branch menu in the menu's languages", () => {
    const menu = createSampleMenu({ menuLanguages: ["ar", "en"], currencyCode: "SAR" });

    expect(menu.currency_code).toBe("SAR");
    expect(menu.categories.length).toBeGreaterThanOrEqual(4);

    for (const category of menu.categories) {
      expect(category.names.ar && category.names.en).toBeTruthy();
      expect(SAMPLE_ART[category.id]).toBeTruthy();

      for (const item of category.items) {
        expect(isSampleId(item.id)).toBe(true);
        expect(Number(item.price)).toBeGreaterThan(0);
        expect(item.name).toBe(item.names.ar);
        expect(SAMPLE_ART[item.id]).toBe(SAMPLE_ART[category.id]);
      }
    }

    expect(menu.combos[0].slots.length).toBe(2);
  });

  it("has readable names in any other menu language", () => {
    const menu = createSampleMenu({ menuLanguages: ["tr", "en"] });
    const item = menu.categories[0].items[0];

    expect(item.name).toBe("Espresso");
    expect(item.names.tr).toBe("Espresso");
    expect(pickText(item.names, "de", menu.menu_languages)).toBe("Espresso");
  });
});

describe("which language to show", () => {
  it("reader's language, else the menu's first", () => {
    expect(pickText({ ar: "قهوة", en: "Coffee" }, "en", ["ar", "en"])).toBe("Coffee");
    expect(pickText({ ar: "قهوة", en: "Coffee" }, "fr", ["ar", "en"])).toBe("قهوة");
    expect(pickText({ en: "Coffee" }, "ar", ["ar", "en"])).toBe("Coffee");
    expect(pickText({}, "ar", ["ar"], "—")).toBe("—");
    expect(menuLanguageFor("de", ["ar", "en"])).toBe("ar");
    expect(menuLanguageFor("en", ["ar", "en"])).toBe("en");
  });
});

describe("fonts", () => {
  it("every font has a Latin and an Arabic face", () => {
    expect(MENU_FONT_IDS.length).toBe(9);

    for (const id of MENU_FONT_IDS) {
      expect(fontStack(id)).toMatch(/^"[^"]+", "[^"]+", (serif|sans-serif)$/);
    }

    // unknown → first font, never broken CSS
    expect(fontStack("nope")).toContain("Playfair Display");
  });
});

describe("menu branding v2 options", () => {
  it("keeps the name per language, each font role and the contact visibility through the wire", () => {
    const branding = createDefaultBranding("pastel");

    branding.texts.name = { ar: "بيت الحلو", en: "Sweet House" };
    branding.fonts.digital = { ...branding.fonts.digital, item: "lora", unified: false };
    branding.contact.phone = "+962790000000";
    branding.contact.show.phone = { digital: false, print: true };

    const back = mapBranding({ ...versionDto(), ...toBrandingBody(branding) });

    expect(back.texts.name).toEqual({ ar: "بيت الحلو", en: "Sweet House" });
    expect(back.fonts.digital.item).toBe("lora");
    expect(back.fonts.digital.price).toBe("script");
    expect(back.contact.show.phone).toEqual({ digital: false, print: true });
    expect(back.contact.show.email).toEqual({ digital: true, print: true });
  });

  it("hides contact info from the medium the owner turned off", () => {
    const branding = createDefaultBranding();

    branding.contact.phone = "+962790000000";
    branding.contact.social = { instagram: "https://instagram.com/x" };
    branding.contact.show.phone = { digital: false, print: true };
    branding.contact.show.instagram = { digital: true, print: false };

    expect(contactFor(branding.contact, "digital").phone).toBe("");
    expect(contactFor(branding.contact, "print").phone).toBe("+962790000000");
    expect(contactFor(branding.contact, "print").social.instagram).toBeUndefined();
    expect(contactFor(branding.contact, "digital").social.instagram).toBe("https://instagram.com/x");
  });

  it("keeps the logo layout and the motion choices through the wire", () => {
    const branding = createDefaultBranding();

    branding.logoPlacement = "banner";
    branding.logoScale = 1.4;
    branding.digital = { ...branding.digital, introStyle: "spotlight", entrance: "flip", cartEffect: "drop" };

    const back = mapBranding({ ...versionDto(), ...toBrandingBody(branding) });

    expect(back.logoPlacement).toBe("banner");
    expect(back.logoScale).toBe(1.4);
    expect(back.digital).toMatchObject({ introStyle: "spotlight", entrance: "flip", cartEffect: "drop" });

    // unknown values fall back, old rows keep working
    const old = mapBranding({ ...versionDto(), logo_placement: "diagonal" as never, digital: { ...toBrandingBody(branding).digital, intro_style: "laser" as never } });

    expect(old.logoPlacement).toBe("auto");
    expect(old.digital.introStyle).toBe("ring");
  });

  it("lays the logo out as the owner chose", () => {
    expect(brandLayout("auto", "px")).toEqual({ className: null, logoStyle: null, wide: false });
    expect(brandLayout("center", "px").logoStyle).toBeNull();
    expect(brandLayout("banner", "mm")).toMatchObject({ wide: true, logoStyle: { height: "20mm", width: "100%" } });
    expect(brandLayout("start", "px").className).toContain("items-center");
    expect(logoZoom(1)).toBeUndefined();
    expect(logoZoom(1.5)).toEqual({ zoom: 1.5 });

    // rows saved with a size word still read, out-of-range values are held in
    expect(mapBranding({ ...versionDto(), logo_scale: undefined, logo_size: "lg" } as never).logoScale).toBe(1.4);
    expect(mapBranding({ ...versionDto(), logo_scale: 9 } as never).logoScale).toBe(2);
  });
});
