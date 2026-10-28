import type {
  EdgeStyle,
  PatternStyle,
} from "../../branding/branding.types";

import {
  Swoosh,
  Torn,
  Wave,
} from "../kit";

import {
  PATTERNS,
} from "./pattern-art";

/*
 * ==========================================
 * PATTERN BEHIND THE MENU, EDGES BETWEEN BANDS
 * ==========================================
 */
export function PatternLayer({ pattern }: { pattern: PatternStyle }) {
  if (pattern === "none") {
    return null;
  }

  const art = PATTERNS[pattern];

  return (
    <div
      aria-hidden="true"
      data-mr-pattern={pattern}
      className="pointer-events-none absolute inset-0 -z-10"
      style={{
        backgroundColor: art.color,
        opacity: art.opacity,
        maskImage: art.image,
        WebkitMaskImage: art.image,
        maskSize: art.size,
        WebkitMaskSize: art.size,
      }}
    />
  );
}

/*
 * The shape where a tinted band starts (top)
 * or ends (`flip`, bottom); `fill` is the
 * band's color.
 */
export function Edge({ edge, fill, flip = false, className = "" }: { edge: EdgeStyle; fill: string; flip?: boolean; className?: string }) {
  if (edge === "wave") {
    return <Wave fill={fill} flip={flip} className={`h-7 ${className}`} />;
  }

  if (edge === "torn") {
    return <Torn fill={fill} className={`h-4 ${flip ? "rotate-180" : ""} ${className}`} />;
  }

  if (edge === "curve") {
    return <Swoosh fill={fill} className={`h-9 ${flip ? "rotate-180" : ""} ${className}`} />;
  }

  return null;
}
