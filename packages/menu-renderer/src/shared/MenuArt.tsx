import type {
  SampleArt,
} from "../menu/sample-menu";

/*
 * ==========================================
 * DRAWINGS FOR THE SAMPLE MENU
 * ==========================================
 *
 * Until the owner adds items with photos, the
 * preview shows flat drawings painted in the
 * owner's own colors, so the template can be
 * judged without stock photos. A real item
 * without a photo gets its initial instead
 * (MenuMonogram).
 */

const P = "var(--mr-primary)";
const A = "var(--mr-accent)";
const S = "var(--mr-primary-soft)";
const W = "var(--mr-surface)";
const T = "var(--mr-text)";

function Coffee() {
  return (
    <>
      <ellipse cx="50" cy="74" rx="30" ry="6" fill={T} opacity="0.12" />
      <path d="M26 44h44v10c0 12-10 20-22 20s-22-8-22-20z" fill={W} stroke={P} strokeWidth="3" />
      <path d="M70 48h4a8 8 0 0 1 0 16h-6" fill="none" stroke={P} strokeWidth="3" />
      <ellipse cx="48" cy="45" rx="20" ry="4" fill={A} />
      <path d="M40 34c-3-4 3-6 0-11M50 34c-3-4 3-6 0-11M60 34c-3-4 3-6 0-11" fill="none" stroke={A} strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
    </>
  );
}

function ColdDrink() {
  return (
    <>
      <ellipse cx="50" cy="82" rx="18" ry="4" fill={T} opacity="0.12" />
      <path d="M34 30h32l-4 50H38z" fill={W} stroke={P} strokeWidth="3" strokeLinejoin="round" />
      <path d="M36 46h28l-3 34H39z" fill={A} opacity="0.85" />
      <rect x="40" y="50" width="8" height="8" rx="2" fill={W} opacity="0.8" transform="rotate(12 44 54)" />
      <rect x="51" y="58" width="8" height="8" rx="2" fill={W} opacity="0.8" transform="rotate(-10 55 62)" />
      <path d="M56 30l8-16h6" fill="none" stroke={P} strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

function Burger() {
  return (
    <>
      <ellipse cx="50" cy="80" rx="32" ry="5" fill={T} opacity="0.12" />
      <path d="M20 46c0-14 13-22 30-22s30 8 30 22z" fill={A} />
      <circle cx="38" cy="34" r="1.6" fill={W} />
      <circle cx="50" cy="30" r="1.6" fill={W} />
      <circle cx="62" cy="35" r="1.6" fill={W} />
      <path d="M18 50c6-4 10 4 16 0s10 4 16 0 10 4 16 0 10 4 16 0" fill="none" stroke={P} strokeWidth="4" strokeLinecap="round" />
      <path d="M22 54h56l-6 6H28z" fill="#F2C14E" />
      <rect x="20" y="58" width="60" height="9" rx="4.5" fill={T} opacity="0.75" />
      <path d="M22 68h56c0 6-6 9-12 9H34c-6 0-12-3-12-9z" fill={A} />
    </>
  );
}

function Salad() {
  return (
    <>
      <ellipse cx="50" cy="82" rx="30" ry="5" fill={T} opacity="0.12" />
      <circle cx="38" cy="46" r="10" fill={P} opacity="0.9" />
      <circle cx="52" cy="40" r="11" fill={P} />
      <circle cx="64" cy="47" r="9" fill={P} opacity="0.8" />
      <circle cx="46" cy="50" r="5" fill="#E04F3F" />
      <circle cx="60" cy="52" r="4" fill="#F2C14E" />
      <path d="M18 52h64c0 16-14 26-32 26S18 68 18 52z" fill={W} stroke={A} strokeWidth="3" />
    </>
  );
}

function Dessert() {
  return (
    <>
      <ellipse cx="50" cy="80" rx="30" ry="5" fill={T} opacity="0.12" />
      <path d="M22 50l50-18v42H22z" fill={A} />
      <path d="M22 50l50-18v8L22 58z" fill={W} />
      <path d="M22 64h50" stroke={W} strokeWidth="3" />
      <path d="M72 32v42" stroke={T} strokeOpacity="0.15" strokeWidth="2" />
      <circle cx="58" cy="30" r="6" fill="#D62828" />
      <path d="M58 24c1-4 4-6 7-6" fill="none" stroke={P} strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

function Combo() {
  return (
    <>
      <ellipse cx="50" cy="82" rx="36" ry="5" fill={T} opacity="0.12" />
      <g transform="translate(-10 6) scale(0.8)">
        <Burger />
      </g>
      <path d="M60 46h22l-3 34H63z" fill="#D62828" />
      {[63, 67, 71, 75, 79].map((x, i) => (
        <rect key={x} x={x - 1.5} y={34 + (i % 2) * 4} width="3.4" height="16" rx="1.5" fill="#F2C14E" />
      ))}
      <path d="M60 46h22v6H60z" fill={W} opacity="0.35" />
    </>
  );
}

const DRAWINGS: Record<SampleArt, () => React.JSX.Element> = {
  coffee: Coffee,
  "cold-drink": ColdDrink,
  burger: Burger,
  salad: Salad,
  dessert: Dessert,
  combo: Combo,
};

export interface MenuArtProps {
  art: SampleArt;
  className?: string;

  /*
   * Soft round backdrop (cards); off for
   * full-bleed photo slots.
   */
  backdrop?: boolean;
}

export function MenuArt({ art, className, backdrop = true }: MenuArtProps) {
  const Drawing = DRAWINGS[art];

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {backdrop && <rect width="100" height="100" fill={S} />}
      <Drawing />
    </svg>
  );
}

export function MenuMonogram({ name, className }: { name: string; className?: string }) {
  const letter = Array.from(name.trim())[0] ?? "•";

  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center bg-(--mr-primary-soft) font-bold text-(--mr-primary-text) ${className ?? ""}`}
      style={{ fontFamily: "var(--mr-font-heading)" }}
    >
      <span className="text-[2.2em] leading-none">{letter}</span>
    </div>
  );
}
