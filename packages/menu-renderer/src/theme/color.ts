/*
 * ==========================================
 * COLOR MATH
 * ==========================================
 *
 * Small and dependency-free: hex ↔ RGB ↔
 * OKLCH, WCAG contrast. OKLCH is used to make
 * lighter / darker versions of a color that
 * still look like the same color to the eye
 * (HSL makes yellows muddy and blues purple).
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHexColor(value: string): boolean {
  return HEX.test(value.trim());
}

/*
 * "#abc", "abc", "#AABBCC" → "#AABBCC";
 * anything else → null.
 */
export function normalizeHex(value: string): string | null {
  const match = HEX.exec(value.trim());

  if (!match) {
    return null;
  }

  const digits = match[1].length === 3
    ? match[1].split("").map((d) => d + d).join("")
    : match[1];

  return `#${digits.toUpperCase()}`;
}

export function hexToRgb(hex: string): Rgb {
  const normal = normalizeHex(hex) ?? "#000000";

  return {
    r: parseInt(normal.slice(1, 3), 16),
    g: parseInt(normal.slice(3, 5), 16),
    b: parseInt(normal.slice(5, 7), 16),
  };
}

const clampByte = (value: number) => Math.min(255, Math.max(0, Math.round(value)));

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((v) => clampByte(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/* ---------- sRGB ↔ linear ---------- */

const toLinear = (channel: number) => {
  const c = channel / 255;

  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const fromLinear = (value: number) => {
  const v = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;

  return v * 255;
};

/* ---------- WCAG 2.1 ---------- */

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/*
 * 1 (same) … 21 (black on white).
 */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);

  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function isDark(hex: string): boolean {
  return relativeLuminance(hex) < 0.18;
}

/* ---------- OKLCH (Björn Ottosson) ---------- */

export function hexToOklch(hex: string): Oklch {
  const { r, g, b } = hexToRgb(hex);
  const lr = toLinear(r);
  const lg = toLinear(g);
  const lb = toLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const c = Math.sqrt(A * A + B * B);
  const h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;

  return { l: L, c, h };
}

function oklchToLinear({ l: L, c, h }: Oklch): [number, number, number] {
  const A = c * Math.cos((h * Math.PI) / 180);
  const B = c * Math.sin((h * Math.PI) / 180);

  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb: [number, number, number]) => rgb.every((v) => v >= -0.0001 && v <= 1.0001);

/*
 * Out-of-screen colors keep their lightness
 * and hue; only the chroma comes down until
 * the color can be shown.
 */
export function oklchToHex(color: Oklch): string {
  let c = color.c;
  let linear = oklchToLinear({ ...color, c });

  while (!inGamut(linear) && c > 0.0005) {
    c *= 0.95;
    linear = oklchToLinear({ ...color, c });
  }

  const [r, g, b] = linear.map((v) => fromLinear(Math.min(1, Math.max(0, v))));

  return rgbToHex({ r, g, b });
}

/*
 * Same color, another lightness (0…1).
 */
export function withLightness(hex: string, lightness: number): string {
  return oklchToHex({ ...hexToOklch(hex), l: Math.min(1, Math.max(0, lightness)) });
}

/*
 * Straight sRGB mix, t = share of `b`.
 */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);

  return rgbToHex({
    r: x.r + (y.r - x.r) * t,
    g: x.g + (y.g - x.g) * t,
    b: x.b + (y.b - x.b) * t,
  });
}
