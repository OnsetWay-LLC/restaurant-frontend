import type {
  BranchMenuDto,
} from "@onsetway/menu-renderer";

import type {
  OrderingMode,
} from "./OrderingMenu";

/*
 * ==========================================
 * COMBOS PER WAY IN
 * ==========================================
 *
 * No guest ordering path takes a combo: the
 * table QR draft is items only (QR §1.3), the
 * kiosk order lines are `item_id` lines (Q1
 * §4.2), and the online store sells items only
 * (C1 §4). So combos are shown only where
 * nothing is ordered (the read-only menu), and
 * never put in a cart that would drop them.
 */
export function menuForMode(menu: BranchMenuDto, mode: OrderingMode): BranchMenuDto {
  if (mode === "browse" || menu.combos.length === 0) return menu;

  return { ...menu, combos: [] };
}
