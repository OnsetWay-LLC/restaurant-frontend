import {
  useMemo,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  flattenCategories,
  useCategories,
} from "../menu/categories/categories";

import {
  useItems,
} from "../menu/items/items";

import {
  pickName,
} from "../menu/menu-common";

import {
  usePromotions,
} from "./promotions-common";

import {
  promoName,
} from "./promotions.logic";

export function language(): string {
  return i18n.resolvedLanguage ?? "en";
}

/*
 * Menu names by id (items and categories), for
 * chips and summaries — never the raw id.
 */
export function useMenuNames(enabled = true) {
  const items = useItems(enabled ? { limit: 200 } : { limit: 1 });
  const categories = useCategories(enabled);
  const lang = language();

  return useMemo(() => {
    const itemNames = new Map((items.data?.items ?? []).map((item) => [item.id, pickName(item, lang)]));
    const categoryNames = new Map(flattenCategories(categories.data ?? []).map((row) => [row.id, pickName(row, lang)]));

    return {
      item: (id: string) => itemNames.get(id) ?? "…",
      category: (id: string) => categoryNames.get(id) ?? "…",
      categories: flattenCategories(categories.data ?? []),
    };
  }, [items.data, categories.data, lang]);
}

/*
 * The promotion's name for a code or id from the
 * list (reports, coupons).
 */
export function usePromotionNames() {
  const query = usePromotions({ limit: 200 });
  const lang = language();

  return useMemo(() => {
    const byCode = new Map<string, string>();
    const byId = new Map<string, string>();

    for (const row of query.data?.items ?? []) {
      byCode.set(row.code, promoName(row, lang));
      byId.set(row.id, promoName(row, lang));
    }

    return { byCode: (code: string | null | undefined) => (code ? (byCode.get(code) ?? "—") : "—"), byId: (id: string | null | undefined) => (id ? (byId.get(id) ?? "—") : "—") };
  }, [query.data, lang]);
}
