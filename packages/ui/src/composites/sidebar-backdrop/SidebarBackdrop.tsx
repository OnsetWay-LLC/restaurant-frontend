import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * SIDEBAR BACKDROP
 * ==========================================
 *
 * Decorative layer behind a dark sidebar:
 *
 * - warm glow at the top (behind the logo)
 * - thin flowing wave lines lower down
 * - a soft glow at the bottom
 *
 * Colors come from design tokens
 * (--color-sidebar-glow / -wave). The waves
 * drift very slowly and stop for users who
 * prefer reduced motion. Mirrored in RTL.
 *
 * Place as the first child of a `relative`
 * container; content above it needs
 * `relative` (or z-index) to sit on top.
 */
export interface SidebarBackdropProps {
  className?: string;
}

const WAVES = [
  "M-40 120 C 60 60, 160 170, 260 110 S 420 60, 520 130",
  "M-40 170 C 70 110, 170 220, 270 160 S 430 110, 520 180",
  "M-40 225 C 80 165, 180 270, 280 215 S 440 165, 520 235",
  "M-40 285 C 90 225, 190 330, 290 275 S 450 225, 520 295",
];

export function SidebarBackdrop({
  className,
}: SidebarBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        className,
      )}
    >
      {/* Top glow */}
      <div
        className="absolute -top-24 start-1/2 size-72 -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
        style={{
          background:
            "radial-gradient(circle, var(--color-sidebar-glow), transparent 70%)",
        }}
      />

      {/* Waves */}
      <svg
        viewBox="0 0 480 360"
        preserveAspectRatio="none"
        className="
          absolute
          inset-x-0
          bottom-[8%]
          h-[45%]
          w-[160%]
          animate-wave-drift
          motion-reduce:animate-none
          rtl:-scale-x-100
        "
      >
        {WAVES.map((d, index) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="var(--color-sidebar-wave)"
            strokeWidth={1}
            strokeOpacity={1 - index * 0.2}
          />
        ))}
      </svg>

      {/* Bottom glow */}
      <div
        className="absolute -bottom-28 -start-16 size-72 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, var(--color-sidebar-glow), transparent 70%)",
          opacity: 0.7,
        }}
      />
    </div>
  );
}
