import {
  useMemo,
} from "react";

import {
  qrPath,
} from "./qr";

/*
 * ==========================================
 * QR ON THE PRINTED MENU
 * ==========================================
 *
 * Drawn as one SVG path (sharp at any print
 * size, no canvas, no network). Always black
 * on white whatever the theme: phone cameras
 * read that best. Medium error correction:
 * still scans with a coffee ring on it.
 */
export interface QrCodeProps {
  value: string;
  className?: string;
  label: string;
}

export function QrCode({ value, className, label }: QrCodeProps) {
  const { size, path } = useMemo(() => qrPath(value), [value]);
  const quiet = 2;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-quiet} ${-quiet} ${size + quiet * 2} ${size + quiet * 2}`}
      className={className}
      shapeRendering="crispEdges"
    >
      <rect x={-quiet} y={-quiet} width={size + quiet * 2} height={size + quiet * 2} fill="#FFFFFF" />
      <path d={path} fill="#111111" />
    </svg>
  );
}
