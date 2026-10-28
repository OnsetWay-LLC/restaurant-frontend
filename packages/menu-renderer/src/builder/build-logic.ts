import type {
  Selection,
} from "../cart/cart";

import type {
  GroupView,
} from "../menu/menu-model";

import {
  BURGER_STACK,
  GLASS_ROLE,
  isBun,
  SCATTER_ROLE,
  SIZE_SCALE,
} from "./layer-art";

import type {
  BreadArt,
  GlassArt,
  LayerArt,
  ScatterArt,
  SizeArt,
} from "./layer-art";

/*
 * ==========================================
 * WHAT THE DISH LOOKS LIKE RIGHT NOW
 * ==========================================
 *
 * From the guest's current picks, the layers
 * to draw, in order. Pure, so it is tested
 * without a screen.
 */
export interface BuiltLayer {
  /*
   * Stable per option and copy (a layer keeps
   * its key while it stays, so only new ones
   * animate in).
   */
  key: string;
  art: LayerArt | null;
  imageUrl: string | null;
}

export interface BuiltStack {
  bun: BreadArt;
  bunImage: string | null;

  /*
   * Bottom to top, between the breads.
   */
  layers: BuiltLayer[];
}

export interface BuiltScatter {
  sauce: ScatterArt | null;
  crust: ScatterArt | null;
  cheese: boolean;

  /*
   * A bowl's base (greens, rice, quinoa).
   */
  base: ScatterArt | null;
  drizzle: boolean;

  /*
   * How big the pizza draws (its size pick;
   * 1 when the dish has no sizes).
   */
  scale: number;
  size: SizeArt | null;
  toppings: BuiltLayer[];

  /*
   * Owner's full-size overlays (cut-out PNGs)
   * for options without a drawing.
   */
  overlays: BuiltLayer[];
}

export interface BuiltGlass {
  /*
   * Bottom to top.
   */
  fills: { key: string; art: GlassArt; color: string }[];
  ice: boolean;
  top: boolean;
  drips: GlassArt[];
  garnish: GlassArt[];
}

function picked(groups: readonly GroupView[], selection: Selection) {
  return groups.flatMap((group) => (selection[group.id] ?? []).map((id) => group.options.find((option) => option.id === id)).filter((option) => option?.layer));
}

export function buildBurger(groups: readonly GroupView[], selection: Selection, fallbackBread: BreadArt = "bun_brioche"): BuiltStack {
  let bun: BreadArt = fallbackBread;
  let bunImage: string | null = null;
  const layers: (BuiltLayer & { rank: number })[] = [];

  for (const option of picked(groups, selection)) {
    const layer = option!.layer!;

    if (layer.art && isBun(layer.art)) {
      bun = layer.art;
      bunImage = layer.imageUrl;
      continue;
    }

    const rank = layer.art && layer.art in BURGER_STACK ? BURGER_STACK[layer.art as keyof typeof BURGER_STACK].rank : 5;

    for (let copy = 0; copy < layer.count; copy += 1) {
      layers.push({ key: `${option!.id}-${copy}`, art: layer.art, imageUrl: layer.imageUrl, rank: rank + copy * 0.01 });
    }
  }

  layers.sort((a, b) => a.rank - b.rank);

  return { bun, bunImage, layers: layers.map((layer) => ({ key: layer.key, art: layer.art, imageUrl: layer.imageUrl })) };
}

export function buildPizza(groups: readonly GroupView[], selection: Selection): BuiltScatter {
  const out: BuiltScatter = { sauce: null, crust: null, cheese: false, base: null, drizzle: false, scale: 1, size: null, toppings: [], overlays: [] };

  for (const option of picked(groups, selection)) {
    const layer = option!.layer!;

    if (layer.art && layer.art in SIZE_SCALE) {
      out.size = layer.art as SizeArt;
      out.scale = SIZE_SCALE[out.size];
      continue;
    }

    const role = layer.art && layer.art in SCATTER_ROLE ? SCATTER_ROLE[layer.art as keyof typeof SCATTER_ROLE] : null;

    if (role === "crust") {
      out.crust = layer.art as ScatterArt;
    } else if (role === "sauce") {
      out.sauce = layer.art as BuiltScatter["sauce"];
    } else if (role === "cheese") {
      out.cheese = true;
    } else if (role === "base") {
      out.base = layer.art as BuiltScatter["base"];
    } else if (role === "drizzle") {
      out.drizzle = true;
    } else if (role === "topping") {
      out.toppings.push({ key: option!.id, art: layer.art, imageUrl: null });
    } else if (layer.imageUrl) {
      out.overlays.push({ key: option!.id, art: null, imageUrl: layer.imageUrl });
    }
  }

  return out;
}

export function buildGlass(groups: readonly GroupView[], selection: Selection): BuiltGlass {
  const out: BuiltGlass = { fills: [], ice: false, top: false, drips: [], garnish: [] };

  for (const option of picked(groups, selection)) {
    const art = option!.layer!.art;

    if (!art || !(art in GLASS_ROLE)) {
      continue;
    }

    const info = GLASS_ROLE[art as GlassArt];

    if (info.role === "liquid" || info.role === "scoop") {
      for (let copy = 0; copy < option!.layer!.count; copy += 1) {
        out.fills.push({ key: `${option!.id}-${copy}`, art: art as GlassArt, color: info.color });
      }
    } else if (info.role === "ice") {
      out.ice = true;
    } else if (info.role === "top") {
      out.top = true;
    } else if (info.role === "drip") {
      out.drips.push(art as GlassArt);
    } else {
      out.garnish.push(art as GlassArt);
    }
  }

  return out;
}
