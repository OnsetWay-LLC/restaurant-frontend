import {
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type {
  Selection,
} from "../cart/cart";

import type {
  GroupView,
} from "../menu/menu-model";

import {
  mediaUrl,
} from "../shared/media";

import {
  BowlBase,
  BunBottom,
  BunTop,
  BurgerLayer,
  CoffeeMug,
  DrinkGlass,
  PizzaBase,
  PlateBase,
  SundaeCup,
  ToppingPiece,
} from "./BuilderArt";

import {
  buildBurger,
  buildGlass,
  buildPizza,
} from "./build-logic";

import {
  BURGER_STACK,
  DISH_OF,
  ENGINE_OF,
  OVEN_KINDS,
  STACK_BREAD,
  toppingSpots,
} from "./layer-art";

import type {
  BuilderKind,
} from "./layer-art";

/*
 * ==========================================
 * THE BUILD STAGE
 * ==========================================
 *
 * The dish on a soft spotlight, built from
 * the guest's picks: each new layer drops in
 * (a burger stacks, a pizza gets sauce spread,
 * cheese melted and toppings showered on).
 * When the guest adds it, a burger gives a
 * happy squash and a pizza goes "into the
 * oven" (`finishing`).
 */
export interface BuilderStageProps {
  kind: BuilderKind;
  groups: readonly GroupView[];
  selection: Selection;
  mediaBase?: string;
  finishing?: boolean;
  label: string;
}

function Burger({ groups, selection, mediaBase, kind }: Pick<BuilderStageProps, "groups" | "selection" | "mediaBase" | "kind">) {
  const { bun, bunImage, layers } = buildBurger(groups, selection, STACK_BREAD[kind] ?? "bun_brioche");
  const bunSrc = mediaUrl(bunImage, mediaBase);
  const bunArt = bun;

  return (
    <div className="flex w-64 flex-col items-center">
      <div key={`top-${bun}`} className="mr-layer-drop relative z-30 w-full">
        {bunSrc ? <img src={bunSrc} alt="" className="w-full object-contain" /> : <BunTop art={bunArt} />}
      </div>
      {[...layers].reverse().map((layer, index) => {
        const src = mediaUrl(layer.imageUrl, mediaBase);
        const height = layer.art && layer.art in BURGER_STACK ? BURGER_STACK[layer.art as keyof typeof BURGER_STACK].height : 18;

        return (
          <div key={layer.key} className="mr-layer-drop relative -mt-[3px] w-[94%]" style={{ zIndex: 20 - index }}>
            {src ? <img src={src} alt="" className="w-full object-contain" style={{ height: height + 10 }} /> : layer.art && <BurgerLayer art={layer.art} />}
          </div>
        );
      })}
      <div className="relative -mt-1 w-full">
        <BunBottom art={bunArt} />
      </div>
    </div>
  );
}

function Pizza({ groups, selection, mediaBase, kind }: Pick<BuilderStageProps, "groups" | "selection" | "mediaBase" | "kind">) {
  const { sauce, crust, cheese, base, drizzle, scale, toppings, overlays } = buildPizza(groups, selection);

  return (
    <div className="relative size-60 transition-transform duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)]" style={{ transform: `scale(${scale})` }}>
      {DISH_OF[kind] === "dough" ? (
        <PizzaBase sauce={sauce} cheese={cheese} crust={crust ?? (kind === "manakish" ? "crust_thin" : null)} />
      ) : DISH_OF[kind] === "bowl" ? (
        <BowlBase base={base} sauce={sauce} drizzle={false} />
      ) : (
        <PlateBase kind={kind} base={base} sauce={sauce} />
      )}
      {toppings.map((topping) =>
        toppingSpots(topping.key).map((spot, index) => (
          <span
            key={`${topping.key}-${index}`}
            className="mr-topping-drop absolute size-[13%]"
            style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, rotate: `${spot.turn}deg`, translate: "-50% -50%", animationDelay: `${spot.delay}ms` }}
          >
            {topping.art && <ToppingPiece art={topping.art} />}
          </span>
        )),
      )}
      {overlays.map((overlay) => {
        const src = mediaUrl(overlay.imageUrl, mediaBase);

        return src ? <img key={overlay.key} src={src} alt="" className="mr-topping-drop absolute inset-0 size-full object-contain" /> : null;
      })}
      {drizzle && <BowlBase base={null} drizzle overlay />}
    </div>
  );
}

/*
 * A drink filling its glass, or ice cream
 * piling up in its cup.
 */
function Glass({ groups, selection, kind }: Pick<BuilderStageProps, "groups" | "selection" | "kind">) {
  const built = buildGlass(groups, selection);

  return (
    <div className="relative size-60">
      {kind === "coffee" ? (
        <CoffeeMug fills={built.fills} top={built.top} />
      ) : kind !== "dessert" ? (
        <DrinkGlass fills={built.fills} ice={built.ice} top={built.top} />
      ) : (
        <SundaeCup scoops={built.fills} drips={built.drips} garnish={[...built.garnish, ...(built.top ? ["cream_top"] : [])]} />
      )}
    </div>
  );
}

export function BuilderStage({ kind, groups, selection, mediaBase, finishing = false, label }: BuilderStageProps) {
  const size = ENGINE_OF[kind] === "scatter" ? buildPizza(groups, selection).size : null;
  const box = useRef<HTMLDivElement>(null);
  const dish = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);

  /*
   * The stage keeps a fixed height (it stays
   * on screen while the guest scrolls the
   * ingredients); a tall burger shrinks to
   * fit instead of being cut off.
   */
  useLayoutEffect(() => {
    const outer = box.current;
    const inner = dish.current;

    if (!outer || !inner || typeof ResizeObserver === "undefined") {
      return;
    }

    const measure = () => setFit(Math.min(1, (outer.clientHeight - 28) / Math.max(inner.offsetHeight, 1), (outer.clientWidth - 24) / Math.max(inner.offsetWidth, 1)));
    const observer = new ResizeObserver(measure);

    observer.observe(outer);
    observer.observe(inner);
    measure();

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      className={`relative mx-3 mt-3 flex h-60 items-center justify-center overflow-hidden rounded-[2rem] ${finishing ? (OVEN_KINDS.includes(kind) ? "mr-oven" : "mr-squash") : ""}`}
      style={{ background: "radial-gradient(circle at 50% 55%, var(--mr-primary-soft) 0, var(--mr-surface) 62%)" }}
    >
      <div aria-hidden="true" className="absolute inset-x-10 bottom-8 h-6 rounded-[50%] bg-black/15 blur-md" />
      {finishing && OVEN_KINDS.includes(kind) && <div aria-hidden="true" className="mr-oven-glow absolute inset-0" />}
      {size && (
        <span key={size} aria-hidden="true" className="mr-pop-in absolute end-3 top-3 z-10 rounded-full bg-(--mr-primary) px-2.5 py-1 text-xs font-black text-(--mr-on-primary) shadow-md">
          {size.slice(5).toUpperCase()}
        </span>
      )}
      <div ref={dish} className="relative drop-shadow-[0_18px_18px_rgba(0,0,0,0.28)] transition-transform duration-300 ease-out" style={{ transform: `scale(${fit})` }}>
        {ENGINE_OF[kind] === "scatter" ? (
          <Pizza kind={kind} groups={groups} selection={selection} mediaBase={mediaBase} />
        ) : ENGINE_OF[kind] === "glass" ? (
          <Glass kind={kind} groups={groups} selection={selection} />
        ) : (
          <Burger kind={kind} groups={groups} selection={selection} mediaBase={mediaBase} />
        )}
      </div>
    </div>
  );
}
