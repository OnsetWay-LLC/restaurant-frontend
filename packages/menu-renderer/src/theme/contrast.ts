import {
  contrastRatio,
  hexToOklch,
  oklchToHex,
  relativeLuminance,
} from "./color";

/*
 * ==========================================
 * READABILITY (WCAG 2.1)
 * ==========================================
 *
 * 4.5 : 1  body text (prices, descriptions)
 * 3   : 1  large titles, buttons, icons
 * 1.5 : 1  a filled shape still stands out
 *          from the page (not text)
 */
export const CONTRAST_TEXT = 4.5;

export const CONTRAST_LARGE = 3;

export const CONTRAST_VISIBLE = 1.5;

/*
 * The nearest color to `fg` (same hue, same
 * chroma as far as possible) that reads on
 * `bg` at `min`: it moves away from the
 * background's lightness until it passes.
 */
export function ensureContrast(fg: string, bg: string, min = CONTRAST_TEXT): string {
  if (contrastRatio(fg, bg) >= min) {
    return fg;
  }

  const color = hexToOklch(fg);
  const darker = relativeLuminance(bg) > 0.18;

  let low = darker ? 0 : color.l;
  let high = darker ? color.l : 1;
  let best = darker ? "#000000" : "#FFFFFF";

  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    const candidate = oklchToHex({ ...color, l: middle });

    if (contrastRatio(candidate, bg) >= min) {
      best = candidate;

      if (darker) {
        low = middle;
      } else {
        high = middle;
      }
    } else if (darker) {
      high = middle;
    } else {
      low = middle;
    }
  }

  return contrastRatio(best, bg) >= min ? best : darker ? "#000000" : "#FFFFFF";
}

/*
 * White or near-black text on a filled
 * button, whichever reads better.
 */
export function readableOn(bg: string, dark = "#141414", light = "#FFFFFF"): string {
  return contrastRatio(light, bg) >= contrastRatio(dark, bg) ? light : dark;
}

/*
 * Several readable colors for the owner to
 * choose from (never applied for them): the
 * nearest one in the same hue, then the same
 * idea in neighbouring hues and a calm,
 * less saturated one. All pass `min` on `bg`.
 */
export function readableOptions(fg: string, bg: string, min = CONTRAST_TEXT, count = 5): string[] {
  const color = hexToOklch(fg);
  const tint = Math.max(color.c, 0.12);
  const turn = (by: number) => (((color.h + by) % 360) + 360) % 360;
  const seeds = [
    ensureContrast(fg, bg, min),
    ensureContrast(fg, bg, min * 1.7),
    ...[40, -40, 90, -90].map((by) => ensureContrast(oklchToHex({ ...color, c: tint, h: turn(by) }), bg, min)),
    ensureContrast(oklchToHex({ ...color, c: 0.012 }), bg, min),
  ];
  const picks: string[] = [];

  for (const candidate of seeds) {
    const near = picks.some((pick) => distance(pick, candidate) < 0.035);

    if (!near && contrastRatio(candidate, bg) >= min) {
      picks.push(candidate);
    }

    if (picks.length >= count) {
      break;
    }
  }

  return picks;
}

/*
 * How different two colors look (OKLab).
 */
function distance(a: string, b: string): number {
  const x = hexToOklch(a);
  const y = hexToOklch(b);
  const ax = x.c * Math.cos((x.h * Math.PI) / 180);
  const ay = x.c * Math.sin((x.h * Math.PI) / 180);
  const bx = y.c * Math.cos((y.h * Math.PI) / 180);
  const by = y.c * Math.sin((y.h * Math.PI) / 180);

  return Math.hypot(x.l - y.l, ax - bx, ay - by);
}
