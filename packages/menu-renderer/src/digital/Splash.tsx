import {
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  CSSProperties,
  ReactNode,
} from "react";

import type {
  BrandMark,
  IntroStyle,
} from "../branding/branding.types";

import {
  mediaUrl,
  prefersReducedMotion,
} from "../shared/media";

/*
 * ==========================================
 * FIRST SECONDS AFTER THE QR SCAN
 * ==========================================
 *
 * The owner picks one of seven openings (see
 * INTRO_STYLES). Each lasts about two seconds,
 * can be skipped, and is skipped for "reduce
 * motion".
 */
export interface SplashProps {
  name: string;
  tagline: string;
  logoUrl: string | null;
  mark: BrandMark;
  intro?: IntroStyle;
  mediaBase?: string;
  skipLabel: string;
  onDone: () => void;
}

/*
 * How long each opening holds before it
 * leaves, and how it leaves.
 */
const TIMING: Record<IntroStyle, { hold: number; exit: string }> = {
  ring: { hold: 1500, exit: "mr-splash-out" },
  curtain: { hold: 1250, exit: "mr-splash-curtain-out" },
  plate: { hold: 1750, exit: "mr-splash-out" },
  steam: { hold: 1900, exit: "mr-splash-out" },
  sketch: { hold: 2100, exit: "mr-splash-out" },
  burst: { hold: 1500, exit: "mr-splash-zoom-out" },
  spotlight: { hold: 1900, exit: "mr-splash-iris-out" },
  bounce: { hold: 1500, exit: "mr-splash-out" },
  spin: { hold: 1500, exit: "mr-splash-out" },
  flip: { hold: 1500, exit: "mr-splash-out" },
  zoom: { hold: 1400, exit: "mr-splash-zoom-out" },
  elastic: { hold: 1500, exit: "mr-splash-out" },
  stamp: { hold: 1500, exit: "mr-splash-out" },
  heartbeat: { hold: 1700, exit: "mr-splash-zoom-out" },
  shine: { hold: 1600, exit: "mr-splash-out" },
  typewriter: { hold: 2200, exit: "mr-splash-out" },
  letters: { hold: 1900, exit: "mr-splash-out" },
  neon: { hold: 2000, exit: "mr-splash-iris-out" },
  wipe: { hold: 1500, exit: "mr-splash-out" },
  shutter: { hold: 1500, exit: "mr-splash-out" },
  orbit: { hold: 1900, exit: "mr-splash-zoom-out" },
  liquid: { hold: 2000, exit: "mr-splash-out" },
  ripple: { hold: 1800, exit: "mr-splash-out" },
};

function Logo({ src, name, className = "" }: { src: string | null; name: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-full bg-(--mr-surface) shadow-lg ${className}`}>
      {src ? (
        <img src={src} alt="" className="size-full object-contain p-[14%]" />
      ) : (
        <span className="text-5xl font-bold text-(--mr-primary-text)" style={{ fontFamily: "var(--mr-font-brand)" }}>
          {Array.from(name.trim())[0] ?? "•"}
        </span>
      )}
    </div>
  );
}

function Words({ name, tagline, showName, delay = 550, tone = "page" }: { name: string; tagline: string; showName: boolean; delay?: number; tone?: "page" | "primary" }) {
  const onPrimary = tone === "primary";

  return (
    <div className="relative">
      {showName && (
        <h1
          className={`mr-rise text-3xl font-bold ${onPrimary ? "text-(--mr-on-primary)" : "text-(--mr-primary-text)"}`}
          style={{ fontFamily: "var(--mr-font-brand)", animationDelay: `${delay}ms` }}
        >
          {name}
        </h1>
      )}
      {tagline && (
        <p className={`mr-rise mt-1.5 text-sm ${onPrimary ? "text-(--mr-on-primary) opacity-80" : "text-(--mr-muted)"}`} style={{ animationDelay: `${delay + 200}ms` }}>
          {tagline}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------
 * THE SEVEN OPENINGS
 * ------------------------------------------ */

function Ring({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative size-36">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="47" fill="none" stroke="var(--mr-border)" strokeWidth="1" />
          <circle className="mr-draw" pathLength={1} cx="50" cy="50" r="47" fill="none" stroke="var(--mr-accent)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <Logo src={src} name={name} className="mr-splash-logo absolute inset-3" />
      </div>
      <Words name={name} tagline={tagline} showName={showName} />
    </>
  );
}

/*
 * Two doors in the menu's color; the brand
 * sits on them, then they open onto the menu.
 */
function Curtain({ src, name, tagline, showName, leaving }: Scene) {
  return (
    <>
      <div aria-hidden="true" className={`absolute inset-y-0 left-0 w-1/2 bg-(--mr-primary) ${leaving ? "mr-door-left" : ""}`} />
      <div aria-hidden="true" className={`absolute inset-y-0 right-0 w-1/2 bg-(--mr-primary) ${leaving ? "mr-door-right" : ""}`} />
      <div aria-hidden="true" className={`absolute inset-y-0 left-1/2 w-px bg-(--mr-on-primary)/25 ${leaving ? "mr-fade-away" : ""}`} />
      <div className={`relative flex flex-col items-center gap-5 ${leaving ? "mr-fade-away" : ""}`}>
        <Logo src={src} name={name} className="mr-splash-logo size-32 ring-4 ring-(--mr-on-primary)/30" />
        <Words name={name} tagline={tagline} showName={showName} delay={450} tone="primary" />
      </div>
    </>
  );
}

/*
 * A plate drops and spins into place, the
 * logo lands on it, crumbs jump.
 */
function Plate({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative size-44">
        <div className="mr-plate-drop absolute inset-0 rounded-full bg-(--mr-surface) shadow-[0_18px_40px_-12px_rgba(0,0,0,0.45)] ring-8 ring-(--mr-primary-soft)">
          <div className="absolute inset-4 rounded-full ring-1 ring-(--mr-border)" />
        </div>
        <Logo src={src} name={name} className="mr-plate-land absolute inset-8 shadow-none" />
        {CRUMBS.map((crumb, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="mr-crumb absolute top-1/2 left-1/2 size-2 rounded-full"
            style={{ "--dx": `${crumb[0]}px`, "--dy": `${crumb[1]}px`, background: index % 2 ? "var(--mr-accent)" : "var(--mr-primary)" } as CSSProperties}
          />
        ))}
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={900} />
    </>
  );
}

const CRUMBS = [
  [-78, -40],
  [70, -52],
  [-60, 46],
  [84, 30],
  [-20, -86],
  [26, 80],
];

/*
 * Warm steam rises over the logo (cafés,
 * bakeries, soups).
 */
function Steam({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative mt-12 size-36">
        <svg viewBox="0 0 120 90" className="absolute -top-20 left-1/2 h-24 w-32 -translate-x-1/2" fill="none" aria-hidden="true">
          {[30, 60, 90].map((x, index) => (
            <path
              key={x}
              className="mr-steam"
              style={{ animationDelay: `${index * 260}ms` }}
              d={`M${x} 88 C ${x - 14} 70, ${x + 14} 56, ${x} 40 S ${x - 12} 14, ${x + 2} 2`}
              stroke="var(--mr-accent)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          ))}
        </svg>
        <Logo src={src} name={name} className="mr-splash-logo absolute inset-0" />
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={700} />
    </>
  );
}

/*
 * The name writes itself by hand, then fills
 * with color.
 */
function Sketch({ src, name, tagline, showName }: Scene) {
  const lines = splitName(name);
  const size = Math.min(58, Math.round(560 / Math.max(...lines.map((line) => line.length), 1)));

  return (
    <>
      <Glow />
      {src && <Logo src={src} name={name} className="mr-splash-logo size-24" />}
      {showName || !src ? (
        <svg viewBox={`0 0 320 ${lines.length * 66 + 20}`} className="w-full max-w-[20rem] overflow-visible" role="img" aria-label={name}>
          {lines.map((line, index) => (
            <text
              key={index}
              className="mr-sketch"
              x="160"
              y={56 + index * 66}
              textAnchor="middle"
              fontSize={size}
              style={{ fontFamily: "var(--mr-font-brand)", animationDelay: `${index * 450}ms` }}
              fill="var(--mr-primary-text)"
              stroke="var(--mr-primary-text)"
              strokeWidth="1.2"
            >
              {line}
            </text>
          ))}
        </svg>
      ) : null}
      {tagline && (
        <p className="mr-rise -mt-3 text-base text-(--mr-accent-text)" style={{ fontFamily: "var(--mr-font-accent)", animationDelay: "1500ms" }}>
          {tagline}
        </p>
      )}
    </>
  );
}

/*
 * A long name is written on two balanced
 * lines, so it stays big enough to read.
 */
function splitName(name: string): string[] {
  const words = name.trim().split(/\s+/);

  if (name.length <= 14 || words.length < 2) {
    return [name.trim()];
  }

  let best = 1;

  for (let cut = 1; cut < words.length; cut += 1) {
    const gap = Math.abs(words.slice(0, cut).join(" ").length - words.slice(cut).join(" ").length);
    const bestGap = Math.abs(words.slice(0, best).join(" ").length - words.slice(best).join(" ").length);

    if (gap < bestGap) {
      best = cut;
    }
  }

  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/*
 * The logo pops, a wave rolls out and bits of
 * the menu's colors fly.
 */
function Burst({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <div className="relative flex size-40 items-center justify-center">
        <span aria-hidden="true" className="mr-wave absolute inset-0 rounded-full border-4 border-(--mr-primary)" />
        <span aria-hidden="true" className="mr-wave absolute inset-0 rounded-full border-2 border-(--mr-accent)" style={{ animationDelay: "220ms" }} />
        {Array.from({ length: 14 }, (_, index) => {
          const angle = (index / 14) * Math.PI * 2;
          const reach = 95 + (index % 3) * 22;

          return (
            <span
              key={index}
              aria-hidden="true"
              className={`mr-confetti absolute top-1/2 left-1/2 ${index % 3 === 0 ? "h-3 w-1.5 rounded-sm" : "size-2.5 rounded-full"}`}
              style={
                {
                  "--dx": `${Math.cos(angle) * reach}px`,
                  "--dy": `${Math.sin(angle) * reach}px`,
                  background: index % 2 ? "var(--mr-accent)" : "var(--mr-primary)",
                  animationDelay: `${180 + (index % 4) * 30}ms`,
                } as CSSProperties
              }
            />
          );
        })}
        <Logo src={src} name={name} className="mr-pop-in relative size-32" />
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={500} />
    </>
  );
}

/*
 * A dark stage; a spotlight sweeps in and
 * stops on the brand (fine dining).
 */
function Spotlight({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <div aria-hidden="true" className="absolute inset-0 bg-[#0c0a09]" />
      <div aria-hidden="true" className="mr-spot absolute inset-0" />
      <Logo src={src} name={name} className="mr-spot-logo relative size-32 ring-1 ring-white/20" />
      {showName && (
        <h1 className="mr-spot-name relative text-3xl font-bold text-white" style={{ fontFamily: "var(--mr-font-brand)" }}>
          {name}
        </h1>
      )}
      {tagline && (
        <p className="mr-rise relative text-sm text-white/70" style={{ animationDelay: "1100ms" }}>
          {tagline}
        </p>
      )}
    </>
  );
}

function Glow() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-70"
      style={{ background: "radial-gradient(circle at 50% 42%, var(--mr-primary-soft) 0, transparent 60%)" }}
    />
  );
}

interface Scene {
  intro: IntroStyle;
  src: string | null;
  name: string;
  tagline: string;
  showName: boolean;
  leaving: boolean;
}

/* ------------------------------------------
 * THE LOGO DOES ONE MOVE, THE NAME RISES
 * ------------------------------------------ */

const MOVES: Partial<Record<IntroStyle, string>> = {
  bounce: "mr-i-bounce",
  spin: "mr-i-spin",
  flip: "mr-i-flip",
  zoom: "mr-i-zoom",
  elastic: "mr-i-elastic",
  stamp: "mr-i-stamp",
  heartbeat: "mr-i-heartbeat",
  shine: "mr-i-fade",
};

function LogoMove({ intro, src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative [perspective:700px]">
        {intro === "stamp" && <span aria-hidden="true" className="mr-i-stamp-ring absolute -inset-4 rounded-full border-4 border-(--mr-primary)" />}
        <div className={`relative ${MOVES[intro] ?? ""}`}>
          <Logo src={src} name={name} className="size-36" />
          {intro === "shine" && (
            <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-full">
              <span className="mr-i-shine absolute inset-y-0 -start-1/2 w-1/2 bg-linear-to-r from-transparent via-white/70 to-transparent" />
            </span>
          )}
        </div>
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={intro === "bounce" || intro === "elastic" ? 800 : 650} />
    </>
  );
}

/*
 * The name types itself, a caret blinking.
 */
/*
 * The name in pieces to animate, in its own
 * direction: letters, or whole words for
 * scripts whose letters join (Arabic), so
 * they keep their shapes.
 */
const JOINED = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

function namePieces(name: string) {
  const joined = JOINED.test(name);

  return { dir: joined ? "rtl" : "ltr", pieces: joined ? name.split(/(\s+)/).filter(Boolean) : Array.from(name) } as const;
}

function Typewriter({ src, name, tagline, showName }: Scene) {
  const { dir, pieces: letters } = namePieces(name);

  return (
    <>
      <Glow />
      {src && <Logo src={src} name={name} className="mr-i-fade size-24" />}
      {(showName || !src) && (
        <h1 className="flex flex-wrap justify-center text-3xl font-bold text-(--mr-primary-text)" style={{ fontFamily: "var(--mr-font-brand)" }} dir={dir} aria-label={name}>
          {letters.map((letter, index) => (
            <span key={index} aria-hidden="true" className="mr-type-char whitespace-pre" style={{ animationDelay: `${300 + index * 70}ms` }}>
              {letter}
            </span>
          ))}
          <span aria-hidden="true" className="mr-caret ms-0.5 inline-block w-0.5 bg-(--mr-accent)" />
        </h1>
      )}
      {tagline && (
        <p className="mr-rise text-sm text-(--mr-muted)" style={{ animationDelay: `${400 + letters.length * 70}ms` }}>
          {tagline}
        </p>
      )}
    </>
  );
}

/*
 * The letters fly in from all around and
 * click into the name.
 */
function Letters({ src, name, tagline, showName }: Scene) {
  const { dir, pieces: letters } = namePieces(name);

  return (
    <>
      <Glow />
      {src && <Logo src={src} name={name} className="mr-pop-in size-24" />}
      {(showName || !src) && (
        <h1 className="flex flex-wrap justify-center text-3xl font-bold text-(--mr-primary-text)" style={{ fontFamily: "var(--mr-font-brand)" }} dir={dir} aria-label={name}>
          {letters.map((letter, index) => {
            const angle = (index * 137.5 * Math.PI) / 180;

            return (
              <span
                key={index}
                aria-hidden="true"
                className="mr-letter-in inline-block whitespace-pre"
                style={{ "--dx": `${Math.cos(angle) * 160}px`, "--dy": `${Math.sin(angle) * 220}px`, "--r": `${(index % 2 ? 1 : -1) * 90}deg`, animationDelay: `${200 + index * 40}ms` } as CSSProperties}
              >
                {letter}
              </span>
            );
          })}
        </h1>
      )}
      {tagline && (
        <p className="mr-rise text-sm text-(--mr-muted)" style={{ animationDelay: "1100ms" }}>
          {tagline}
        </p>
      )}
    </>
  );
}

/*
 * A neon sign in the night, flickering on.
 */
function Neon({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <div aria-hidden="true" className="absolute inset-0 bg-[#0b0a12]" />
      <div className="mr-neon relative rounded-full p-1.5" style={{ boxShadow: "0 0 18px var(--mr-primary), 0 0 46px var(--mr-primary)" }}>
        <Logo src={src} name={name} className="size-28" />
      </div>
      {showName && (
        <h1 className="mr-neon relative text-3xl font-bold text-white" style={{ fontFamily: "var(--mr-font-brand)", textShadow: "0 0 6px #fff, 0 0 16px var(--mr-primary), 0 0 34px var(--mr-primary)", animationDelay: "250ms" }}>
          {name}
        </h1>
      )}
      {tagline && (
        <p className="mr-rise relative text-sm text-white/70" style={{ animationDelay: "1100ms", fontFamily: "var(--mr-font-accent)" }}>
          {tagline}
        </p>
      )}
    </>
  );
}

/*
 * A bar in the menu's color sweeps across,
 * leaving the brand behind it.
 */
function Wipe({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="mr-i-wipe-reveal relative flex flex-col items-center gap-5">
        <Logo src={src} name={name} className="size-32" />
        <Words name={name} tagline={tagline} showName={showName} delay={200} />
      </div>
      <span aria-hidden="true" className="mr-i-wipe-bar absolute inset-y-0 w-1/3 bg-(--mr-primary)" />
    </>
  );
}

/*
 * Blinds in the menu's color open, one slat
 * after another.
 */
function Shutter({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <Logo src={src} name={name} className="relative size-32" />
      <Words name={name} tagline={tagline} showName={showName} delay={700} />
      <div aria-hidden="true" className="absolute inset-0 flex flex-col">
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} className="mr-i-slat flex-1 origin-top bg-(--mr-primary)" style={{ animationDelay: `${index * 70}ms` }} />
        ))}
      </div>
    </>
  );
}

/*
 * Dots circle the center, close in, and the
 * logo appears where they meet.
 */
function Orbit({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative flex size-40 items-center justify-center">
        <div aria-hidden="true" className="mr-i-orbit absolute inset-0">
          {Array.from({ length: 8 }, (_, index) => (
            <span
              key={index}
              className="absolute top-1/2 left-1/2 size-3 rounded-full"
              style={{ background: index % 2 ? "var(--mr-accent)" : "var(--mr-primary)", transform: `rotate(${index * 45}deg) translateX(76px)` }}
            />
          ))}
        </div>
        <Logo src={src} name={name} className="mr-i-orbit-logo relative size-32" />
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={1000} />
    </>
  );
}

/*
 * The round fills up like a glass, a wave on
 * top; then the logo shows on it.
 */
function Liquid({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative size-40 overflow-hidden rounded-full bg-(--mr-surface) shadow-lg ring-4 ring-(--mr-primary-soft)">
        <div aria-hidden="true" className="mr-i-fill absolute inset-x-[-50%] bottom-0 h-[160%]">
          <svg viewBox="0 0 400 40" preserveAspectRatio="none" className="mr-i-wave block h-6 w-full">
            <path d="M0 20 C 50 0, 100 40, 150 20 S 250 0, 300 20 S 400 40, 400 20 V40 H0 Z" fill="var(--mr-primary)" />
          </svg>
          <div className="h-full bg-(--mr-primary)" />
        </div>
        <div className="mr-i-fade absolute inset-3" style={{ animationDelay: "1100ms" }}>
          <Logo src={src} name={name} className="size-full" />
        </div>
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={1200} />
    </>
  );
}

/*
 * Rings ripple out as on water; the logo
 * floats up in the middle.
 */
function Ripple({ src, name, tagline, showName }: Scene) {
  return (
    <>
      <Glow />
      <div className="relative flex size-40 items-center justify-center">
        {[0, 1, 2].map((ring) => (
          <span key={ring} aria-hidden="true" className="mr-i-ripple absolute inset-0 rounded-full border-2 border-(--mr-primary)" style={{ animationDelay: `${ring * 380}ms` }} />
        ))}
        <Logo src={src} name={name} className="mr-i-zoom relative size-32" />
      </div>
      <Words name={name} tagline={tagline} showName={showName} delay={800} />
    </>
  );
}

const SCENES: Record<IntroStyle, (scene: Scene) => ReactNode> = {
  ring: Ring,
  curtain: Curtain,
  plate: Plate,
  steam: Steam,
  sketch: Sketch,
  burst: Burst,
  spotlight: Spotlight,
  bounce: LogoMove,
  spin: LogoMove,
  flip: LogoMove,
  zoom: LogoMove,
  elastic: LogoMove,
  stamp: LogoMove,
  heartbeat: LogoMove,
  shine: LogoMove,
  typewriter: Typewriter,
  letters: Letters,
  neon: Neon,
  wipe: Wipe,
  shutter: Shutter,
  orbit: Orbit,
  liquid: Liquid,
  ripple: Ripple,
};

export function Splash({ name, tagline, logoUrl, mark, intro = "ring", mediaBase, skipLabel, onDone }: SplashProps) {
  const [leaving, setLeaving] = useState(false);
  const src = mediaUrl(logoUrl, mediaBase);
  const showName = mark !== "logo" || !src;
  const timing = TIMING[intro];
  const Opening = SCENES[intro];

  // the latest callback, without restarting the clock on each render
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (prefersReducedMotion()) {
      done.current();

      return;
    }

    const timer = window.setTimeout(() => setLeaving(true), timing.hold);

    return () => window.clearTimeout(timer);
  }, [timing.hold]);

  return (
    <div
      data-mr-intro={intro}
      className={`absolute inset-0 z-50 flex flex-col items-center justify-center gap-5 overflow-hidden px-8 text-center ${intro === "curtain" ? "" : "bg-(--mr-bg)"} ${leaving ? timing.exit : ""}`}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget && event.animationName === timing.exit) {
          done.current();
        }
      }}
    >
      <Opening intro={intro} src={src} name={name} tagline={tagline} showName={showName} leaving={leaving} />

      <button
        type="button"
        onClick={() => done.current()}
        className={`absolute end-4 top-4 z-10 rounded-full px-3 py-1.5 text-xs font-semibold hover:bg-(--mr-primary-soft) ${
          intro === "spotlight" || intro === "curtain" || intro === "neon" ? "text-white/80" : "text-(--mr-muted)"
        }`}
      >
        {skipLabel}
      </button>
    </div>
  );
}
