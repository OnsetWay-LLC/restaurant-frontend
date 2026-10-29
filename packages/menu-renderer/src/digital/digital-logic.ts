import type {
  SectionView,
  SellableItem,
} from "../menu/menu-model";

/*
 * ==========================================
 * QR MENU TEXT HELPERS
 * ==========================================
 */

export function priceText(item: SellableItem, price: (units: bigint | null) => string, t: (key: string) => string): string {
  if (item.kind === "item" && item.isOpenPrice) {
    return item.minAmount !== null && item.maxAmount !== null ? `${price(item.minAmount)} – ${price(item.maxAmount)}` : t("item.openPrice");
  }

  return price(item.price);
}

export function reasonText(item: SellableItem, t: (key: string) => string): string {
  const reason = item.unavailableReason;

  return reason === "suspended" || reason === "outside_schedule" || reason === "component_unavailable" ? t(`reason.${reason}`) : t("reason.unavailable");
}

/*
 * The sticky switcher: meal deals first, then
 * each section (sub-sections under their
 * parent's name).
 */
export function sectionsForBar(sections: SectionView[], combosTitle: string | null) {
  return [
    ...(combosTitle ? [{ id: "mr-combos", name: combosTitle, section: null }] : []),
    ...sections.map((section) => ({
      id: section.id,
      name: section.parentName ? `${section.parentName} · ${section.name}` : section.name,
      section,
    })),
  ];
}

/*
 * The guest's search: items whose name or
 * description has every typed word (any
 * case); sections with none drop out.
 */
export function searchSections(sections: SectionView[], query: string): SectionView[] {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);

  if (!words.length) {
    return sections;
  }

  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        const text = `${item.name} ${item.description} ${section.name}`.toLocaleLowerCase();

        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((section) => section.items.length > 0);
}
