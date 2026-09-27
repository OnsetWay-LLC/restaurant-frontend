import type {
  CSSProperties,
} from "react";

import {
  BrandSphere,
} from "./BrandSphere";

import {
  OnsetwayWordmark,
  WORDMARK_ASPECT_RATIO,
} from "./OnsetwayWordmark";

/*
 * ==========================================
 * ONSETWAY BRAND LOCKUP
 * ==========================================
 *
 *   ( sphere )  gap  OW / ONSET WAY / RESTAURANT
 *
 * One size drives everything, so the lockup
 * is identical on every screen:
 *
 *   sphere diameter  = size
 *   gap              = 0.24 × size
 *   wordmark height  = size  (width 1.04 × size)
 *
 * Ratios measured from the reference brand
 * lockup.
 */
const GAP_RATIO = 0.24;

export interface OnsetwayBrandProps {
  /*
   * Visible sphere diameter (any CSS length,
   * e.g. "4rem" or a clamp()).
   */
  size?: string;

  /*
   * 3D sphere rotation (still for users who
   * prefer reduced motion).
   */
  animated?: boolean;

  className?: string;

  style?: CSSProperties;
}

export function OnsetwayBrand({
  size = "clamp(4rem, 9vw, 6rem)",
  animated = true,
  className,
  style,
}: OnsetwayBrandProps) {
  return (
    <div
      className={className}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: `calc(${size} * ${GAP_RATIO})`,
        ...style,
      }}
      role="img"
      aria-label="Onsetway Restaurant"
      /*
       * A logo is never mirrored: keep mark +
       * wordmark order identical in Arabic
       * (RTL) and every LTR language.
       */
      dir="ltr"
    >
      <BrandSphere
        decorative
        animated={animated}
        style={{
          width: size,
          height: size,
          flex: "0 0 auto",
        }}
      />

      <OnsetwayWordmark
        style={{
          height: size,
          width: `calc(${size} * ${WORDMARK_ASPECT_RATIO})`,
          flex: "0 0 auto",
        }}
      />
    </div>
  );
}
