import type {
  PaletteRole,
} from "../branding/branding.types";

import {
  hexToOklch,
  oklchToHex,
  rgbToHex,
} from "./color";

/*
 * ==========================================
 * "TAKE THE COLORS FROM MY LOGO"
 * ==========================================
 *
 * The logo is shrunk to ~64 px, its pixels
 * grouped into 4096 buckets (16 levels per
 * channel), and the busiest buckets that
 * differ enough from each other are kept.
 * Transparent pixels and the white / black
 * the logo sits on don't count.
 */

export interface ExtractOptions {
  max?: number;

  /*
   * Minimum OKLCH distance between two kept
   * colors (≈ "clearly different").
   */
  distinct?: number;
}

const distance = (a: string, b: string) => {
  const x = hexToOklch(a);
  const y = hexToOklch(b);
  const ax = x.c * Math.cos((x.h * Math.PI) / 180);
  const bx = x.c * Math.sin((x.h * Math.PI) / 180);
  const ay = y.c * Math.cos((y.h * Math.PI) / 180);
  const by = y.c * Math.sin((y.h * Math.PI) / 180);

  return Math.sqrt((x.l - y.l) ** 2 + (ax - ay) ** 2 + (bx - by) ** 2);
};

/*
 * RGBA bytes (canvas ImageData.data) → up to
 * `max` hex colors, most present first.
 */
export function extractPalette(pixels: Uint8ClampedArray, { max = 5, distinct = 0.12 }: ExtractOptions = {}): string[] {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();

  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const r = pixels[index];
    const g = pixels[index + 1];
    const b = pixels[index + 2];
    const a = pixels[index + 3];

    if (a < 128) {
      continue;
    }

    const high = Math.max(r, g, b);
    const low = Math.min(r, g, b);

    /*
     * Paper white and ink black are the
     * logo's canvas, not its colors.
     */
    if ((low > 238 && high - low < 12) || high < 18) {
      continue;
    }

    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };

    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }

  const total = [...buckets.values()].reduce((sum, bucket) => sum + bucket.count, 0);

  /*
   * Under 2 % of the logo is the soft edge
   * between two colors (anti-aliasing), not a
   * color of its own.
   */
  const ranked = [...buckets.values()]
    .filter((bucket) => bucket.count >= total * 0.02)
    .sort((x, y) => y.count - x.count)
    .map((bucket) => rgbToHex({ r: bucket.r / bucket.count, g: bucket.g / bucket.count, b: bucket.b / bucket.count }));

  const kept: string[] = [];

  for (const color of ranked) {
    if (kept.every((other) => distance(color, other) >= distinct)) {
      kept.push(color);
    }

    if (kept.length >= max) {
      break;
    }
  }

  return kept;
}

/*
 * A starting palette from the logo's colors
 * (most present first): of the main three,
 * the most colorful leads (primary); the
 * next most present one that differs is the
 * accent (a one-colour logo gets a matching
 * accent across the colour wheel); the page
 * is a very light (or very dark) wash of the
 * primary so the logo sits on it well.
 */
export function paletteFromLogo(colors: readonly string[], darkPage = false): Partial<Record<PaletteRole, string>> {
  if (!colors.length) {
    return {};
  }

  const primary = [...colors.slice(0, 3)].sort((x, y) => hexToOklch(y).c - hexToOklch(x).c)[0];
  const lead = hexToOklch(primary);
  const hue = lead.h;
  const accent = colors.find((color) => color !== primary && distance(color, primary) >= 0.15) ?? oklchToHex({ l: 0.74, c: Math.max(0.1, lead.c * 0.85), h: (hue + 150) % 360 });

  return {
    primary,
    accent,
    background: darkPage ? oklchToHex({ l: 0.18, c: 0.015, h: hue }) : oklchToHex({ l: 0.975, c: 0.012, h: hue }),
    surface: darkPage ? oklchToHex({ l: 0.23, c: 0.018, h: hue }) : "#FFFFFF",
    text: darkPage ? oklchToHex({ l: 0.95, c: 0.012, h: hue }) : oklchToHex({ l: 0.23, c: 0.02, h: hue }),
  };
}

/*
 * Browser only: read a picked file / URL into
 * small RGBA pixels.
 */
export async function readImagePixels(source: Blob | string, size = 64): Promise<Uint8ClampedArray> {
  const blob = typeof source === "string" ? await (await fetch(source)).blob() : source;
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });

  if (!context) {
    bitmap.close();

    return new Uint8ClampedArray();
  }

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return context.getImageData(0, 0, width, height).data;
}
