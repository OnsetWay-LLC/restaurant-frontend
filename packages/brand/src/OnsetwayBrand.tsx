import type {
  CSSProperties,
} from "react";

import {
  BrandSphere,
} from "./BrandSphere";

import {
  OnsetwayWordmark,
} from "./OnsetwayWordmark";

export interface OnsetwayBrandProps {
  className?: string;

  style?: CSSProperties;

  productLabel?: string;

  animatedMark?: boolean;

  sphereSize?: string;

  wordmarkWidth?: string;

  gap?: string;

  wordmarkOffset?: string;
}

export function OnsetwayBrand({
  className,
  style,

  productLabel =
    "Restaurant",

  animatedMark =
    false,

  sphereSize =
    "clamp(5.5rem, 12vw, 10.5rem)",

  wordmarkWidth =
    "clamp(9rem, 18vw, 18rem)",

  gap =
    "0rem",

  wordmarkOffset =
    "-1.27rem",
}: OnsetwayBrandProps) {
  return (
    <div
      className={
        className
      }
      style={{
        display:
          "flex",

        width:
          "100%",

        minWidth:
          0,

        alignItems:
          "center",

        justifyContent:
          "center",

        gap,

        ...style,
      }}
      role="img"
      aria-label={
        `Onsetway ${productLabel}`
      }
      /*
       * A logo is never mirrored: keep mark +
       * wordmark order identical in Arabic
       * (RTL) and every LTR language.
       */
      dir="ltr"
    >
      {/* Geometric mark */}
      <BrandSphere
        decorative
        animated={
          animatedMark
        }
        style={{
          width:
            sphereSize,

          height:
            sphereSize,

          flex:
            "0 0 auto",
        }}
      />

      {/* Wordmark */}
      <OnsetwayWordmark
        productLabel={
          productLabel
        }
        style={{
          width:
            wordmarkWidth,

          height:
            "auto",

          minWidth:
            0,

          flex:
            "0 1 auto",

          marginInlineStart:
            wordmarkOffset,
        }}
      />
    </div>
  );
}