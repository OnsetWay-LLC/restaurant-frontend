import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  Check,
  Plus,
  RotateCcw,
  ShoppingBag,
} from "lucide-react";

import type {
  ReactNode,
} from "react";

import type {
  CartEffect,
  EntranceStyle,
  MenuBranding,
} from "../branding/branding.types";

import {
  flyToCart,
} from "../digital/fly-to-cart";

import {
  Splash,
} from "../digital/Splash";

import {
  MenuThemeRoot,
} from "../shared/MenuThemeRoot";

/*
 * ==========================================
 * SMALL LIVE STAGES FOR THE OWNER
 * ==========================================
 *
 * Each motion choice plays right next to it,
 * in the restaurant's own colors and fonts,
 * so the owner sees it before choosing — and
 * again with "play again".
 */
interface StageProps {
  branding: MenuBranding;
  language: string;
  className?: string;
}

function Stage({ branding, language, className = "", children }: StageProps & { children: ReactNode }) {
  return (
    <MenuThemeRoot
      branding={branding}
      medium="digital"
      language={language}
      dir={language === "ar" ? "rtl" : "ltr"}
      className={`relative isolate overflow-hidden rounded-[1.6rem] shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)] ring-1 ring-black/10 ${className}`}
    >
      {children}
    </MenuThemeRoot>
  );
}

/*
 * A quiet stand-in for the menu that appears
 * behind the opening once it has played.
 */
function MenuGhost() {
  return (
    <div aria-hidden="true" className="absolute inset-0 flex flex-col gap-3 p-4">
      <div className="h-24 rounded-2xl bg-(--mr-primary)" />
      <div className="flex gap-2">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-6 flex-1 rounded-full bg-(--mr-primary-soft)" />
        ))}
      </div>
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-center gap-3 rounded-2xl bg-(--mr-surface) p-2 ring-1 ring-(--mr-border)">
          <div className="size-12 rounded-xl bg-(--mr-primary-soft)" />
          <div className="flex-1 space-y-1.5">
            <div className="h-2.5 w-2/3 rounded-full bg-(--mr-text) opacity-70" />
            <div className="h-2 w-1/3 rounded-full bg-(--mr-accent)" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------
 * THE OPENING AFTER THE QR SCAN
 * ------------------------------------------ */

export interface IntroPreviewProps extends StageProps {
  name: string;
  tagline?: string;
  playKey: number;
  replayLabel: string;
  skipLabel: string;
  onReplay: () => void;
}

export function IntroPreview({ branding, language, className, name, tagline = "", playKey, replayLabel, skipLabel, onReplay }: IntroPreviewProps) {
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const runKey = `${playKey}-${branding.digital.introStyle}`;
  const playing = doneKey !== runKey;

  return (
    <Stage branding={branding} language={language} className={`aspect-[9/16] w-full ${className ?? ""}`}>
      <MenuGhost />
      {playing ? (
        <Splash
          key={runKey}
          name={name}
          tagline={tagline}
          logoUrl={branding.logoUrl}
          mark={branding.brandMark}
          intro={branding.digital.introStyle}
          skipLabel={skipLabel}
          onDone={() => setDoneKey(runKey)}
        />
      ) : (
        <button
          type="button"
          onClick={onReplay}
          className="mr-fade absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[1px]"
        >
          <span className="flex items-center gap-2 rounded-full bg-(--mr-surface) px-4 py-2 text-sm font-bold text-(--mr-text) shadow-lg">
            <RotateCcw className="size-4" aria-hidden="true" />
            {replayLabel}
          </span>
        </button>
      )}
    </Stage>
  );
}

/* ------------------------------------------
 * HOW DISHES COME INTO VIEW
 * ------------------------------------------ */

export interface EntrancePreviewProps extends StageProps {
  entrance: EntranceStyle;
  playKey: number;
}

export function EntrancePreview({ branding, language, className, entrance, playKey }: EntrancePreviewProps) {
  return (
    <Stage branding={branding} language={language} className={`p-3 ${className ?? ""}`}>
      <div key={`${playKey}-${entrance}`} className="grid grid-cols-2 gap-2.5">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={`rounded-2xl bg-(--mr-surface) p-2 shadow-sm ring-1 ring-(--mr-border) ${entrance === "none" ? "" : `mr-in-${entrance}`}`}
            style={{ animationDelay: `${index * 110}ms` }}
          >
            <div className="aspect-[4/3] rounded-xl" style={{ background: index % 2 ? "var(--mr-accent)" : "var(--mr-primary)", opacity: 0.85 }} />
            <div className="mt-2 h-2.5 w-3/4 rounded-full bg-(--mr-text) opacity-70" />
            <div className="mt-1.5 h-2 w-1/3 rounded-full bg-(--mr-primary-text) opacity-60" />
          </div>
        ))}
      </div>
    </Stage>
  );
}

/* ------------------------------------------
 * ADDING TO THE CART
 * ------------------------------------------ */

export interface CartEffectPreviewProps extends StageProps {
  effect: CartEffect;
  playKey: number;
  labels: { dish: string; added: string; viewOrder: string };
}

export function CartEffectPreview({ branding, language, className, effect, playKey, labels }: CartEffectPreviewProps) {
  const stage = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(1);
  const [added, setAdded] = useState(0);

  const play = () => {
    void flyToCart(stage.current, button.current, bar.current, picture.current, effect, labels.dish).then(() => {
      setCount((value) => value + 1);
      setAdded(Date.now());
    });
  };

  // plays when the owner picks an effect (or presses "play again")
  const latest = useRef(play);

  useEffect(() => {
    latest.current = play;
  });

  useEffect(() => {
    if (playKey > 0) {
      latest.current();
    }
  }, [playKey, effect]);

  return (
    <Stage branding={branding} language={language} className={`h-80 ${className ?? ""}`}>
      <div ref={stage} className="absolute inset-0">
        <div className="m-4 flex items-center gap-3 rounded-2xl bg-(--mr-surface) p-2.5 shadow-sm ring-1 ring-(--mr-border)">
          <div ref={picture} className="size-16 shrink-0 rounded-xl" style={{ background: "radial-gradient(circle at 35% 35%, var(--mr-accent), var(--mr-primary))" }} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold" style={{ fontFamily: "var(--mr-font-item)" }}>
              {labels.dish}
            </p>
            <div className="mt-1.5 h-2 w-1/3 rounded-full bg-(--mr-primary-text) opacity-60" />
          </div>
          <button
            ref={button}
            type="button"
            onClick={play}
            aria-label={labels.dish}
            className="flex size-10 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary) shadow-md transition active:scale-90"
          >
            <Plus className="size-5" strokeWidth={2.6} aria-hidden="true" />
          </button>
        </div>

        <div className="absolute inset-x-0 bottom-0 p-3">
          {added > 0 && (
            <div key={added} className="mr-added mb-2 flex items-center gap-2.5 rounded-2xl bg-(--mr-surface) p-2 pe-3 shadow-lg ring-1 ring-(--mr-border)">
              <span className="size-9 shrink-0 rounded-lg" style={{ background: "radial-gradient(circle at 35% 35%, var(--mr-accent), var(--mr-primary))" }} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[0.7rem] font-semibold text-(--mr-accent-text)">{labels.added}</span>
                <span className="block truncate text-sm font-bold">{labels.dish}</span>
              </span>
              <span className="flex size-6 items-center justify-center rounded-full bg-(--mr-primary) text-(--mr-on-primary)">
                <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
            </div>
          )}
          <div
            key={`bar-${added}`}
            className={`relative flex h-12 items-center gap-2.5 overflow-hidden rounded-full bg-(--mr-primary) ps-1.5 pe-4 text-(--mr-on-primary) shadow-lg ${added ? "mr-shine" : ""}`}
          >
            <span ref={bar} className={`relative flex size-9 items-center justify-center rounded-full bg-(--mr-on-primary)/15 ${added ? "mr-gulp" : ""}`}>
              <ShoppingBag className="size-4" aria-hidden="true" />
              <span className={`absolute -end-1 -top-1 flex min-w-4.5 items-center justify-center rounded-full bg-(--mr-accent) px-1 text-[0.65rem] leading-[1.1rem] font-bold text-(--mr-on-accent) ${added ? "mr-count-bump" : ""}`}>
                {count}
              </span>
            </span>
            <span className="flex-1 text-sm font-bold">{labels.viewOrder}</span>
          </div>
        </div>
      </div>
    </Stage>
  );
}
