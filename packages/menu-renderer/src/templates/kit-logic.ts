import {
  useRef,
} from "react";

import type {
  CSSProperties,
  KeyboardEvent,
  RefObject,
} from "react";

import type {
  BrandMark,
} from "../branding/branding.types";

import {
  canQuickAdd,
  useDigital,
} from "../digital/digital-context";

import {
  priceText,
  reasonText,
} from "../digital/digital-logic";

import type {
  SellableItem,
} from "../menu/menu-model";

/*
 * ==========================================
 * SHARED LOGIC OF THE SIX DESIGNS
 * ==========================================
 *
 * Styles, the brand-mark rule and the item
 * behaviour (open, add, prices, reveal), so
 * each design only draws.
 */

/*
 * One style per kind of text; the owner picks
 * each role's font (see FONT_ROLES).
 */
export const brandFont: CSSProperties = { fontFamily: "var(--mr-font-brand)" };

export const sectionFont: CSSProperties = { fontFamily: "var(--mr-font-section)" };

export const itemFont: CSSProperties = { fontFamily: "var(--mr-font-item)" };

export const priceFont: CSSProperties = { fontFamily: "var(--mr-font-price)" };

export const accent: CSSProperties = { fontFamily: "var(--mr-font-accent)" };

/* ------------------------------------------
 * BRAND: logo, name or both (owner's choice)
 * ------------------------------------------ */

export function showsOf(mark: BrandMark, hasLogo: boolean): { logo: boolean; name: boolean } {
  return {
    logo: hasLogo && mark !== "name",
    // no logo yet → the name always shows
    name: mark !== "logo" || !hasLogo,
  };
}

export function useItem(item: SellableItem, index = 0) {
  const { display, t, price, ordering, openItem, quickAdd } = useDigital();
  const card = useRef<HTMLDivElement>(null);

  const open = () => openItem(item, card.current);
  const add = (source: HTMLElement | null) => (canQuickAdd(item) ? quickAdd(item, source) : open());

  return {
    card: card as RefObject<HTMLDivElement>,
    open,
    add,
    canAdd: ordering && item.available && item.price !== null,
    price: display.showPrices ? priceText(item, price, t) : "",
    reason: item.available ? null : reasonText(item, t),
    badge: display.showBadges ? item.badge : null,
    description: display.showDescriptions ? item.description : "",
    showImages: display.showImages,

    /*
     * The whole card opens the item (mouse,
     * Enter, Space) and rises into view.
     */
    cardProps: {
      ref: card,
      role: "button" as const,
      tabIndex: 0,
      "data-mr-reveal": true,
      style: { animationDelay: `${(index % 6) * 50}ms` },
      onClick: open,
      onKeyDown: (event: KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      },
    },
  };
}

/*
 * Soft tints for card backgrounds that
 * follow the owner's palette.
 */
export const TINTS = [
  "color-mix(in oklab, var(--mr-primary) 16%, var(--mr-surface))",
  "color-mix(in oklab, var(--mr-accent) 22%, var(--mr-surface))",
  "color-mix(in oklab, var(--mr-primary) 8%, color-mix(in oklab, var(--mr-accent) 14%, var(--mr-surface)))",
];
