/*
 * ==========================================
 * "BUILD YOUR ORDER" — THE INGREDIENT LAYERS
 * ==========================================
 *
 * A dish marked as buildable (item.builder)
 * shows itself being put together while the
 * guest picks options. Three ways to build:
 *
 * stack    burger, sandwich: layers between bread
 * scatter  pizza, salad bowl: a base, then pieces showered on
 * glass    drink, ice cream: filled from the bottom, topped
 *
 * Each option says which layer it adds
 * (option.layer): a drawn one from this list,
 * or the owner's own cut-out picture of it.
 *
 * Front proposal (mock), sent to the Backend
 * with the menu-items requests:
 *   item.builder              one of BUILDER_KINDS
 *   option.layer_art          one of LAYER_ARTS
 *   option.layer_image_url    owner's cut-out picture
 *   option.layer_count        how many (double patty = 2)
 */
export const BUILDER_KINDS = [
  "burger",
  "pizza",
  "sandwich",
  "bowl",
  "drink",
  "dessert",
  "wrap",
  "hotdog",
  "pasta",
  "manakish",
  "crepe",
  "waffle",
  "pancake",
  "fries",
  "omelette",
  "tacos",
  "smoothie",
  "coffee",
] as const;

export type BuilderKind = (typeof BUILDER_KINDS)[number];

export type BuildEngine = "stack" | "scatter" | "glass";

export const ENGINE_OF: Record<BuilderKind, BuildEngine> = {
  burger: "stack",
  sandwich: "stack",
  wrap: "stack",
  hotdog: "stack",
  pizza: "scatter",
  bowl: "scatter",
  pasta: "scatter",
  manakish: "scatter",
  crepe: "scatter",
  waffle: "scatter",
  pancake: "scatter",
  fries: "scatter",
  omelette: "scatter",
  tacos: "scatter",
  drink: "glass",
  dessert: "glass",
  smoothie: "glass",
  coffee: "glass",
};

/*
 * What a scattered dish sits on: a round of
 * dough (baked), a bowl, or a plate.
 */
export const DISH_OF: Partial<Record<BuilderKind, "dough" | "bowl" | "plate">> = {
  pizza: "dough",
  manakish: "dough",
  bowl: "bowl",
  pasta: "bowl",
};

/*
 * Dishes that go "into the oven" when added;
 * the rest get a happy squash.
 */
export const OVEN_KINDS: readonly BuilderKind[] = ["pizza", "manakish"];

/* ---------- stack (burger, sandwich) ---------- */

export const BREAD_ARTS = ["bun_brioche", "bun_sesame", "bun_brown", "bread_baguette", "bread_toast", "bread_tortilla", "bread_saj", "bread_hotdog"] as const;

export type BreadArt = (typeof BREAD_ARTS)[number];

/*
 * The bread a stacked dish starts with.
 */
export const STACK_BREAD: Partial<Record<BuilderKind, BreadArt>> = {
  burger: "bun_brioche",
  sandwich: "bread_baguette",
  wrap: "bread_tortilla",
  hotdog: "bread_hotdog",
};

/*
 * Where a layer sits, bottom to top, and how
 * tall it draws (px at full size).
 */
export const BURGER_STACK = {
  sauce: { rank: 1, height: 8 },
  patty_beef: { rank: 2, height: 30 },
  patty_chicken: { rank: 2, height: 30 },
  sausage: { rank: 2, height: 24 },
  turkey: { rank: 2, height: 14 },
  cheese_cheddar: { rank: 3, height: 14 },
  cheese_swiss: { rank: 3, height: 14 },
  bacon: { rank: 4, height: 12 },
  egg: { rank: 5, height: 16 },
  mushroom: { rank: 6, height: 12 },
  lettuce: { rank: 7, height: 16 },
  tomato: { rank: 8, height: 14 },
  onion: { rank: 9, height: 10 },
  pickles: { rank: 10, height: 10 },
  jalapeno: { rank: 11, height: 10 },
} as const;

export type StackArt = keyof typeof BURGER_STACK;

export const isBun = (art: string): art is BreadArt => (BREAD_ARTS as readonly string[]).includes(art);

/* ---------- scatter (pizza, bowl) ---------- */

export const SCATTER_ROLE = {
  crust_classic: "crust",
  crust_thin: "crust",
  crust_thick: "crust",
  crust_stuffed: "crust",
  crust_wholewheat: "crust",
  crust_glutenfree: "crust",
  sauce_tomato: "sauce",
  sauce_white: "sauce",
  sauce_pesto: "sauce",
  sauce_bbq: "sauce",
  sauce_buffalo: "sauce",
  sauce_spicy: "sauce",
  sauce_garlic: "sauce",
  sauce_oil: "sauce",
  cheese_mozzarella: "cheese",
  base_greens: "base",
  base_rice: "base",
  base_quinoa: "base",
  base_brown_rice: "base",
  base_bulgur: "base",
  base_romaine: "base",
  base_kale: "base",
  base_spinach: "base",
  base_pasta: "base",
  base_spaghetti: "base",
  base_penne: "base",
  base_fettuccine: "base",
  base_fusilli: "base",
  base_wholewheat: "base",
  base_gnocchi: "base",
  base_ravioli: "base",
  base_crepe: "base",
  base_crepe_choc: "base",
  base_crepe_wheat: "base",
  base_crepe_red: "base",
  base_waffle: "base",
  base_waffle_choc: "base",
  base_waffle_wheat: "base",
  base_pancake: "base",
  base_pancake_choc: "base",
  base_pancake_wheat: "base",
  base_fries: "base",
  base_fries_curly: "base",
  base_fries_wedges: "base",
  base_fries_sweet: "base",
  base_fries_waffle: "base",
  base_omelette: "base",
  base_omelette_white: "base",
  base_taco_soft: "base",
  base_taco_crispy: "base",
  base_taco_flour: "base",
  sauce_rose: "sauce",
  sauce_bolognese: "sauce",
  sauce_zaatar: "sauce",
  sauce_zaatar_cheese: "sauce",
  sauce_akkawi: "sauce",
  sauce_muhammara: "sauce",
  sauce_lahm: "sauce",
  sauce_kishk: "sauce",
  sauce_labneh: "sauce",
  sauce_spinach: "sauce",
  sauce_egg: "sauce",
  spread_hazelnut: "sauce",
  spread_whitechoc: "sauce",
  spread_biscuit: "sauce",
  spread_pistachio: "sauce",
  spread_strawberry: "sauce",
  spread_honey: "sauce",
  spread_peanut: "sauce",
  spread_caramel: "sauce",
  spread_maple: "sauce",
  sauce_cheese: "sauce",
  sauce_ketchup: "sauce",
  sauce_ranch: "sauce",
  bit_strawberry: "topping",
  bit_banana: "topping",
  bit_blueberry: "topping",
  bit_kiwi: "topping",
  bit_mango: "topping",
  bit_berries: "topping",
  bit_chocolate: "topping",
  bit_nuts: "topping",
  bit_pistachio: "topping",
  bit_marshmallow: "topping",
  bit_cookie: "topping",
  bit_biscuit: "topping",
  bit_coconut: "topping",
  bit_sprinkles: "topping",
  bit_vanilla: "topping",
  bit_cream: "topping",
  bit_butter: "topping",
  bit_cheese: "topping",
  bit_cheese_white: "topping",
  bit_ham: "topping",
  bit_bacon: "topping",
  bit_sausage: "topping",
  bit_meat: "topping",
  bit_chicken: "topping",
  bit_shrimp: "topping",
  bit_fish: "topping",
  bit_beans: "topping",
  bit_tomato: "topping",
  bit_onion: "topping",
  bit_pepper: "topping",
  bit_jalapeno: "topping",
  bit_mushroom: "topping",
  bit_spinach: "topping",
  bit_herb: "topping",
  bit_lettuce: "topping",
  bit_corn: "topping",
  bit_olive: "topping",
  bit_salsa: "topping",
  bit_guac: "topping",
  bit_sourcream: "topping",
  bit_peas: "topping",
  bit_seeds: "topping",
  dressing: "drizzle",
  pepperoni: "topping",
  mushroom_slice: "topping",
  olive: "topping",
  pepper: "topping",
  red_onion: "topping",
  basil: "topping",
  corn: "topping",
  chicken: "topping",
  avocado: "topping",
  egg_half: "topping",
  cherry_tomato: "topping",
  cucumber: "topping",
  chickpeas: "topping",
  salmon: "topping",
} as const;

export type ScatterArt = keyof typeof SCATTER_ROLE;

/*
 * A pizza's size: how big it draws on the
 * stage (S starts small, each size grows).
 */
export const SIZE_SCALE = {
  size_s: 0.7,
  size_m: 0.8,
  size_l: 0.9,
  size_xl: 1,
} as const;

export type SizeArt = keyof typeof SIZE_SCALE;

/* ---------- glass (drink, dessert) ---------- */

export const GLASS_ROLE = {
  liquid_espresso: { role: "liquid", color: "#3B2416" },
  liquid_milk: { role: "liquid", color: "#F3EDE2" },
  liquid_caramel: { role: "liquid", color: "#C98A3A" },
  liquid_matcha: { role: "liquid", color: "#8DB255" },
  liquid_berry: { role: "liquid", color: "#B03A6E" },
  liquid_mango: { role: "liquid", color: "#F4A62A" },
  liquid_orange: { role: "liquid", color: "#F28C28" },
  liquid_tea: { role: "liquid", color: "#8A3B12" },
  liquid_chai: { role: "liquid", color: "#B9875A" },
  liquid_chocolate: { role: "liquid", color: "#5A3320" },
  liquid_strawberry: { role: "liquid", color: "#E0505E" },
  liquid_lemonade: { role: "liquid", color: "#F4E58A" },
  liquid_hibiscus: { role: "liquid", color: "#9E1B3B" },
  liquid_peach: { role: "liquid", color: "#F7B27A" },
  liquid_watermelon: { role: "liquid", color: "#F25C6B" },
  liquid_pineapple: { role: "liquid", color: "#F6D35B" },
  liquid_banana: { role: "liquid", color: "#F3E3A0" },
  liquid_oat: { role: "liquid", color: "#E8DCC4" },
  liquid_almond: { role: "liquid", color: "#EFE6D6" },
  liquid_coconut: { role: "liquid", color: "#FAF7F0" },
  liquid_soy: { role: "liquid", color: "#F1E9D2" },
  liquid_vanilla: { role: "liquid", color: "#F3E2B8" },
  liquid_hazelnut: { role: "liquid", color: "#A97A4E" },
  liquid_honey: { role: "liquid", color: "#E3A72F" },
  liquid_cinnamon: { role: "liquid", color: "#B5703A" },
  liquid_pistachio: { role: "liquid", color: "#B7CF86" },
  liquid_rose: { role: "liquid", color: "#F4A7B9" },
  liquid_kiwi: { role: "liquid", color: "#8BBF3F" },
  liquid_avocado: { role: "liquid", color: "#A8C66C" },
  liquid_yogurt: { role: "liquid", color: "#F7F3EA" },
  liquid_apple: { role: "liquid", color: "#E9C46A" },
  liquid_dates: { role: "liquid", color: "#7A4A2A" },
  liquid_peanut: { role: "liquid", color: "#C68B4E" },
  liquid_turkish: { role: "liquid", color: "#2A1A10" },
  liquid_americano: { role: "liquid", color: "#4A2C1A" },
  liquid_filter: { role: "liquid", color: "#5A3A22" },
  liquid_arabic: { role: "liquid", color: "#C9A35B" },
  liquid_cardamom: { role: "liquid", color: "#D8C79A" },
  liquid_decaf: { role: "liquid", color: "#6B4A33" },
  ice: { role: "ice", color: "#E6F4FB" },
  cream_top: { role: "top", color: "#FFFDF6" },
  scoop_vanilla: { role: "scoop", color: "#F6EBD0" },
  scoop_chocolate: { role: "scoop", color: "#6B3E26" },
  scoop_strawberry: { role: "scoop", color: "#F2A1B5" },
  scoop_pistachio: { role: "scoop", color: "#B7CF86" },
  scoop_mango: { role: "scoop", color: "#F6B73C" },
  scoop_caramel: { role: "scoop", color: "#C98A3A" },
  scoop_cookies: { role: "scoop", color: "#D9D2C5" },
  scoop_mint: { role: "scoop", color: "#A8E0C4" },
  scoop_coffee: { role: "scoop", color: "#8A5A3B" },
  scoop_lemon: { role: "scoop", color: "#F7EE9A" },
  scoop_raspberry: { role: "scoop", color: "#D2456B" },
  scoop_coconut: { role: "scoop", color: "#F7F4EC" },
  scoop_ashta: { role: "scoop", color: "#FBF6E9" },
  scoop_mastic: { role: "scoop", color: "#F4F1E6" },
  sauce_choc: { role: "drip", color: "#4A2A18" },
  sauce_caramel: { role: "drip", color: "#C98A3A" },
  sauce_strawberry: { role: "drip", color: "#D63B4E" },
  sauce_whitechoc: { role: "drip", color: "#F4EAD5" },
  sauce_pistachio: { role: "drip", color: "#9DBB6A" },
  sauce_honey: { role: "drip", color: "#E3A72F" },
  sauce_hazelnut: { role: "drip", color: "#6B3F22" },
  sprinkles: { role: "garnish", color: "#E85D75" },
  nuts: { role: "garnish", color: "#C9A27E" },
  cherry: { role: "garnish", color: "#C8102E" },
  wafer: { role: "garnish", color: "#E2B66B" },
  g_boba: { role: "garnish", color: "#2B1B12" },
  g_mint: { role: "garnish", color: "#4CAF50" },
  g_lemon: { role: "garnish", color: "#F4E04D" },
  g_cinnamon: { role: "garnish", color: "#8B4A22" },
  g_chocchips: { role: "garnish", color: "#3E2418" },
  g_pistachio: { role: "garnish", color: "#9DBB6A" },
  g_cookie: { role: "garnish", color: "#3B2F2A" },
  g_brownie: { role: "garnish", color: "#4A2C1C" },
  g_marshmallow: { role: "garnish", color: "#FFEFF3" },
  g_strawberry: { role: "garnish", color: "#E0505E" },
  g_banana: { role: "garnish", color: "#F3E3A0" },
  g_coconut: { role: "garnish", color: "#FFFFFF" },
  g_gummy: { role: "garnish", color: "#F25C9B" },
  g_biscuit: { role: "garnish", color: "#C8874A" },
  g_oats: { role: "garnish", color: "#E4D3A8" },
  g_chia: { role: "garnish", color: "#3B3B3B" },
  g_granola: { role: "garnish", color: "#C08A4A" },
  g_cocoa: { role: "garnish", color: "#5A3320" },
  g_ginger: { role: "garnish", color: "#E8C46A" },
} as const;

export type GlassArt = keyof typeof GLASS_ROLE;

export const LAYER_ARTS = [...BREAD_ARTS, ...(Object.keys(BURGER_STACK) as StackArt[]), ...(Object.keys(SCATTER_ROLE) as ScatterArt[]), ...(Object.keys(GLASS_ROLE) as GlassArt[]), ...(Object.keys(SIZE_SCALE) as SizeArt[])] as const;

export type LayerArt = BreadArt | StackArt | ScatterArt | GlassArt | SizeArt;

export function isLayerArt(value: unknown): value is LayerArt {
  return typeof value === "string" && (LAYER_ARTS as readonly string[]).includes(value);
}

/*
 * Where a topping's pieces land: the same
 * spots every time for the same topping
 * (seeded by its name), spread over the round
 * and kept off the rim.
 */
export function toppingSpots(seedText: string, count = 7): { x: number; y: number; turn: number; delay: number }[] {
  let seed = 0;

  for (const char of seedText) {
    seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  }

  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;

    return seed / 4294967296;
  };

  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 + random() * 0.8;
    const radius = 0.18 + random() * 0.24;

    return {
      x: 0.5 + Math.cos(angle) * radius,
      y: 0.5 + Math.sin(angle) * radius,
      turn: Math.round(random() * 360),
      delay: index * 45,
    };
  });
}
