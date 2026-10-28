import type {
  CSSProperties,
} from "react";

import type {
  LogoPlacement,
} from "../branding/branding.types";

/*
 * ==========================================
 * WHERE THE LOGO SITS, HOW BIG
 * ==========================================
 *
 * "auto" keeps what the design draws; any
 * other choice replaces the design's layout
 * of the logo + name block (and lines up the
 * welcome line with it).
 */
export interface BrandLayout {
  /*
   * The block's own layout, or null to keep
   * the design's.
   */
  className: string | null;

  /*
   * The wide logo's box, or null to keep the
   * design's.
   */
  logoStyle: CSSProperties | null;

  /*
   * A wide logo, no round frame.
   */
  wide: boolean;
}

/*
 * The banner logo's height before scaling.
 */
const BANNER = { px: 84, mm: 20 } as const;

export function brandLayout(placement: LogoPlacement, unit: "px" | "mm"): BrandLayout {
  const wide = placement === "banner";
  const gap = unit === "px" ? "gap-3" : "gap-[3mm]";

  const className =
    placement === "center" || placement === "banner"
      ? `flex w-full flex-col items-center text-center ${gap}`
      : placement === "start"
        ? `flex w-full items-center text-start ${gap}`
        : null;

  const logoStyle: CSSProperties | null = wide ? { width: "100%", maxWidth: `${BANNER[unit] * 3.4}${unit}`, height: `${BANNER[unit]}${unit}` } : null;

  return { className, logoStyle, wide };
}

/*
 * The owner's size for the logo box: CSS
 * zoom scales the box and keeps the layout
 * around it right (name, tagline move with it).
 */
export function logoZoom(scale: number): CSSProperties | undefined {
  return scale === 1 ? undefined : ({ zoom: scale } as CSSProperties);
}

/*
 * The welcome line follows the logo's side.
 */
export function heroAlign(placement: LogoPlacement): CSSProperties | undefined {
  if (placement === "center" || placement === "banner") {
    return { textAlign: "center", marginInline: "auto" };
  }

  return placement === "start" ? { textAlign: "start" } : undefined;
}
