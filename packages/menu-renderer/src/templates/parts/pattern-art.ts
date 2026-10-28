import type {
  PatternStyle,
} from "../../branding/branding.types";

/*
 * ==========================================
 * BACKGROUND PATTERNS (as masks)
 * ==========================================
 *
 * Each tile is a small SVG used as a CSS mask
 * over a layer painted with the menu's color,
 * so the pattern always follows the owner's
 * palette.
 */
const svg = (width: number, height: number, body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}' viewBox='0 0 ${width} ${height}'>${body}</svg>`)}")`;

const stroke = "fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'";

/*
 * Line drawings of food (burger, fries, cup,
 * pizza slice, leaf, chili), like the
 * doodle walls of burger and street-food
 * places.
 */
const DOODLES = svg(
  180,
  180,
  `<g ${stroke}>` +
    // burger
    "<path d='M14 40 Q14 20 40 20 Q66 20 66 40 Z'/><path d='M12 48 H68'/><path d='M14 56 Q40 62 66 56'/><path d='M16 64 H64 Q64 72 56 72 H24 Q16 72 16 64Z'/>" +
    // fries
    "<path d='M112 30 L118 64 H146 L152 30 Z'/><path d='M120 30 V12 M128 30 V8 M136 30 V10 M144 30 V14'/>" +
    // cup with steam
    "<path d='M24 120 H60 L56 160 H28 Z'/><path d='M60 128 Q74 128 72 140 Q70 150 58 148'/><path d='M34 110 Q30 102 36 96 M46 110 Q42 102 48 96'/>" +
    // pizza slice
    "<path d='M104 104 L160 112 L128 166 Z'/><circle cx='124' cy='120' r='4'/><circle cx='138' cy='134' r='4'/><circle cx='128' cy='148' r='3'/>" +
    // leaf
    "<path d='M86 92 Q100 76 116 86 Q102 104 86 92 Z'/><path d='M86 92 L112 84'/>" +
    // chili
    "<path d='M80 168 Q92 150 104 160 Q96 176 80 168 Z'/>" +
    "</g>",
);

const DOTS = svg(22, 22, "<circle cx='3' cy='3' r='2'/><circle cx='14' cy='14' r='2'/>");

/*
 * An eight-pointed star lattice, the classic
 * Levantine / Moroccan tile.
 */
const ARABESQUE = svg(
  64,
  64,
  `<g ${stroke.replace("stroke-width='3'", "stroke-width='1.6'")}>` +
    "<rect x='18' y='18' width='28' height='28'/><rect x='18' y='18' width='28' height='28' transform='rotate(45 32 32)'/>" +
    "<circle cx='32' cy='32' r='6'/><path d='M0 0 L10 10 M64 0 L54 10 M0 64 L10 54 M64 64 L54 54'/>" +
    "</g>",
);

/*
 * Fine film grain (dark designs).
 */
const GRAIN = svg(
  160,
  160,
  "<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/>" +
    "<feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.9 0 0 0 -0.25'/></filter><rect width='160' height='160' filter='url(#n)'/>",
);

export interface PatternArt {
  image: string;
  size: string;
  color: string;
  opacity: number;
}

export const PATTERNS: Record<Exclude<PatternStyle, "none">, PatternArt> = {
  doodles: { image: DOODLES, size: "180px", color: "var(--mr-primary)", opacity: 0.08 },
  dots: { image: DOTS, size: "22px", color: "var(--mr-primary)", opacity: 0.09 },
  arabesque: { image: ARABESQUE, size: "64px", color: "var(--mr-accent)", opacity: 0.13 },
  grain: { image: GRAIN, size: "160px", color: "var(--mr-text)", opacity: 0.12 },
};
