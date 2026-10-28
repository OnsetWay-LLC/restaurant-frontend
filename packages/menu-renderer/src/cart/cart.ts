import type {
  ComboView,
  GroupView,
  SellableItem,
} from "../menu/menu-model";

/*
 * ==========================================
 * CHOOSING ADD-ONS + THE GUEST'S CART
 * ==========================================
 *
 * Pure functions: the item sheet and the cart
 * screen only call these. A combo is chosen
 * with the same rules as an item's add-ons:
 * each slot is a group whose options are the
 * slot's items, and the add-ons of a picked
 * slot item appear as more groups under it
 * (Menu v2.0 §2.12).
 */

/*
 * groupId → picked option ids.
 */
export type Selection = Record<string, string[]>;

const NESTED = "::";

/*
 * Slots + the add-ons of what's picked in
 * them, in reading order.
 */
export function comboGroups(combo: ComboView, selection: Selection): GroupView[] {
  const groups: GroupView[] = [];

  for (const slot of combo.slots) {
    groups.push({
      id: slot.id,
      name: slot.name,
      min: slot.min,
      max: slot.max,
      required: slot.min > 0,
      options: slot.items.map((entry) => ({
        id: entry.itemId,
        name: entry.name,
        delta: entry.delta,
        isDefault: false,
        available: entry.available,
        layer: null,
      })),
    });

    for (const picked of selection[slot.id] ?? []) {
      const entry = slot.items.find((candidate) => candidate.itemId === picked);

      for (const group of entry?.groups ?? []) {
        groups.push({ ...group, id: [slot.id, entry!.itemId, group.id].join(NESTED) });
      }
    }
  }

  return groups;
}

export function groupsOf(item: SellableItem, selection: Selection): GroupView[] {
  return item.kind === "combo" ? comboGroups(item, selection) : item.groups;
}

/*
 * What's ticked when the sheet opens: the
 * options marked default (never more than the
 * group allows); a combo slot with a single
 * choice is ticked for the guest.
 */
export function defaultSelection(item: SellableItem): Selection {
  const selection: Selection = {};

  if (item.kind === "combo") {
    for (const slot of item.slots) {
      const usable = slot.items.filter((entry) => entry.available);

      if (usable.length === 1 && slot.min > 0) {
        selection[slot.id] = [usable[0].itemId];
      }
    }
  }

  for (const group of groupsOf(item, selection)) {
    if (selection[group.id]) {
      continue;
    }

    const defaults = group.options.filter((option) => option.isDefault && option.available).slice(0, group.max);

    if (defaults.length) {
      selection[group.id] = defaults.map((option) => option.id);
    }
  }

  return selection;
}

/*
 * Tap an option: one-choice groups switch,
 * many-choice groups tick / untick (a full
 * group ignores more ticks). Picking another
 * combo slot item drops the old one's add-ons.
 */
export function toggleOption(groups: readonly GroupView[], selection: Selection, groupId: string, optionId: string): Selection {
  const group = groups.find((candidate) => candidate.id === groupId);
  const option = group?.options.find((candidate) => candidate.id === optionId);

  if (!group || !option || !option.available) {
    return selection;
  }

  const current = selection[groupId] ?? [];
  let next: string[];

  if (group.max === 1) {
    next = current[0] === optionId && !group.required ? [] : [optionId];
  } else if (current.includes(optionId)) {
    next = current.filter((id) => id !== optionId);
  } else if (current.length >= group.max) {
    return selection;
  } else {
    next = [...current, optionId];
  }

  const out: Selection = { ...selection, [groupId]: next };

  /*
   * Add-ons of slot items no longer picked.
   */
  for (const key of Object.keys(out)) {
    const [slotId, itemId] = key.split(NESTED);

    if (key.includes(NESTED) && slotId === groupId && !next.includes(itemId)) {
      delete out[key];
    }
  }

  return out;
}

/*
 * Groups still missing a choice (or with too
 * many) — the "Add" button waits for these.
 */
export function selectionProblems(groups: readonly GroupView[], selection: Selection): string[] {
  return groups
    .filter((group) => {
      const count = (selection[group.id] ?? []).length;

      return count < group.min || count > group.max;
    })
    .map((group) => group.id);
}

export interface PickedOption {
  groupId: string;
  optionId: string;
  name: string;
  delta: bigint;
}

export function pickedOptions(groups: readonly GroupView[], selection: Selection): PickedOption[] {
  return groups.flatMap((group) =>
    (selection[group.id] ?? []).flatMap((optionId) => {
      const option = group.options.find((candidate) => candidate.id === optionId);

      return option ? [{ groupId: group.id, optionId, name: option.name, delta: option.delta }] : [];
    }),
  );
}

/*
 * One unit: base + every picked difference.
 * Open-price items have no unit price here
 * (the counter sets it).
 */
export function unitPrice(item: SellableItem, groups: readonly GroupView[], selection: Selection): bigint | null {
  if (item.price === null) {
    return null;
  }

  return pickedOptions(groups, selection).reduce((sum, option) => sum + option.delta, item.price);
}

/* ------------------------------------------
 * CART
 * ------------------------------------------ */

export interface CartLine {
  key: string;
  itemId: string;
  kind: SellableItem["kind"];
  name: string;
  unitPrice: bigint;
  options: PickedOption[];
  qty: number;
  imageUrl: string | null;
  art: SellableItem["art"];
}

export interface CartState {
  lines: CartLine[];
}

export const EMPTY_CART: CartState = { lines: [] };

/*
 * Same item with the same choices = same line
 * (quantity goes up instead of a twin line).
 */
export function lineKey(itemId: string, options: readonly PickedOption[]): string {
  return [itemId, ...options.map((option) => `${option.groupId}=${option.optionId}`).sort()].join("|");
}

export const MAX_LINE_QTY = 99;

export type CartAction =
  | { type: "add"; line: Omit<CartLine, "key"> }
  | { type: "setQty"; key: string; qty: number }
  | { type: "remove"; key: string }
  | { type: "clear" };

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "add": {
      const key = lineKey(action.line.itemId, action.line.options);
      const existing = state.lines.find((line) => line.key === key);

      if (existing) {
        return {
          lines: state.lines.map((line) =>
            line.key === key ? { ...line, qty: Math.min(MAX_LINE_QTY, line.qty + action.line.qty) } : line,
          ),
        };
      }

      return { lines: [...state.lines, { ...action.line, key, qty: Math.min(MAX_LINE_QTY, action.line.qty) }] };
    }

    case "setQty":
      return {
        lines:
          action.qty <= 0
            ? state.lines.filter((line) => line.key !== action.key)
            : state.lines.map((line) => (line.key === action.key ? { ...line, qty: Math.min(MAX_LINE_QTY, action.qty) } : line)),
      };

    case "remove":
      return { lines: state.lines.filter((line) => line.key !== action.key) };

    case "clear":
      return EMPTY_CART;
  }
}

export function cartTotals(state: CartState): { count: number; subtotal: bigint } {
  return state.lines.reduce(
    (totals, line) => ({
      count: totals.count + line.qty,
      subtotal: totals.subtotal + line.unitPrice * BigInt(line.qty),
    }),
    { count: 0, subtotal: 0n },
  );
}
