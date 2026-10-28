import type {
  ReactNode,
} from "react";

import {
  BURGER_STACK,
  GLASS_ROLE,
  isBun,
  SIZE_SCALE,
} from "./layer-art";

import type {
  BreadArt,
  LayerArt,
  SizeArt,
} from "./layer-art";

/*
 * ==========================================
 * DRAWN INGREDIENTS
 * ==========================================
 *
 * Flat, warm drawings of each layer, used on
 * the build stage and as the ingredient
 * icons. 240 wide; a burger layer's height is
 * in BURGER_STACK.
 */
const BUN = {
  bun_brioche: { top: ["#E6A04E", "#B8661F"], cut: "#F6D7A0", seeds: null },
  bun_sesame: { top: ["#E3A456", "#B56A24"], cut: "#F6D7A0", seeds: "#FBEBC4" },
  bun_brown: { top: ["#9A6334", "#5E3517"], cut: "#D7B184", seeds: "#E9D3A8" },
} as const;


const SEEDS = [
  [62, 40, -20],
  [92, 26, 10],
  [124, 22, -5],
  [156, 28, 25],
  [184, 44, -15],
  [80, 58, 30],
  [140, 50, -30],
  [110, 44, 15],
  [170, 66, 5],
];

/*
 * A sandwich's bread: a scored baguette or a
 * toast slice.
 */
type Bread = "bread_baguette" | "bread_toast" | "bread_tortilla" | "bread_saj" | "bread_hotdog";

const CHAR = [
  [48, 22],
  [96, 14],
  [150, 20],
  [196, 30],
  [72, 40],
  [128, 36],
  [176, 44],
];

function BreadTop({ art }: { art: Bread }) {
  if (art === "bread_tortilla" || art === "bread_saj") {
    const thin = art === "bread_saj";

    return (
      <svg viewBox="0 0 240 60" className="block w-full" aria-hidden="true">
        <path d={thin ? "M4 56 Q8 20 120 16 Q232 20 236 56 Z" : "M8 56 Q10 6 120 4 Q230 6 232 56 Z"} fill={thin ? "#EAD3A2" : "#F1D9A6"} />
        <path d={thin ? "M10 56 Q60 44 120 46 Q180 44 230 56" : "M14 56 Q60 38 120 40 Q180 38 226 56"} fill="none" stroke="#D9B77A" strokeWidth="3" />
        {CHAR.map(([x, y]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={thin ? y + 12 : y} rx="7" ry="3.5" fill="#C99357" opacity="0.7" />
        ))}
      </svg>
    );
  }

  if (art === "bread_hotdog") {
    return (
      <svg viewBox="0 0 240 56" className="block w-full" aria-hidden="true">
        <path d="M6 52 Q2 14 40 10 H200 Q238 14 234 52 Z" fill="#D9893F" />
        <path d="M30 22 Q120 8 210 22" stroke="#F0B46E" strokeWidth="6" fill="none" strokeLinecap="round" opacity="0.6" />
      </svg>
    );
  }

  if (art === "bread_toast") {
    return (
      <svg viewBox="0 0 240 70" className="block w-full" aria-hidden="true">
        <path d="M14 66 V30 Q14 6 60 6 Q90 6 100 18 Q120 4 160 6 Q226 8 226 34 V66 Z" fill="#C88A44" />
        <path d="M24 66 V34 Q24 16 62 16 Q90 16 100 28 Q122 14 160 16 Q216 18 216 38 V66 Z" fill="#F4DDB0" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 240 60" className="block w-full" aria-hidden="true">
      <path d="M6 54 Q4 14 60 8 Q120 2 180 8 Q236 14 234 54 Z" fill="#D9A15A" />
      {[50, 95, 140, 185].map((x) => (
        <path key={x} d={`M${x - 16} 34 Q${x} 18 ${x + 16} 24`} stroke="#F2D19A" strokeWidth="5" fill="none" strokeLinecap="round" />
      ))}
      <ellipse cx="80" cy="18" rx="34" ry="5" fill="#fff" opacity="0.2" />
    </svg>
  );
}

function BreadBottom({ art }: { art: Bread }) {
  return (
    <svg viewBox="0 0 240 30" className="block w-full" aria-hidden="true">
      {art === "bread_tortilla" || art === "bread_saj" ? (
        <path d="M6 4 H234 Q232 22 200 26 H40 Q8 22 6 4Z" fill={art === "bread_saj" ? "#EAD3A2" : "#F1D9A6"} stroke="#D9B77A" strokeWidth="2" />
      ) : art === "bread_hotdog" ? (
        <>
          <path d="M8 4 H232 Q236 22 204 26 H36 Q4 22 8 4Z" fill="#C97A34" />
          <rect x="14" y="2" width="212" height="6" rx="3" fill="#F2D19A" />
        </>
      ) : art === "bread_toast" ? (
        <>
          <rect x="14" y="2" width="212" height="26" rx="4" fill="#C88A44" />
          <rect x="24" y="2" width="192" height="18" rx="3" fill="#F4DDB0" />
        </>
      ) : (
        <>
          <path d="M8 4 H232 Q236 20 210 26 H30 Q4 20 8 4Z" fill="#C98C46" />
          <rect x="12" y="2" width="216" height="6" rx="3" fill="#F2D19A" />
        </>
      )}
    </svg>
  );
}

export function BunTop({ art }: { art: BreadArt }) {
  if (art.startsWith("bread_")) {
    return <BreadTop art={art as Bread} />;
  }

  const bun = BUN[art as keyof typeof BUN];
  const id = `mr-bun-${art}`;

  return (
    <svg viewBox="0 0 240 100" className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={bun.top[0]} />
          <stop offset="1" stopColor={bun.top[1]} />
        </linearGradient>
      </defs>
      <path d="M10 90 Q10 10 120 6 Q230 10 230 90 Q230 98 218 98 H22 Q10 98 10 90Z" fill={`url(#${id})`} />
      <ellipse cx="86" cy="30" rx="38" ry="10" fill="#fff" opacity="0.18" transform="rotate(-12 86 30)" />
      {bun.seeds &&
        SEEDS.map(([x, y, turn]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="5" ry="2.4" fill={bun.seeds!} transform={`rotate(${turn} ${x} ${y})`} />)}
    </svg>
  );
}

export function BunBottom({ art }: { art: BreadArt }) {
  if (art.startsWith("bread_")) {
    return <BreadBottom art={art as Bread} />;
  }

  const bun = BUN[art as keyof typeof BUN];

  return (
    <svg viewBox="0 0 240 40" className="block w-full" aria-hidden="true">
      <path d="M14 4 H226 Q234 4 232 12 Q226 36 196 38 H44 Q14 36 8 12 Q6 4 14 4Z" fill={bun.top[1]} />
      <rect x="12" y="4" width="216" height="7" rx="3.5" fill={bun.cut} />
    </svg>
  );
}

/*
 * `crop`: just the middle of the layer, larger
 * (the ingredient's icon in its tile).
 */
function Layer({ height, crop = false, children }: { height: number; crop?: boolean; children: ReactNode }) {
  return (
    <svg viewBox={crop ? `78 -6 84 ${height + 12}` : `0 0 240 ${height}`} className={`block w-full ${crop ? "overflow-hidden" : "overflow-visible"}`} aria-hidden="true">
      {children}
    </svg>
  );
}

const wave = (y: number, amp: number, step = 20) => {
  let path = `M4 ${y}`;

  for (let x = 4; x < 236; x += step) {
    path += ` Q${x + step / 2} ${y + (Math.round(x / step) % 2 ? amp : -amp)} ${x + step} ${y}`;
  }

  return path;
};

function BurgerLayerArt({ art, crop = false }: { art: LayerArt; crop?: boolean }) {
  const height = art in BURGER_STACK ? BURGER_STACK[art as keyof typeof BURGER_STACK].height : 14;

  switch (art) {
    case "patty_beef":
      return (
        <Layer height={height} crop={crop}>
          <path d="M8 9 Q6 2 20 2 H220 Q234 2 232 9 V21 Q234 28 220 28 H20 Q6 28 8 21Z" fill="#5A311E" />
          {[40, 80, 120, 160, 200].map((x) => (
            <path key={x} d={`M${x - 14} 10 L${x + 10} 20`} stroke="#3A1E12" strokeWidth="3" strokeLinecap="round" />
          ))}
          <path d="M14 6 H226" stroke="#7A4A31" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        </Layer>
      );
    case "sausage":
      return (
        <Layer height={height} crop={crop}>
          <rect x="0" y="2" width="240" height="20" rx="10" fill="#9C4A2E" />
          {[40, 80, 120, 160, 200].map((x) => (
            <path key={x} d={`M${x - 8} 6 L${x + 6} 18`} stroke="#5E2A18" strokeWidth="3" strokeLinecap="round" />
          ))}
          <path d="M12 7 H228" stroke="#C9714C" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
        </Layer>
      );
    case "patty_chicken":
      return (
        <Layer height={height} crop={crop}>
          <rect x="6" y="3" width="228" height="24" rx="12" fill="#D9973A" />
          {Array.from({ length: 14 }, (_, index) => (
            <circle key={index} cx={14 + index * 16} cy={index % 2 ? 5 : 25} r="5" fill="#EBB45A" />
          ))}
          <path d="M20 15 H220" stroke="#F3C875" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
        </Layer>
      );
    case "cheese_cheddar":
    case "cheese_swiss": {
      const fill = art === "cheese_cheddar" ? "#F6B400" : "#F1DE93";

      return (
        <Layer height={height} crop={crop}>
          <rect x="2" y="0" width="236" height="7" rx="2" fill={fill} />
          <path d={`M24 6 L34 20 L44 6 M96 6 L106 22 L116 6 M168 6 L178 18 L188 6`} fill={fill} />
          {art === "cheese_swiss" && [60, 140, 200].map((x) => <circle key={x} cx={x} cy="3.5" r="2.2" fill="#D9C26A" />)}
        </Layer>
      );
    }
    case "lettuce":
      return (
        <Layer height={height} crop={crop}>
          <path d={`${wave(6, 5)} V12 H4 Z`} fill="#5DB236" />
          <path d={`${wave(10, 4, 16)}`} stroke="#3F8C22" strokeWidth="2" fill="none" />
        </Layer>
      );
    case "tomato":
      return (
        <Layer height={height} crop={crop}>
          {[48, 120, 192].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="7" rx="44" ry="7" fill="#D8332A" />
              <ellipse cx={x} cy="6" rx="34" ry="4.5" fill="#F1645A" />
              <circle cx={x - 12} cy="6" r="1.6" fill="#FCE3A0" />
              <circle cx={x + 10} cy="6" r="1.6" fill="#FCE3A0" />
            </g>
          ))}
        </Layer>
      );
    case "onion":
      return (
        <Layer height={height} crop={crop}>
          {[44, 92, 140, 188].map((x) => (
            <ellipse key={x} cx={x} cy="5" rx="30" ry="4" fill="none" stroke="#C59AD0" strokeWidth="3" />
          ))}
        </Layer>
      );
    case "pickles":
      return (
        <Layer height={height} crop={crop}>
          {[40, 86, 132, 178, 214].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="5" rx="20" ry="4.5" fill="#7FA63A" />
              <circle cx={x - 6} cy="5" r="1.2" fill="#C6DD8A" />
              <circle cx={x + 6} cy="5" r="1.2" fill="#C6DD8A" />
            </g>
          ))}
        </Layer>
      );
    case "jalapeno":
      return (
        <Layer height={height} crop={crop}>
          {[36, 76, 116, 156, 196].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="5" rx="16" ry="4.5" fill="#2F7D2A" />
              <ellipse cx={x} cy="5" rx="9" ry="2.2" fill="#A9D46E" />
            </g>
          ))}
        </Layer>
      );
    case "bacon":
      return (
        <Layer height={height} crop={crop}>
          <path d={`${wave(4, 3, 24)} V10 H4 Z`} fill="#B2392F" />
          <path d={wave(7, 3, 24)} stroke="#F4B9A3" strokeWidth="2" fill="none" />
        </Layer>
      );
    case "egg":
      return (
        <Layer height={height} crop={crop}>
          <path d="M20 10 Q10 2 40 2 Q90 -2 120 3 Q170 -1 210 3 Q234 4 222 12 Q200 16 120 15 Q40 16 20 10Z" fill="#FFF7E6" />
          <ellipse cx="120" cy="6" rx="22" ry="5.5" fill="#F9B21B" />
        </Layer>
      );
    case "mushroom":
      return (
        <Layer height={height} crop={crop}>
          {[44, 100, 156, 208].map((x) => (
            <path key={x} d={`M${x - 22} 9 Q${x} -4 ${x + 22} 9 Z M${x - 5} 9 V12 H${x + 5} V9`} fill="#B98F66" />
          ))}
        </Layer>
      );
    case "turkey":
      return (
        <Layer height={height} crop={crop}>
          <path d={`${wave(5, 4, 30)} V12 H4 Z`} fill="#E8A6A0" />
          <path d={wave(7, 3, 30)} stroke="#F6CFC9" strokeWidth="2" fill="none" />
        </Layer>
      );
    case "sauce":
      return (
        <Layer height={height} crop={crop}>
          <path d={wave(4, 3, 18)} stroke="#F08A3A" strokeWidth="5" fill="none" strokeLinecap="round" />
        </Layer>
      );
    default:
      return null;
  }
}

/* ------------------------------------------
 * PIZZA
 * ------------------------------------------ */

const BOWL_BASE: Record<string, { fill: string; bits: string; leafy?: boolean }> = {
  base_greens: { fill: "#5DB236", bits: "#3F8C22", leafy: true },
  base_rice: { fill: "#F7F3E8", bits: "#E4DCC6" },
  base_quinoa: { fill: "#EAD9AC", bits: "#C9A86A" },
  base_brown_rice: { fill: "#C9AE82", bits: "#A88B5E" },
  base_bulgur: { fill: "#D9B77A", bits: "#B48F4E" },
  base_romaine: { fill: "#8CC152", bits: "#6BA13A", leafy: true },
  base_kale: { fill: "#2F6B3A", bits: "#1F4F29", leafy: true },
  base_spinach: { fill: "#3E7D32", bits: "#2A5E22", leafy: true },
  base_pasta: { fill: "#F2D27A", bits: "#D9B456" },
  base_spaghetti: { fill: "#F2D27A", bits: "#D9B456" },
  base_penne: { fill: "#F0CB6C", bits: "#D2A84A" },
  base_fettuccine: { fill: "#F4D684", bits: "#DDBB62" },
  base_fusilli: { fill: "#EFC965", bits: "#D0A443" },
  base_wholewheat: { fill: "#C9A06A", bits: "#A9804A" },
  base_gnocchi: { fill: "#F3E2B0", bits: "#DCC48A" },
  base_ravioli: { fill: "#F6DE9A", bits: "#DDBF6C" },
  base_crepe: { fill: "#F3D79B", bits: "#D9A95E" },
  base_crepe_choc: { fill: "#7A4A2E", bits: "#5A3320" },
  base_crepe_wheat: { fill: "#D6AE77", bits: "#B48850" },
  base_crepe_red: { fill: "#B23A3A", bits: "#8C2626" },
  base_waffle: { fill: "#E3A456", bits: "#B97A33" },
  base_waffle_choc: { fill: "#6B3E26", bits: "#4A2A18" },
  base_waffle_wheat: { fill: "#C99A62", bits: "#A57846" },
  base_pancake: { fill: "#E8B46A", bits: "#C98A3E" },
  base_pancake_choc: { fill: "#7A4A2E", bits: "#5A3320" },
  base_pancake_wheat: { fill: "#CFA36D", bits: "#AE8150" },
  base_fries: { fill: "#F2C14E", bits: "#D9A030" },
  base_fries_curly: { fill: "#E9B24A", bits: "#C98D2A" },
  base_fries_wedges: { fill: "#E0A14A", bits: "#B97A2E" },
  base_fries_sweet: { fill: "#E58A3A", bits: "#C26A22" },
  base_fries_waffle: { fill: "#EDBA55", bits: "#CC9433" },
  base_omelette: { fill: "#F6D65A", bits: "#E3B53A" },
  base_omelette_white: { fill: "#FBF6E6", bits: "#E8DFC4" },
  base_taco_soft: { fill: "#EFD08E", bits: "#D2AE66" },
  base_taco_crispy: { fill: "#E6B65A", bits: "#C8933A" },
  base_taco_flour: { fill: "#F5E3BE", bits: "#DBC394" },
};

/*
 * Pasta shows on top of its sauce: long
 * strands, or short pieces.
 */
const PASTA_SHAPE: Record<string, "long" | "short"> = {
  base_spaghetti: "long",
  base_fettuccine: "long",
  base_wholewheat: "short",
  base_penne: "short",
  base_fusilli: "short",
  base_gnocchi: "short",
  base_ravioli: "short",
  base_pasta: "short",
};

/*
 * Small pieces scattered on a plate (fruit,
 * crumbs, cheese, meat…), by colour.
 */
const BIT_COLOR: Record<string, string> = {
  bit_strawberry: "#E0505E",
  bit_banana: "#F3E3A0",
  bit_blueberry: "#3B4A8C",
  bit_kiwi: "#8BBF3F",
  bit_mango: "#F6B73C",
  bit_berries: "#8E2A5A",
  bit_chocolate: "#3E2418",
  bit_nuts: "#C9A27E",
  bit_pistachio: "#9DBB6A",
  bit_marshmallow: "#FFEFF3",
  bit_cookie: "#3B2F2A",
  bit_biscuit: "#C8874A",
  bit_coconut: "#FFFFFF",
  bit_sprinkles: "#E85D75",
  bit_vanilla: "#F6EBD0",
  bit_cream: "#FFFDF6",
  bit_butter: "#F7E08A",
  bit_cheese: "#F2B33D",
  bit_cheese_white: "#FAF7EE",
  bit_ham: "#E9A3A0",
  bit_bacon: "#B5523B",
  bit_sausage: "#9C4A2E",
  bit_meat: "#6B3A22",
  bit_chicken: "#E8C08A",
  bit_shrimp: "#F4A27A",
  bit_fish: "#F3E3C9",
  bit_beans: "#3A2320",
  bit_tomato: "#E2483B",
  bit_onion: "#E9D8F0",
  bit_pepper: "#3FA34D",
  bit_jalapeno: "#4E9A2E",
  bit_mushroom: "#C9A784",
  bit_spinach: "#2F6B3A",
  bit_herb: "#4CAF50",
  bit_lettuce: "#7CC04B",
  bit_corn: "#F6C945",
  bit_olive: "#2B2B2B",
  bit_salsa: "#D33B24",
  bit_guac: "#7FB241",
  bit_sourcream: "#FAF7F0",
  bit_peas: "#7BB342",
  bit_seeds: "#E9DDBF",
};

const SAUCE_COLOR: Record<string, string> = {
  sauce_tomato: "#D33B24",
  sauce_white: "#F6EFDD",
  sauce_pesto: "#5E8C31",
  sauce_bbq: "#6B2A16",
  sauce_buffalo: "#E0662A",
  sauce_spicy: "#B8231A",
  sauce_garlic: "#F3EBD3",
  sauce_oil: "#E2C15A",
  sauce_rose: "#E77B63",
  sauce_bolognese: "#8B3A1F",
  sauce_zaatar: "#6E6A2C",
  sauce_zaatar_cheese: "#A9A35A",
  sauce_akkawi: "#F5EBC8",
  sauce_muhammara: "#B5401F",
  sauce_lahm: "#8A3B1F",
  sauce_kishk: "#E6D3A3",
  sauce_labneh: "#FAF5EA",
  sauce_spinach: "#3E7D32",
  sauce_egg: "#F6D65A",
  spread_hazelnut: "#5A3320",
  spread_whitechoc: "#F4EAD5",
  spread_biscuit: "#B97A3E",
  spread_pistachio: "#9DBB6A",
  spread_strawberry: "#C8263E",
  spread_honey: "#E3A72F",
  spread_peanut: "#C68B4E",
  spread_caramel: "#C98A3A",
  spread_maple: "#A8581C",
  sauce_cheese: "#F2B33D",
  sauce_ketchup: "#C8261E",
  sauce_ranch: "#F4F1E6",
};

/*
 * A crust: how wide its rim and how golden.
 */
const CRUST: Record<string, { rim: number; outer: string; inner: string }> = {
  crust_classic: { rim: 18, outer: "#D99A4E", inner: "#EDC07A" },
  crust_thin: { rim: 9, outer: "#D69243", inner: "#E8B86C" },
  crust_thick: { rim: 26, outer: "#CF8C3F", inner: "#EBBD74" },
  crust_stuffed: { rim: 28, outer: "#D99A4E", inner: "#FFE7A3" },
  crust_wholewheat: { rim: 18, outer: "#A86B35", inner: "#C99A62" },
  crust_glutenfree: { rim: 16, outer: "#E0B070", inner: "#F1D29A" },
};

/*
 * A salad bowl from above: the rim, the base
 * (greens, rice, quinoa) and the dressing.
 */
export function BowlBase({ base, drizzle, overlay = false, sauce = null }: { base: string | null; drizzle: boolean; overlay?: boolean; sauce?: string | null }) {
  const look = base ? BOWL_BASE[base] : null;

  return (
    <svg viewBox="0 0 240 240" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
      {!overlay && (
        <>
          <circle cx="120" cy="120" r="116" fill="#FFFFFF" />
          <circle cx="120" cy="120" r="116" fill="none" stroke="#E6E1D8" strokeWidth="4" />
          <circle cx="120" cy="120" r="100" fill="#F3EFE7" />
        </>
      )}
      {look && (
        <g key={base} className="mr-sauce-spread" style={{ transformOrigin: "120px 120px" }}>
          <circle cx="120" cy="120" r="98" fill={look.fill} />
          {Array.from({ length: 40 }, (_, index) => {
            const angle = index * 2.4;
            const radius = 12 + ((index * 37) % 80);

            return <circle key={index} cx={120 + Math.cos(angle) * radius} cy={120 + Math.sin(angle) * radius} r={look.leafy ? 7 : 2.4} fill={look.bits} opacity="0.8" />;
          })}
        </g>
      )}
      {sauce && <circle key={sauce} className="mr-sauce-spread" cx="120" cy="120" r="66" fill={SAUCE_COLOR[sauce] ?? "#D33B24"} opacity="0.82" style={{ transformOrigin: "120px 120px" }} />}
      {look && base && PASTA_SHAPE[base] && (
        <g key={`n-${base}`} className="mr-cheese-melt" fill="none" stroke={look.fill} strokeLinecap="round" opacity="0.95">
          {Array.from({ length: PASTA_SHAPE[base] === "long" ? 12 : 22 }, (_, index) => {
            const angle = index * 2.39;
            const radius = 10 + ((index * 29) % 64);
            const x = 120 + Math.cos(angle) * radius;
            const y = 120 + Math.sin(angle) * radius;

            return PASTA_SHAPE[base] === "long" ? (
              <path key={index} d={`M${x - 34} ${y} Q${x - 10} ${y - 26} ${x + 12} ${y - 4} T${x + 40} ${y + 6}`} strokeWidth={base === "base_fettuccine" ? 9 : 5} stroke={index % 3 ? look.fill : look.bits} />
            ) : (
              <rect key={index} x={x - 13} y={y - 6} width="26" height="12" rx="6" fill={index % 3 ? look.fill : look.bits} stroke="none" transform={`rotate(${(index * 53) % 180} ${x} ${y})`} />
            );
          })}
        </g>
      )}
      {drizzle && (
        <path
          className="mr-cheese-melt"
          d="M44 92 L76 150 L104 84 L132 156 L160 86 L188 148"
          fill="none"
          stroke="#FFF8E1"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />
      )}
    </svg>
  );
}

export function PizzaBase({ sauce, cheese, crust = null }: { sauce: string | null; cheese: boolean; crust?: string | null }) {
  const look = CRUST[crust ?? "crust_classic"] ?? CRUST.crust_classic;
  const dough = 116 - look.rim;

  return (
    <svg viewBox="0 0 240 240" className="absolute inset-0 size-full" aria-hidden="true">
      <circle cx="120" cy="120" r="116" fill={look.outer} className="transition-[fill] duration-300" />
      <circle cx="120" cy="120" r={116 - look.rim / 2.4} fill={look.inner} className="transition-all duration-300" />
      <circle cx="120" cy="120" r={dough} fill="#F6DCA6" className="transition-all duration-300" />
      {sauce && <circle key={sauce} className="mr-sauce-spread" cx="120" cy="120" r={dough - 2} fill={SAUCE_COLOR[sauce] ?? SAUCE_COLOR.sauce_tomato} style={{ transformOrigin: "120px 120px" }} />}
      {cheese && (
        <g className="mr-cheese-melt" fill="#FFF0B8" opacity="0.92">
          {[
            [86, 82, 30, 22],
            [150, 84, 32, 24],
            [120, 128, 40, 28],
            [78, 150, 28, 22],
            [160, 156, 30, 24],
            [120, 70, 22, 14],
            [56, 112, 18, 16],
            [184, 118, 18, 18],
          ].map(([x, y, rx, ry]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={rx} ry={ry} />
          ))}
        </g>
      )}
    </svg>
  );
}

export function ToppingPiece({ art }: { art: LayerArt }) {
  if (art in BIT_COLOR) {
    const color = BIT_COLOR[art];

    return (
      <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
        <path d="M6 12 Q8 4 16 5 Q25 6 25 14 Q26 23 17 25 Q7 26 5 19 Q4 15 6 12Z" fill={color} stroke="#0000001F" strokeWidth="1.2" />
        <ellipse cx="12" cy="11" rx="4" ry="2.2" fill="#FFFFFF" opacity="0.35" />
      </svg>
    );
  }

  switch (art) {
    case "pepperoni":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <circle cx="15" cy="15" r="13" fill="#B3261E" />
          <circle cx="10" cy="11" r="2" fill="#7E1712" />
          <circle cx="19" cy="17" r="2.4" fill="#7E1712" />
          <circle cx="13" cy="20" r="1.5" fill="#E06A57" />
        </svg>
      );
    case "mushroom_slice":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <path d="M3 16 Q15 0 27 16 Z" fill="#C9A47F" />
          <path d="M12 16 V24 H18 V16" fill="#E8D3B8" />
        </svg>
      );
    case "olive":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <circle cx="15" cy="15" r="9" fill="none" stroke="#222" strokeWidth="5" />
        </svg>
      );
    case "pepper":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <path d="M4 20 Q15 4 26 20" fill="none" stroke="#2E8B3A" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    case "red_onion":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <path d="M4 20 Q15 2 26 20" fill="none" stroke="#9B4F96" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case "basil":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <path d="M4 22 Q6 6 26 6 Q24 24 4 22 Z" fill="#2F8F3E" />
          <path d="M6 20 L22 9" stroke="#1E6A2B" strokeWidth="1.4" />
        </svg>
      );
    case "corn":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          {[
            [10, 10],
            [18, 9],
            [14, 16],
            [21, 18],
            [9, 20],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3.2" fill="#F6C83A" />
          ))}
        </svg>
      );
    case "chicken":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <rect x="5" y="8" width="20" height="14" rx="5" fill="#C98A47" />
          <path d="M8 12 H22" stroke="#E2B07A" strokeWidth="2" />
        </svg>
      );
    case "avocado":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <ellipse cx="15" cy="16" rx="11" ry="13" fill="#3E6B2E" />
          <ellipse cx="15" cy="16" rx="9" ry="11" fill="#C9DE7A" />
          <circle cx="15" cy="19" r="5" fill="#8A5A34" />
        </svg>
      );
    case "egg_half":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <ellipse cx="15" cy="15" rx="12" ry="10" fill="#FFF9EC" />
          <circle cx="15" cy="15" r="5.5" fill="#F9B21B" />
        </svg>
      );
    case "cherry_tomato":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <circle cx="15" cy="16" r="10" fill="#D8332A" />
          <circle cx="11" cy="12" r="2.5" fill="#F58A7F" />
          <path d="M12 6 L15 9 L18 6" stroke="#3F8C22" strokeWidth="2" fill="none" />
        </svg>
      );
    case "cucumber":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <circle cx="15" cy="15" r="11" fill="#3F8C3A" />
          <circle cx="15" cy="15" r="9" fill="#D7EBA8" />
          {[0, 1, 2, 3, 4].map((seed) => (
            <circle key={seed} cx={15 + Math.cos(seed * 1.26) * 4} cy={15 + Math.sin(seed * 1.26) * 4} r="1" fill="#9BBE5E" />
          ))}
        </svg>
      );
    case "chickpeas":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          {[
            [10, 11],
            [19, 10],
            [15, 18],
            [22, 19],
            [8, 20],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill="#E2C38A" stroke="#C9A35E" strokeWidth="1" />
          ))}
        </svg>
      );
    case "salmon":
      return (
        <svg viewBox="0 0 30 30" className="size-full" aria-hidden="true">
          <rect x="4" y="9" width="22" height="12" rx="4" fill="#F28A5B" />
          {[9, 14, 19].map((x) => (
            <path key={x} d={`M${x} 10 Q${x + 3} 15 ${x} 20`} stroke="#FCD3BF" strokeWidth="1.6" fill="none" />
          ))}
        </svg>
      );
    default:
      return null;
  }
}

/* ------------------------------------------
 * GLASS (drinks) AND CUP (ice cream)
 * ------------------------------------------ */

export interface GlassFill {
  key: string;
  color: string;
}

/*
 * A tall glass filling from the bottom, ice
 * floating, cream on top, a straw.
 */
/*
 * A plate seen from above with the dish on it:
 * a folded crepe, a waffle, a pancake stack, a
 * pile of fries, an omelette or tacos, in the
 * chosen base's colour, the spread on top.
 */
export function PlateBase({ kind, base, sauce }: { kind: string; base: string | null; sauce: string | null }) {
  const look = BOWL_BASE[base ?? ""] ?? { fill: "#F3D79B", bits: "#D9A95E" };
  const spread = sauce ? (SAUCE_COLOR[sauce] ?? "#5A3320") : null;

  return (
    <svg viewBox="0 0 240 240" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
      <circle cx="120" cy="120" r="116" fill="#FFFFFF" />
      <circle cx="120" cy="120" r="104" fill="none" stroke="#ECE6DC" strokeWidth="3" />
      <g key={base} className="mr-sauce-spread" style={{ transformOrigin: "120px 120px" }}>
        {kind === "crepe" && (
          <>
            <circle cx="120" cy="120" r="94" fill={look.fill} />
            <path d="M40 72 Q120 150 200 72 Q214 160 120 212 Q26 160 40 72Z" fill={look.bits} opacity="0.35" />
            {spread && <circle cx="120" cy="116" r="62" fill={spread} opacity="0.9" />}
          </>
        )}
        {kind === "waffle" && (
          <>
            <rect x="34" y="34" width="172" height="172" rx="40" fill={look.fill} />
            {[0, 1, 2, 3, 4].map((line) => (
              <g key={line} stroke={look.bits} strokeWidth="7">
                <line x1={52 + line * 34} y1="40" x2={52 + line * 34} y2="200" />
                <line x1="40" y1={52 + line * 34} x2="200" y2={52 + line * 34} />
              </g>
            ))}
            {spread && <path d="M70 90 Q120 50 170 90 Q190 140 150 160 Q110 180 80 150 Q56 120 70 90Z" fill={spread} opacity="0.88" />}
          </>
        )}
        {kind === "pancake" && (
          <>
            <circle cx="128" cy="128" r="84" fill={look.bits} />
            <circle cx="120" cy="120" r="84" fill={look.fill} />
            <circle cx="120" cy="120" r="70" fill="none" stroke={look.bits} strokeWidth="3" opacity="0.5" />
            {spread && <path d="M70 110 Q90 60 150 70 Q196 90 176 140 Q160 176 112 170 Q64 160 70 110Z" fill={spread} opacity="0.85" />}
          </>
        )}
        {kind === "fries" && (
          <>
            {Array.from({ length: 34 }, (_, index) => {
              const angle = index * 2.39;
              const radius = 8 + ((index * 23) % 66);

              return (
                <rect
                  key={index}
                  x={120 + Math.cos(angle) * radius - 7}
                  y={120 + Math.sin(angle) * radius - 26}
                  width="14"
                  height="52"
                  rx="4"
                  fill={index % 3 ? look.fill : look.bits}
                  transform={`rotate(${(index * 47) % 180} ${120 + Math.cos(angle) * radius} ${120 + Math.sin(angle) * radius})`}
                />
              );
            })}
            {spread && <path d="M84 100 Q120 70 160 100 Q170 140 130 150 Q90 156 84 120Z" fill={spread} opacity="0.9" />}
          </>
        )}
        {kind === "omelette" && (
          <>
            <path d="M28 128 Q30 52 120 44 Q210 52 212 128 Q210 150 120 152 Q30 150 28 128Z" fill={look.fill} />
            {[60, 100, 150, 180].map((x) => (
              <ellipse key={x} cx={x} cy={90 + (x % 3) * 12} rx="10" ry="6" fill={look.bits} opacity="0.55" />
            ))}
            {spread && <path d="M40 128 Q120 112 200 128" stroke={spread} strokeWidth="8" fill="none" strokeLinecap="round" />}
          </>
        )}
        {kind === "tacos" && (
          <>
            {[60, 120, 180].map((x) => (
              <g key={x}>
                <path d={`M${x - 30} 60 Q${x - 38} 120 ${x} 186 Q${x + 38} 120 ${x + 30} 60 Z`} fill={look.fill} stroke={look.bits} strokeWidth="5" />
                <path d={`M${x - 20} 70 Q${x} 160 ${x + 20} 70`} fill={look.bits} opacity="0.25" />
              </g>
            ))}
            {spread && [60, 120, 180].map((x) => <path key={`s${x}`} d={`M${x - 16} 90 Q${x} 110 ${x + 16} 90`} stroke={spread} strokeWidth="6" fill="none" strokeLinecap="round" />)}
          </>
        )}
      </g>
    </svg>
  );
}

/*
 * Hot coffee in a mug, filled from the bottom,
 * the foam or cream on top.
 */
export function CoffeeMug({ fills, top }: { fills: GlassFill[]; top: boolean }) {
  const inner = { top: 66, bottom: 214 };
  const slice = fills.length ? (inner.bottom - inner.top) / Math.max(fills.length, 2) : 0;

  return (
    <svg viewBox="0 0 240 240" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <clipPath id="mr-mug">
          <path d="M46 60 H170 V196 Q170 222 142 222 H74 Q46 222 46 196 Z" />
        </clipPath>
      </defs>
      <path d="M170 92 Q214 92 212 132 Q210 170 170 170" fill="none" stroke="#F4EFE7" strokeWidth="16" />
      <path d="M40 54 H176 V198 Q176 230 144 230 H72 Q40 230 40 198 Z" fill="#F7F3EC" stroke="#E2DACD" strokeWidth="3" />
      <g clipPath="url(#mr-mug)">
        <rect x="0" y="0" width="240" height="240" fill="#3B2416" opacity="0.08" />
        {fills.map((fill, index) => (
          <rect key={fill.key} className="mr-fill-up" x="0" y={inner.bottom - slice * (index + 1)} width="240" height={slice + 1} fill={fill.color} style={{ transformOrigin: `120px ${inner.bottom - slice * index}px` }} />
        ))}
      </g>
      {top && <path className="mr-layer-drop" d="M46 66 Q60 40 92 50 Q118 32 144 50 Q170 42 170 66 Z" fill="#FBF4E6" stroke="#EADFCB" strokeWidth="2" />}
      <path d="M58 76 V200" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" opacity="0.5" />
      {[90, 120, 150].map((x) => (
        <path key={x} className="mr-steam" d={`M${x} 40 Q${x - 10} 26 ${x} 14 Q${x + 10} 2 ${x} -10`} stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.6" />
      ))}
    </svg>
  );
}

export function DrinkGlass({ fills, ice, top }: { fills: GlassFill[]; ice: boolean; top: boolean }) {
  const inner = { top: 46, bottom: 228, left: 44, right: 196 };
  const height = inner.bottom - inner.top;
  const slice = fills.length ? height / Math.max(fills.length, 2) : 0;

  return (
    <svg viewBox="0 0 240 240" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        <clipPath id="mr-glass">
          <path d="M40 40 H200 L184 232 Q182 236 176 236 H64 Q58 236 56 232 Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#mr-glass)">
        <rect x="0" y="0" width="240" height="240" fill="#FFFFFF" opacity="0.35" />
        {fills.map((fill, index) => (
          <rect key={fill.key} className="mr-fill-up" x="0" y={inner.bottom - slice * (index + 1)} width="240" height={slice + 1} fill={fill.color} style={{ transformOrigin: `120px ${inner.bottom - slice * index}px` }} />
        ))}
        {ice &&
          [
            [80, 70],
            [130, 86],
            [100, 118],
            [150, 130],
          ].map(([x, y]) => <rect key={`${x}-${y}`} className="mr-topping-drop" x={x} y={y} width="30" height="30" rx="6" fill="#E6F4FB" opacity="0.75" stroke="#FFFFFF" strokeWidth="2" />)}
      </g>
      {top && <path className="mr-layer-drop" d="M44 46 Q50 6 90 16 Q120 -6 150 16 Q192 6 196 46 Z" fill="#FFFDF6" stroke="#EFE7D6" strokeWidth="2" />}
      <path d="M40 40 H200 L184 232 Q182 236 176 236 H64 Q58 236 56 232 Z" fill="none" stroke="#FFFFFF" strokeWidth="4" opacity="0.9" />
      <path d="M58 60 L66 210" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" opacity="0.35" />
      <path d="M150 -10 L132 150" stroke="#E85D75" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

/*
 * A waffle cup with scoops on top, sauce
 * dripping, toppings scattered.
 */
export function SundaeCup({ scoops, drips, garnish }: { scoops: GlassFill[]; drips: string[]; garnish: string[] }) {
  const placed = scoops.slice(0, 3);
  const spots = [
    [120, 116],
    [92, 92],
    [148, 88],
  ];

  return (
    <svg viewBox="0 0 240 240" className="absolute inset-0 size-full overflow-visible" aria-hidden="true">
      <path d="M58 132 H182 L158 232 H82 Z" fill="#E2B66B" />
      {[0, 1, 2, 3].map((line) => (
        <path key={line} d={`M${70 + line * 26} 132 L${96 + line * 18} 232`} stroke="#C9964A" strokeWidth="3" />
      ))}
      {[0, 1, 2, 3].map((line) => (
        <path key={`b${line}`} d={`M${170 - line * 26} 132 L${144 - line * 18} 232`} stroke="#C9964A" strokeWidth="3" />
      ))}
      <rect x="52" y="124" width="136" height="14" rx="7" fill="#D4A256" />
      {placed.map((scoop, index) => (
        <circle key={scoop.key} className="mr-layer-drop" cx={spots[index][0]} cy={spots[index][1]} r={index === 0 ? 46 : 38} fill={scoop.color} stroke="#00000014" strokeWidth="2" />
      ))}
      {drips.map((drip) => (
        <path
          key={drip}
          className="mr-cheese-melt"
          d="M76 92 Q96 70 120 74 Q146 70 168 90 L166 112 Q160 118 156 108 L150 96 Q140 104 132 98 L128 118 Q122 124 118 114 L112 98 Q100 104 92 96 L88 110 Q82 116 80 106 Z"
          fill={drip === "sauce_choc" ? "#4A2A18" : "#C98A3A"}
          opacity="0.92"
        />
      ))}
      {garnish.includes("sprinkles") &&
        Array.from({ length: 16 }, (_, index) => (
          <rect key={index} className="mr-topping-drop" x={78 + ((index * 23) % 86)} y={62 + ((index * 17) % 46)} width="9" height="3" rx="1.5" fill={["#E85D75", "#4FB0E8", "#F6C83A", "#7BC96F"][index % 4]} transform={`rotate(${index * 37} ${82 + ((index * 23) % 86)} ${64 + ((index * 17) % 46)})`} style={{ animationDelay: `${index * 25}ms` }} />
        ))}
      {garnish.includes("nuts") &&
        Array.from({ length: 9 }, (_, index) => (
          <path key={index} className="mr-topping-drop" d={`M${84 + ((index * 29) % 78)} ${70 + ((index * 19) % 40)} l6 -4 l5 5 l-5 4 z`} fill="#C9A27E" style={{ animationDelay: `${index * 30}ms` }} />
        ))}
      {garnish.includes("wafer") && <rect className="mr-layer-drop" x="150" y="30" width="16" height="70" rx="3" fill="#E2B66B" stroke="#C9964A" strokeWidth="2" transform="rotate(18 158 65)" />}
      {garnish.includes("cream_top") && <path className="mr-layer-drop" d="M86 74 Q92 38 120 44 Q150 36 156 72 Z" fill="#FFFDF6" stroke="#EFE7D6" strokeWidth="2" />}
      {garnish.includes("cherry") && (
        <g className="mr-layer-drop">
          <path d="M120 30 Q126 14 138 8" stroke="#3F8C22" strokeWidth="3" fill="none" />
          <circle cx="120" cy="36" r="11" fill="#C8102E" />
          <circle cx="116" cy="32" r="3" fill="#F58A7F" />
        </g>
      )}
    </svg>
  );
}

/*
 * A small picture of the ingredient for its
 * tile in the picker.
 */
export function IngredientIcon({ art }: { art: LayerArt }) {
  if (art in SIZE_SCALE) {
    const scale = SIZE_SCALE[art as SizeArt];

    return (
      <span aria-hidden="true" className="relative flex size-11 items-center justify-center">
        <span className="absolute rounded-full bg-[radial-gradient(circle_at_40%_35%,#F7D58F,#E3A04B_60%,#B9692A)] shadow-sm ring-2 ring-[#C47A2C]/60" style={{ width: `${scale * 100}%`, height: `${scale * 100}%` }} />
        <span className="relative text-[0.7rem] font-black text-[#6B2F08]">{art.slice(5).toUpperCase()}</span>
      </span>
    );
  }

  if (isBun(art)) {
    return (
      <span className="block w-10">
        <BunTop art={art} />
      </span>
    );
  }

  if (art in GLASS_ROLE) {
    const info = GLASS_ROLE[art as keyof typeof GLASS_ROLE];

    if (info.role === "liquid") {
      return <span className="block h-9 w-7 rounded-b-lg border-2 border-white/80" style={{ background: `linear-gradient(to top, ${info.color} 70%, transparent 70%)` }} />;
    }

    if (info.role === "scoop") {
      return <span className="block size-8 rounded-full ring-2 ring-black/5" style={{ background: info.color }} />;
    }

    if (info.role === "ice") {
      return <span className="block size-6 rotate-12 rounded-md border-2 border-white bg-[#E6F4FB]" />;
    }

    if (art === "cherry") {
      return <span className="block size-6 rounded-full bg-[#C8102E] ring-2 ring-[#F58A7F]/60" />;
    }

    return <span className="block h-5 w-9 rounded-t-full" style={{ background: info.color }} />;
  }

  if (art.startsWith("crust_")) {
    const look = CRUST[art];

    return <span className="block size-9 rounded-full" style={{ background: `radial-gradient(circle, #F6DCA6 ${100 - look.rim * 1.6}%, ${look.inner} ${100 - look.rim * 1.6}%, ${look.outer} 100%)` }} />;
  }

  if (art in BOWL_BASE) {
    return <span className="block size-8 rounded-full ring-4 ring-white" style={{ background: BOWL_BASE[art].fill }} />;
  }

  if (art === "dressing") {
    return <span className="block h-2 w-9 rounded-full bg-[#F3E3B5]" />;
  }

  if (art in SAUCE_COLOR) {
    return <span className="block size-8 rounded-full ring-2 ring-white/60" style={{ background: SAUCE_COLOR[art] }} />;
  }

  if (art === "cheese_mozzarella") {
    return <span className="block size-8 rounded-[45%] bg-[#FFF0B8] ring-2 ring-[#F2D77B]" />;
  }

  if (art in BURGER_STACK) {
    return (
      <span className="flex w-12 items-center">
        <BurgerLayerArt art={art} crop />
      </span>
    );
  }

  return (
    <span className="block size-8">
      <ToppingPiece art={art} />
    </span>
  );
}

export function BurgerLayer({ art }: { art: LayerArt }) {
  return <BurgerLayerArt art={art} />;
}
