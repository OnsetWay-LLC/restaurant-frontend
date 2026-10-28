import { describe, expect, it } from "vitest";

import {
  applyTemplate,
  createDefaultBranding,
  TEMPLATE_PRESETS,
} from "./branding-defaults";

import {
  mapBranding,
  toBrandingBody,
} from "./branding-mapper";

import {
  LOOK_CHOICES,
  LOOK_PARTS,
  MENU_TEMPLATES,
} from "./branding.types";

import type {
  MenuBrandingVersionDto,
} from "./branding.types";

import {
  DESIGN_FOR,
  DESIGN_RECIPES,
  printStyleOf,
  resolveLook,
} from "./design-recipes";

import {
  needsCutouts,
  TEMPLATE_INFO,
} from "./templates";

import {
  TEMPLATE_COVERS,
} from "../photos/photo-library";

import {
  checkPalette,
} from "../theme/palette";

import {
  brandingCssVars,
} from "../theme/css-vars";

describe("the fifteen designs", () => {
  it("every design is complete: recipe, colors and fonts, info, cover, kinds", () => {
    expect(MENU_TEMPLATES.length).toBe(15);

    for (const template of MENU_TEMPLATES) {
      expect(DESIGN_RECIPES[template], template).toBeDefined();
      expect(TEMPLATE_PRESETS[template], template).toBeDefined();
      expect(TEMPLATE_INFO[template].id).toBe(template);
      expect(TEMPLATE_COVERS[template], template).toBeTruthy();
      expect(DESIGN_FOR[template].length, template).toBeGreaterThan(0);

      for (const part of LOOK_PARTS) {
        expect((LOOK_CHOICES[part] as readonly string[]).includes(DESIGN_RECIPES[template][part]), `${template}.${part}`).toBe(true);
      }
    }
  });

  it("every design's own colors are readable", () => {
    for (const template of MENU_TEMPLATES) {
      const preset = TEMPLATE_PRESETS[template];

      expect(checkPalette(preset.colors, preset.colorCount), template).toEqual([]);
    }
  });
});

describe("swapping the design's parts", () => {
  it("the owner's swaps sit on top of the recipe", () => {
    const branding = { ...createDefaultBranding("fine"), look: { card: "grid" as const, pattern: "dots" as const } };
    const look = resolveLook(branding);

    expect(look.card).toBe("grid");
    expect(look.pattern).toBe("dots");
    expect(look.hero).toBe("minimal");
    expect(printStyleOf(branding)).toBe("luxe");
    expect(printStyleOf({ ...branding, look: { print: "trifold" } })).toBe("trifold");
  });

  it("only floating plates ask for cut-out photos", () => {
    const branding = createDefaultBranding("editorial");

    expect(needsCutouts(branding)).toBe(false);
    expect(needsCutouts({ ...branding, look: { card: "float" } })).toBe(true);
  });

  it("corners and spacing reach the menu's CSS", () => {
    const sharp = brandingCssVars({ ...createDefaultBranding("burger"), look: { corners: "sharp", density: "compact" } }, "digital");

    expect(sharp["--mr-r"]).toBe("4px");
    expect(sharp["--mr-gap"]).toBe("0.5rem");
    expect(brandingCssVars(createDefaultBranding("burger"), "digital")["--mr-r-btn"]).toBe("999px");
  });

  it("swaps travel through the wire; unknown values are dropped", () => {
    const branding = { ...createDefaultBranding("grill"), look: { hero: "mosaic" as const, edge: "torn" as const } };
    const dto = { ...(toBrandingBody(branding) as unknown as MenuBrandingVersionDto), version: 1, status: "draft" as const, logo_url: null, logo_dark_url: null, cover_url: null, updated_at: "", updated_by_name: null, published_at: null, published_by_name: null };

    expect(mapBranding(dto).look).toEqual({ hero: "mosaic", edge: "torn" });
    expect(mapBranding({ ...dto, look: { hero: "laser", card: "text", colour: "red" } as never }).look).toEqual({ card: "text" });
  });

  it("switching design starts from its own parts", () => {
    const branding = { ...createDefaultBranding("burger"), look: { card: "text" as const } };

    expect(applyTemplate(branding, "pizza").look).toEqual({});
  });
});
