import {
  useId,
  type CSSProperties,
} from "react";

import "./northwell-font.css";
/*
 * ==========================================
 * ONSETWAY WORDMARK
 * ==========================================
 *
 *          OW            ← script monogram (vector path)
 *      O N S E T  W A Y
 *     R E S T A U R A N T
 *
 * Drawn on the same grid as BrandSphere:
 * viewBox height 100 = sphere diameter, so a
 * wordmark rendered at the sphere's height
 * keeps the exact brand proportions
 * (measured from the reference lockup):
 *
 *   "OW" height        0.36 D
 *   OW → ONSET gap     0.115 D
 *   "ONSET WAY" caps   0.095 D, width 1.04 D
 *   "RESTAURANT" caps  0.06 D, same width
 *
 * "OW" is the Licorice script (SIL OFL 1.1,
 * The Licorice Project Authors) converted to
 * an SVG path and slightly condensed to the
 * reference proportions — no web-font
 * download, identical offline and in every
 * app.
 *
 * Colors: --brand-logo-* design tokens. The
 * gradient starts at "secondary" (not the pale
 * "highlight") so the text keeps contrast on
 * light backgrounds.
 */
export const WORDMARK_ASPECT_RATIO =
  104 / 100;



export interface OnsetwayWordmarkProps {
  className?: string;

  style?: CSSProperties;
}

export function OnsetwayWordmark({
  className,
  style,
}: OnsetwayWordmarkProps) {
  const gradientId =
    `${useId().replace(/:/g, "")}-wordmark`;

  return (
    <svg
      viewBox="0 0 104 100"
      className={className}
      style={{
        overflow: "visible",
        ...style,
      }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="17.75"
          x2="104"
          y2="86.25"
        >
          <stop offset="0%" stopColor="var(--brand-logo-secondary)" />
          <stop offset="45%" stopColor="var(--brand-logo-primary)" />
          <stop offset="100%" stopColor="var(--brand-logo-deep)" />
        </linearGradient>
      </defs>

      {/* OW */}
      <text
        x="24.46"
        y="49.6"

        textLength="55.08"
        lengthAdjust="spacingAndGlyphs"

        fill={`url(#${gradientId})`}

        fontFamily="Northwell"
        fontSize="50.1"
        fontWeight="400"
        fontStyle="normal"
      >
        OW
      </text>
      {/* ONSET WAY */}
      
      <text
        x="0"
        y="80.75"
        textLength="104"
        lengthAdjust="spacing"
        fill={`url(#${gradientId})`}
        fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
        fontSize="17.07"
        fontWeight="500"
      >
        ONSET WAY
      </text>

      {/* RESTAURANT — fixed product line */}
      {/* <text
        x="0"
        y="87.25"
        textLength="104"
        lengthAdjust="spacing"
        fill="var(--brand-logo-secondary)"
        fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
        fontSize="10.25"
        fontWeight="600"
      >
        RESTAURANT
      </text> */}
    </svg>
  );
}
