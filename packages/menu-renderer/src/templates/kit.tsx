import {
  useRef,
} from "react";

import type {
  CSSProperties,
  ReactNode,
} from "react";

import {
  Flame,
  Plus,
} from "lucide-react";

import {
  useDigital,
} from "../digital/digital-context";

import type {
  SectionView,
  SellableItem,
} from "../menu/menu-model";

import {
  brandLayout,
  logoZoom,
} from "../shared/brand-layout";

import {
  brandFont,
  showsOf,
} from "./kit-logic";

import {
  ItemPicture,
} from "../shared/ItemPicture";

import {
  MenuArt,
} from "../shared/MenuArt";

import {
  mediaUrl,
} from "../shared/media";

/*
 * ==========================================
 * SHARED PIECES OF THE SIX DESIGNS
 * ==========================================
 *
 * Each design composes these into its own
 * look; behaviour (open, add, prices, the
 * reveal animation) lives here once.
 */

/* ------------------------------------------
 * BRAND (logo, name or both)
 * ------------------------------------------ */

export interface BrandProps {
  /*
   * On a dark surface: the light logo version
   * if the owner gave one.
   */
  onDark?: boolean;
  logoClass?: string;
  nameClass?: string;
  className?: string;
  nameStyle?: CSSProperties;
  logoFrame?: boolean;
}

export function Brand({ onDark = false, logoClass = "size-16", nameClass = "", className = "", nameStyle, logoFrame = true }: BrandProps) {
  const { brand, mediaBase } = useDigital();
  const src = mediaUrl(onDark && brand.logoDarkUrl ? brand.logoDarkUrl : brand.logoUrl, mediaBase);
  const shows = showsOf(brand.mark, Boolean(src));
  const layout = brandLayout(brand.placement, "px");
  const frame = logoFrame && !layout.wide;

  return (
    <div className={layout.className ?? className}>
      {shows.logo && (
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden ${frame ? "rounded-full bg-(--mr-surface) shadow-sm" : ""} ${layout.wide ? "" : logoClass}`}
          style={{ ...layout.logoStyle, ...logoZoom(brand.scale) }}
        >
          <img src={src!} alt={shows.name ? "" : brand.name} className={`size-full object-contain ${frame ? "p-[14%]" : ""}`} />
        </div>
      )}
      {shows.name && (
        <h1 className={nameClass} style={{ ...brandFont, ...nameStyle }}>
          {brand.name}
        </h1>
      )}
    </div>
  );
}

/* ------------------------------------------
 * PICTURES
 * ------------------------------------------ */

export function Pic({ item, cutout = false, className = "", sizes }: { item: SellableItem; cutout?: boolean; className?: string; sizes?: string }) {
  const { mediaBase } = useDigital();

  return (
    <ItemPicture
      name={item.name}
      imageUrl={item.imageUrl}
      art={item.art}
      mediaBase={mediaBase}
      cutout={cutout}
      sizes={sizes}
      className={`${className} ${item.available ? "" : "grayscale"}`}
    />
  );
}

export function SectionPic({ section, cutout = false, className = "" }: { section: SectionView; cutout?: boolean; className?: string }) {
  const { mediaBase } = useDigital();
  const src = mediaUrl(section.imageUrl, mediaBase);

  if (src) {
    return <img src={src} alt="" loading="lazy" decoding="async" className={`${cutout ? "object-contain" : "object-cover"} ${className}`} />;
  }

  /*
   * No picture for the category: borrow its
   * first dish that has one, so the category
   * strip never shows an empty circle.
   */
  const lead = !section.art ? section.items.find((item) => item.imageUrl) : undefined;

  if (lead) return <Pic item={lead} cutout={cutout} className={className} />;

  return section.art ? <MenuArt art={section.art} backdrop={!cutout} className={className} /> : <div className={`bg-(--mr-primary-soft) ${className}`} />;
}

/* ------------------------------------------
 * ONE SELLABLE THING: open, add, price
 * ------------------------------------------ */

export function AddButton({ item, onAdd, className = "", children }: { item: SellableItem; onAdd: (source: HTMLElement | null) => void; className?: string; children?: ReactNode }) {
  const { t } = useDigital();
  const ref = useRef<HTMLButtonElement>(null);

  return (
    <button
      ref={ref}
      type="button"
      aria-label={t("item.addTo", { name: item.name })}
      onClick={(event) => {
        event.stopPropagation();
        onAdd(ref.current);
      }}
      className={`flex shrink-0 items-center justify-center transition active:scale-90 ${className}`}
    >
      {children ?? <Plus className="size-[1.1rem]" strokeWidth={2.6} aria-hidden="true" />}
    </button>
  );
}

/*
 * Calories / allergens line (when the owner
 * shows them).
 */
export function Meta({ item, className = "" }: { item: SellableItem; className?: string }) {
  const { display, t, language } = useDigital();
  const calories = display.showCalories && item.calories !== null;
  const allergens = display.showAllergens && item.allergens.length > 0;

  if (!calories && !allergens) {
    return null;
  }

  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.72rem] opacity-80 ${className}`}>
      {calories && (
        <span className="inline-flex items-center gap-0.5">
          <Flame className="size-3" aria-hidden="true" />
          {t("item.calories", { value: item.calories })}
        </span>
      )}
      {allergens && (
        <span>
          {t("item.contains")}: {item.allergens.map((code) => t(`allergen.${code}`)).join(language === "ar" ? "، " : ", ")}
        </span>
      )}
    </p>
  );
}

/* ------------------------------------------
 * DECOR (all colored by the theme)
 * ------------------------------------------ */

/*
 * A soft wave edge; `fill` is the color of
 * what comes after it.
 */
export function Wave({ fill = "var(--mr-bg)", flip = false, className = "" }: { fill?: string; flip?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true" className={`block w-full ${flip ? "rotate-180" : ""} ${className}`}>
      <path d="M0 22 C 70 2, 140 2, 200 20 S 330 40, 400 14 V40 H0 Z" fill={fill} />
    </svg>
  );
}

/*
 * Torn paper edge (pastel).
 */
export function Torn({ fill = "var(--mr-bg)", className = "" }: { fill?: string; className?: string }) {
  const points = Array.from({ length: 41 }, (_, index) => `${index * 10},${index % 2 ? 6 : 14 + ((index * 7) % 5)}`).join(" ");

  return (
    <svg viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true" className={`block w-full ${className}`}>
      <polygon points={`0,24 ${points} 400,24`} fill={fill} />
    </svg>
  );
}

/*
 * A big S-curve (tri-fold).
 */
export function Swoosh({ fill = "var(--mr-primary)", className = "" }: { fill?: string; className?: string }) {
  return (
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true" className={`block w-full ${className}`}>
      <path d="M0 60 V30 C 90 -10, 190 70, 290 26 C 340 6, 375 10, 400 18 V60 Z" fill={fill} />
    </svg>
  );
}

/*
 * A coffee-leaf sprig (split).
 */
export function Sprig({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 120" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true" className={className}>
      <path d="M40 118 C 38 80, 44 46, 40 6" />
      {[20, 40, 60, 80].map((y, index) => (
        <g key={y}>
          <path d={`M${41 - index * 0.5} ${y + 8} C 22 ${y + 4}, 14 ${y - 8}, 18 ${y - 14} C 30 ${y - 10}, 38 ${y - 2}, ${41 - index * 0.5} ${y + 8}Z`} />
          <path d={`M${40 + index * 0.4} ${y + 18} C 58 ${y + 14}, 66 ${y + 2}, 62 ${y - 4} C 50 ${y}, 42 ${y + 8}, ${40 + index * 0.4} ${y + 18}Z`} />
        </g>
      ))}
      <circle cx="30" cy="104" r="3.5" fill="currentColor" />
      <circle cx="49" cy="100" r="3" fill="currentColor" />
    </svg>
  );
}
