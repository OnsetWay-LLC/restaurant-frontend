import {
  useId,
  type CSSProperties,
} from "react";

export interface OnsetwayWordmarkProps {
  className?: string;

  style?: CSSProperties;

  productLabel?: string;
}

export function OnsetwayWordmark({
  className,
  style,
  productLabel = "Restaurant",
}: OnsetwayWordmarkProps) {
  const rawId =
    useId();

  const id =
    rawId.replace(
      /:/g,
      "",
    );

  const gradientId =
    `${id}-wordmark`;

  return (
    <svg
      viewBox="0 0 320 170"
      className={
        className
      }
      style={style}
      role="img"
      aria-label={
        `Onsetway ${productLabel}`
      }
    >
      <defs>
        <linearGradient
          id={
            gradientId
          }
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop
            offset="0%"
            stopColor="var(--brand-logo-highlight)"
          />
          <stop
            offset="42%"
            stopColor="var(--brand-logo-primary)"
          />
          <stop
            offset="100%"
            stopColor="var(--brand-logo-deep)"
          />
        </linearGradient>
      </defs>

      {/* ==================================
          OW
         ================================== */}
            <text
            x="160"
            y="86"
            textAnchor="middle"
            fill={`url(#${gradientId})`}
            fontFamily='"Molle", cursive'
            fontSize="86"
            fontWeight="400"
            fontStyle="italic"
            letterSpacing="-4"
            >
            OW
            </text>

      {/* ==================================
          ONSET WAY
         ================================== */}
     <text
  x="160"
  y="127"
  textAnchor="middle"
  fill="var(--brand-logo-primary)"
  fontFamily="
    Inter,
    ui-sans-serif,
    system-ui,
    sans-serif
  "
  fontSize="26"
  fontWeight="600"
  letterSpacing="6"
>
  ONSET WAY
</text>

      {/* ==================================
          PRODUCT
         ================================== */}
     <text
  x="160"
  y="153"
  textAnchor="middle"
  fill="var(--brand-logo-secondary)"
  fontFamily="
    Inter,
    ui-sans-serif,
    system-ui,
    sans-serif
  "
  fontSize="18"
  fontWeight="600"
  letterSpacing="3.4"
>
  {productLabel.toUpperCase()}
</text>
    </svg>
  );
}