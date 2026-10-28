import { describe, expect, it } from "vitest";

import {
  contrastRatio,
  hexToOklch,
  isHexColor,
  mix,
  normalizeHex,
  oklchToHex,
  withLightness,
} from "./color";

import {
  CONTRAST_LARGE,
  CONTRAST_TEXT,
  ensureContrast,
  readableOn,
} from "./contrast";

import {
  checkPalette,
  resolveTheme,
} from "./palette";

import {
  extractPalette,
  paletteFromLogo,
} from "./extract";

import {
  PALETTE_PRESETS,
} from "./presets";

import {
  brandingCssVars,
} from "./css-vars";

import {
  createDefaultBranding,
  TEMPLATE_PRESETS,
} from "../branding/branding-defaults";

import {
  MENU_TEMPLATES,
} from "../branding/branding.types";

import type {
  PaletteRole,
} from "../branding/branding.types";

const colors = (over: Partial<Record<PaletteRole, string>> = {}): Record<PaletteRole, string> => ({
  primary: "#2F4A2B",
  accent: "#B8894D",
  background: "#F7F1E6",
  surface: "#FFFDF8",
  text: "#2A2A24",
  ...over,
});

describe("color math", () => {
  it("reads every way an owner types a hex", () => {
    expect(normalizeHex("#abc")).toBe("#AABBCC");
    expect(normalizeHex(" 2f4a2b ")).toBe("#2F4A2B");
    expect(normalizeHex("#2F4A2B")).toBe("#2F4A2B");
    expect(normalizeHex("#12345")).toBeNull();
    expect(normalizeHex("red")).toBeNull();
    expect(isHexColor("#fff")).toBe(true);
  });

  it("measures contrast like WCAG", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("goes to OKLCH and back without drifting", () => {
    for (const hex of ["#2F4A2B", "#F5A524", "#16110D", "#0E6E7E", "#FFFFFF", "#000000"]) {
      const back = oklchToHex(hexToOklch(hex));

      expect(contrastRatio(back, hex)).toBeLessThan(1.02);
    }
  });

  it("changes lightness but keeps the color", () => {
    const light = withLightness("#2F4A2B", 0.9);

    expect(hexToOklch(light).l).toBeCloseTo(0.9, 1);
    expect(Math.abs(hexToOklch(light).h - hexToOklch("#2F4A2B").h)).toBeLessThan(12);
    expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  });
});

describe("readability", () => {
  it("fixes a color by the smallest change that reads", () => {
    const fixed = ensureContrast("#C9A86A", "#FFFFFF", CONTRAST_TEXT);

    expect(contrastRatio(fixed, "#FFFFFF")).toBeGreaterThanOrEqual(CONTRAST_TEXT);
    // still a gold-brown, not black
    expect(fixed).not.toBe("#000000");
    expect(Math.abs(hexToOklch(fixed).h - hexToOklch("#C9A86A").h)).toBeLessThan(15);

    // already fine → untouched
    expect(ensureContrast("#111111", "#FFFFFF")).toBe("#111111");

    // dark page → lighter
    const onDark = ensureContrast("#5A4632", "#16110D", CONTRAST_TEXT);

    expect(contrastRatio(onDark, "#16110D")).toBeGreaterThanOrEqual(CONTRAST_TEXT);
  });

  it("picks white or dark button text", () => {
    expect(readableOn("#2F4A2B")).toBe("#FFFFFF");
    expect(readableOn("#F5A524")).toBe("#141414");
  });
});

describe("theme from 2–5 colors", () => {
  it("fills what the owner didn't pick, all readable", () => {
    for (const count of [2, 3, 4, 5] as const) {
      for (const background of ["#FFFFFF", "#F7F1E6", "#16110D"]) {
        const theme = resolveTheme(colors({ background }), count);

        expect(contrastRatio(theme.muted, theme.background)).toBeGreaterThanOrEqual(CONTRAST_TEXT);
        expect(contrastRatio(theme.primaryText, theme.background)).toBeGreaterThanOrEqual(CONTRAST_LARGE);
        expect(contrastRatio(theme.accentText, theme.background)).toBeGreaterThanOrEqual(CONTRAST_LARGE);

        if (count < 4) {
          // derived text always reads
          expect(contrastRatio(theme.text, theme.background)).toBeGreaterThanOrEqual(CONTRAST_TEXT);
        }
      }
    }
  });

  it("uses only the colors inside the count", () => {
    const theme = resolveTheme(colors({ accent: "#FF0000", text: "#00FF00" }), 2);

    expect(theme.accent).not.toBe("#FF0000");
    expect(theme.text).not.toBe("#00FF00");
    expect(resolveTheme(colors({ accent: "#FF0000" }), 3).accent).toBe("#FF0000");
    expect(resolveTheme(colors(), 5).surface).toBe("#FFFDF8");
  });

  it("knows a dark page", () => {
    expect(resolveTheme(colors({ background: "#16110D" }), 2).isDark).toBe(true);
    expect(resolveTheme(colors(), 2).isDark).toBe(false);
  });
});

describe("palette checks", () => {
  it("says nothing for the ready palettes and templates", () => {
    for (const preset of PALETTE_PRESETS) {
      expect(checkPalette(preset.colors, 5), preset.id).toEqual([]);
    }

    for (const template of MENU_TEMPLATES) {
      const preset = TEMPLATE_PRESETS[template];

      expect(checkPalette(preset.colors, 5), template).toEqual([]);
    }
  });

  it("flags light text on a light page, with a fix that works", () => {
    const issues = checkPalette(colors({ text: "#D8D2C4" }), 4);
    const issue = issues.find((x) => x.kind === "text_on_background");

    expect(issue).toMatchObject({ role: "text", min: CONTRAST_TEXT });
    expect(contrastRatio(issue!.suggestion!, "#F7F1E6")).toBeGreaterThanOrEqual(CONTRAST_TEXT);

    // several readable choices for the owner, none forced
    expect(issue!.options.length).toBeGreaterThanOrEqual(3);
    expect(new Set(issue!.options).size).toBe(issue!.options.length);

    for (const option of issue!.options) {
      expect(contrastRatio(option, "#F7F1E6")).toBeGreaterThanOrEqual(CONTRAST_TEXT);
    }
  });

  it("flags a primary that vanishes on the page", () => {
    const issues = checkPalette(colors({ primary: "#F3EBDD" }), 2);

    const issue = issues.find((x) => x.kind === "primary_on_background");

    expect(issue?.role).toBe("primary");
    // the fix is clearly visible, not just over the line
    expect(contrastRatio(issue!.suggestion!, "#F7F1E6")).toBeGreaterThanOrEqual(CONTRAST_LARGE);
  });

  it("doesn't blame colors the owner didn't pick", () => {
    expect(checkPalette(colors({ text: "#F7F1E6" }), 3)).toEqual([]);
  });
});

describe("colors from a logo", () => {
  const pixels = (list: [number, number, number, number, number][]) => {
    const out: number[] = [];

    for (const [r, g, b, a, times] of list) {
      for (let i = 0; i < times; i += 1) {
        out.push(r, g, b, a);
      }
    }

    return new Uint8ClampedArray(out);
  };

  it("keeps the logo's colors, most used first, not the paper", () => {
    const found = extractPalette(
      pixels([
        [255, 255, 255, 255, 500], // white paper
        [0, 0, 0, 0, 300], // transparent
        [47, 74, 43, 255, 120], // olive
        [48, 75, 44, 255, 30], // same olive, noise
        [184, 137, 77, 255, 60], // brass
        [214, 40, 40, 255, 10], // red dot
      ]),
    );

    expect(found).toHaveLength(3);
    expect(contrastRatio(found[0], "#2F4A2B")).toBeLessThan(1.1);
    expect(contrastRatio(found[1], "#B8894D")).toBeLessThan(1.1);
  });

  it("ignores the soft edges between two colors", () => {
    const found = extractPalette(
      pixels([
        [198, 40, 40, 255, 400], // red mark
        [27, 42, 73, 255, 200], // navy name
        [231, 165, 165, 255, 6], // red→white edge
        [69, 81, 107, 255, 5], // navy→white edge
      ]),
    );

    expect(found).toHaveLength(2);
    expect(paletteFromLogo(found)).toMatchObject({ primary: found[0], accent: found[1] });
  });

  it("turns them into a starting palette", () => {
    const palette = paletteFromLogo(["#2F4A2B", "#D62828"]);

    expect(palette.primary).toBe("#D62828"); // most colorful leads
    expect(palette.accent).toBe("#2F4A2B");
    expect(contrastRatio(palette.text!, palette.background!)).toBeGreaterThanOrEqual(CONTRAST_TEXT);

    const dark = paletteFromLogo(["#C9A86A"], true);

    expect(contrastRatio(dark.text!, dark.background!)).toBeGreaterThanOrEqual(CONTRAST_TEXT);
    expect(paletteFromLogo([])).toEqual({});

    // a one-colour logo still gets its own, different accent
    const single = paletteFromLogo(["#D62828"]);

    expect(single.accent).toMatch(/^#[0-9A-F]{6}$/i);
    expect(single.accent).not.toBe(single.primary);
  });
});

describe("css variables", () => {
  it("carries the medium's fonts", () => {
    const branding = createDefaultBranding("trifold");

    branding.fonts.print.section = "playfair";

    const digital = brandingCssVars(branding, "digital");
    const print = brandingCssVars(branding, "print");

    expect(digital["--mr-font-section"]).toContain("Bebas Neue");
    expect(digital["--mr-font-section"]).toContain("Lalezar");
    expect(print["--mr-font-section"]).toContain("Playfair Display");
    expect(print["--mr-font-heading"]).toContain("Playfair Display");
    expect(digital["--mr-primary"]).toBe("#2F7A78");
    expect(digital["--mr-font-accent"]).toContain("Dancing Script");
  });
});
