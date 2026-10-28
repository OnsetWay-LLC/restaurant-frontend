import type {
  CSSProperties,
} from "react";

import {
  pickText,
} from "../menu/localized";

import type {
  ItemView,
} from "../menu/menu-model";

import type {
  PrintCtx,
} from "./print-context";

/*
 * Units and text helpers for the printed
 * menu's pieces.
 */
export const PT = (value: number) => `${value}pt`;

export const MM = (value: number) => `${value}mm`;

export function ph(extra: CSSProperties = {}): CSSProperties {
  return { fontFamily: "var(--mr-font-heading)", ...extra };
}

export function pBrand(extra: CSSProperties = {}): CSSProperties {
  return { fontFamily: "var(--mr-font-brand)", ...extra };
}

export function pSection(extra: CSSProperties = {}): CSSProperties {
  return { fontFamily: "var(--mr-font-section)", ...extra };
}

export function pItem(extra: CSSProperties = {}): CSSProperties {
  return { fontFamily: "var(--mr-font-item)", ...extra };
}

export function pPrice(extra: CSSProperties = {}): CSSProperties {
  return { fontFamily: "var(--mr-font-price)", ...extra };
}

export function pa(extra: CSSProperties = {}): CSSProperties {
  return { fontFamily: "var(--mr-font-accent)", ...extra };
}

/*
 * Name in the second language, price label
 * and the calories / allergens line.
 */
export function printItemInfo(ctx: PrintCtx, item: ItemView) {
  const show = ctx.branding.print;
  const raw = ctx.menu.categories
    .flatMap(function walk(category): typeof category.items {
      return [...category.items, ...(category.children ?? []).flatMap(walk)];
    })
    .find((entry) => entry.id === item.id);
  const secondName = ctx.second && raw ? pickText(raw.names, ctx.second, [ctx.second]) : "";

  const price = show.showPrices
    ? item.isOpenPrice
      ? item.minAmount !== null && item.maxAmount !== null
        ? `${ctx.price(item.minAmount)} – ${ctx.price(item.maxAmount)}`
        : ""
      : ctx.price(item.price)
    : "";

  const meta = [
    show.showCalories && item.calories !== null ? ctx.t("item.calories", { value: item.calories }) : "",
    show.showAllergens && item.allergens.length
      ? `${ctx.t("item.contains")}: ${item.allergens.map((code) => ctx.t(`allergen.${code}`)).join(ctx.language === "ar" ? "، " : ", ")}`
      : "",
  ].filter(Boolean);

  return {
    secondName: secondName && secondName !== item.name ? secondName : "",
    price,
    meta,
    badge: show.showBadges ? item.badge : null,
    description: show.showDescriptions ? item.description : "",
    showImages: show.showImages,
  };
}

