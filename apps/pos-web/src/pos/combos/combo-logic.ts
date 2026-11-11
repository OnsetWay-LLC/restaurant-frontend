import type {
  ComboView,
} from "@onsetway/menu-renderer";

/*
 * ==========================================
 * COMBOS AT THE TILL
 * ==========================================
 *
 * The menu brings combos (GET /menu/branch-menu
 * `combos[]`), but adding to an order takes one
 * menu item per line (POS §4.5 `POST
 * /pos/orders/:id/lines` { item_id, ... }) and
 * no POS contract has a combo line. So the
 * cashier can open a combo, build it and see
 * its price, but it can't go on the order yet —
 * the sheet says so. Offline is the same (there
 * is nothing to queue).
 */
export const COMBO_SALE_SUPPORTED = false;

/*
 * "From" price: the combo's price + the
 * cheapest available picks each required slot
 * needs (ten-thousandths, like the menu).
 */
export function comboFromPrice(combo: ComboView): bigint | null {
  if (combo.price === null) return null;

  let total = combo.price;

  for (const slot of combo.slots) {
    const deltas = slot.items.filter((entry) => entry.available).map((entry) => entry.delta).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

    for (const delta of deltas.slice(0, slot.min)) total += delta;
  }

  return total;
}

/*
 * Why a combo can't be sold now (MNU v2.0
 * §2.14, weekly v2 §3).
 */
export function comboUnavailableKey(combo: Pick<ComboView, "available" | "unavailableReason">): string | null {
  if (combo.available) return null;

  return combo.unavailableReason ? `combos.unavailable.${combo.unavailableReason}` : "menu.unavailable";
}

export function matchCombos(combos: readonly ComboView[], search: string): ComboView[] {
  const text = search.trim().toLowerCase();

  return text ? combos.filter((combo) => combo.name.toLowerCase().includes(text) || combo.description.toLowerCase().includes(text)) : [...combos];
}
