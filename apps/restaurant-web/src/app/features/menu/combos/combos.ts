import {
  ALLERGENS,
  SALES_CHANNELS,
  type BranchMenuComboDto,
  type BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  imageProblem,
  menuGet,
  menuSend,
  menuUpload,
  NAME_MAX,
  namesBody,
  namesError,
  rowsFromWindows,
  scheduleProblem,
  SHORT_NAME_MAX,
  useMenuMutation,
  useMenuQuery,
  windowsFromRows,
  type Names,
  type ScheduleRow,
  type ScheduleWindow,
} from "../menu-common";

import {
  barcodesProblem,
  type BarcodeValues,
  type ItemBarcode,
} from "../items/items";

/*
 * ==========================================
 * COMBOS (MNU v1.1 §9, Menu v2.0 §1.3 / §2.11,
 * M1 v2.1 §3.1–§3.2)
 * ==========================================
 *
 * A combo has a base price and slots; each slot
 * lists items the guest picks from (between
 * min_select and max_select), each with its own
 * price difference. Selling price = price +
 * the picked items' differences (+ their own
 * add-ons, v2.0 §2.12).
 *
 * Saving is a series of requests (the combo,
 * its picture, slot changes, its hours, then the
 * status). Each finished step is kept in the
 * values, so saving again after a failure
 * carries on.
 */
export const COMBO = {
  create: "mnu.combo.create",
  update: "mnu.combo.update",
} as const;

export const COMBO_STATUSES = ["draft", "active", "inactive"] as const;
export const DESCRIPTION_MAX = 500;
export const BADGE_MAX = 40;

export type ComboStatus = (typeof COMBO_STATUSES)[number] | "archived";

export const COMBO_STATUS_TONE: Record<ComboStatus, "success" | "neutral" | "warning"> = {
  active: "success",
  draft: "neutral",
  inactive: "warning",
  archived: "neutral",
};

export { ALLERGENS, SALES_CHANNELS };

export interface ComboSlotItem {
  id: string;
  combo_slot_id: string;
  item_id: string;
  item_name: string;
  item_names?: Names;
  item_status: string;
  price_delta: string;
  sort_order: number;
}

export interface ComboSlot {
  id: string;
  combo_id: string;
  name: string;
  names?: Names;
  min_select: number;
  max_select: number;
  sort_order: number;
  items: ComboSlotItem[];
}

export interface ComboDetail {
  id: string;
  branch_id: string | null;
  category_id: string | null;
  category_name?: string | null;
  name: string;
  names?: Names;
  description?: string | null;
  descriptions?: Names;
  sku?: string | null;
  base_price: string;
  base_currency?: string;
  currency_prices?: Record<string, string | number>;
  default_tax_group_code?: string | null;
  status: ComboStatus;
  sort_order?: number;
  is_featured: boolean;
  badge_label?: string | null;
  badge_labels?: Names | null;
  calories?: number | null;
  allergens?: string[];
  has_image?: boolean;
  image_url?: string | null;
  channels?: string[];
  barcodes?: ItemBarcode[];
  slots: ComboSlot[];
}

// ---------- on screen ----------
export interface SlotItemValues {
  key: string;
  itemId: string;
  name: string;
  delta: string;

  /*
   * What the server has for this row (null:
   * not saved yet). A changed difference is
   * saved by removing and adding it again (the
   * contract has no edit for a slot item).
   */
  savedDelta: string | null;
}

export interface SlotValues {
  key: string;
  id: string | null;
  names: Names;
  min: string;
  max: string;
  items: SlotItemValues[];

  /*
   * The server's slot as last saved (edit only):
   * what to compare with.
   */
  saved: { names: Names; min: number; max: number; sortOrder: number; itemIds: string[] } | null;
}

export interface ComboOriginal {
  names: Names;
  descriptions: Names;
  badges: Names;
  channels: string[];
  currencyPrices: Record<string, string>;
}

export interface ComboValues {
  id: string | null;
  original: ComboOriginal | null;
  names: Names;
  descriptions: Names;
  categoryId: string;
  branchId: string;
  sku: string;
  price: string;
  taxCode: string;
  sortOrder: string;
  featured: boolean;
  badges: Names;
  calories: string;
  allergens: string[];
  channels: string[];
  currencyPrices: Record<string, string>;
  image: { file: File | null; url: string } | null;
  imageRemoved: boolean;
  slots: SlotValues[];
  removedSlotIds: string[];
  schedule: ScheduleRow[];
  scheduleSaved: boolean;
  barcodes: BarcodeValues[];
  removedBarcodeIds: string[];
}

let keySeq = 0;

export function nextKey(prefix: string): string {
  keySeq += 1;

  return `${prefix}-${keySeq}`;
}

export function emptySlot(): SlotValues {
  return { key: nextKey("slot"), id: null, names: {}, min: "1", max: "1", items: [], saved: null };
}

export function emptyCombo(): ComboValues {
  return {
    id: null,
    original: null,
    names: {},
    descriptions: {},
    categoryId: "",
    branchId: "all",
    sku: "",
    price: "",
    taxCode: "",
    sortOrder: "0",
    featured: false,
    badges: {},
    calories: "",
    allergens: [],
    channels: [...SALES_CHANNELS],
    currencyPrices: {},
    image: null,
    imageRemoved: false,
    slots: [emptySlot()],
    removedSlotIds: [],
    schedule: [],
    scheduleSaved: true,
    barcodes: [],
    removedBarcodeIds: [],
  };
}

export function orderedChannels(channels: readonly string[]): string[] {
  return SALES_CHANNELS.filter((channel) => channels.includes(channel));
}

function plain(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";

  return String(Number(value));
}

/*
 * A combo from before M1 may carry only the
 * single `badge_label`: it is the main language.
 */
export function comboBadges(combo: Pick<ComboDetail, "badge_labels" | "badge_label">, primary: string): Names {
  if (combo.badge_labels && Object.keys(combo.badge_labels).length) return { ...combo.badge_labels };

  return combo.badge_label ? { [primary]: combo.badge_label } : {};
}

function slotValues(slot: ComboSlot, primary: string): SlotValues {
  const names = slot.names && Object.keys(slot.names).length ? { ...slot.names } : { [primary]: slot.name };
  const items = [...slot.items].sort((a, b) => a.sort_order - b.sort_order);

  return {
    key: `slot-${slot.id}`,
    id: slot.id,
    names,
    min: String(slot.min_select),
    max: String(slot.max_select),
    items: items.map((row) => ({ key: `slot-item-${row.id}`, itemId: row.item_id, name: row.item_name, delta: plain(row.price_delta) || "0", savedDelta: plain(row.price_delta) || "0" })),
    saved: { names, min: slot.min_select, max: slot.max_select, sortOrder: slot.sort_order, itemIds: items.map((row) => row.item_id) },
  };
}

/*
 * The page's values for a combo the server has.
 */
export function valuesFromCombo(combo: ComboDetail, windows: readonly ScheduleWindow[], primary: string, resolve: (path: string) => string): ComboValues {
  const names = combo.names && Object.keys(combo.names).length ? { ...combo.names } : { [primary]: combo.name };
  const descriptions = combo.descriptions ? { ...combo.descriptions } : combo.description ? { [primary]: combo.description } : {};
  const currencyPrices = Object.fromEntries(Object.entries(combo.currency_prices ?? {}).map(([code, price]) => [code, plain(price)]));
  const badges = comboBadges(combo, primary);
  const channels = combo.channels ? orderedChannels(combo.channels) : [...SALES_CHANNELS];

  return {
    ...emptyCombo(),
    id: combo.id,
    original: { names: { ...names }, descriptions: { ...descriptions }, badges: { ...badges }, channels: [...channels], currencyPrices: { ...currencyPrices } },
    names,
    descriptions,
    categoryId: combo.category_id ?? "",
    branchId: combo.branch_id ?? "all",
    sku: combo.sku ?? "",
    price: plain(combo.base_price),
    taxCode: combo.default_tax_group_code ?? "",
    sortOrder: String(combo.sort_order ?? 0),
    featured: combo.is_featured,
    badges,
    calories: combo.calories === null || combo.calories === undefined ? "" : String(combo.calories),
    allergens: [...(combo.allergens ?? [])],
    channels,
    currencyPrices,
    image: combo.image_url ? { file: null, url: resolve(combo.image_url) } : null,
    slots: [...combo.slots].sort((a, b) => a.sort_order - b.sort_order).map((slot) => slotValues(slot, primary)),
    schedule: rowsFromWindows(windows),
    barcodes: (combo.barcodes ?? []).map((row) => ({ key: `barcode-${row.id}`, barcode: row.barcode, type: row.barcode_type, isPrimary: row.is_primary, saved: true, id: row.id })),
  };
}

// ---------- checks ----------
const AMOUNT = /^-?\d+([.,]\d{1,4})?$/;
const SKU = /^[\p{L}\p{N}._\-/]{1,60}$/u;

export function amount(value: string): number {
  return Number(value.trim().replace(",", "."));
}

function positive(value: string): boolean {
  return AMOUNT.test(value.trim()) && amount(value) > 0;
}

function count(value: string): number | null {
  return /^\d{1,3}$/.test(value.trim()) ? Number(value) : null;
}

export type ComboField = "names" | "descriptions" | "badges" | "sku" | "price" | "calories" | "currency" | "channels" | "image" | "schedule" | "slots" | "barcodes";

export type SlotProblem = "name" | "range" | "delta" | "repeated" | "few";

/*
 * Per slot: what stops any save (name, range,
 * differences, an item twice) — and "few" when
 * it has fewer items than a published combo
 * needs (max(min, 1), MNU §9 rule 2).
 */
export function slotProblem(slot: SlotValues, languages: readonly string[], publishing: boolean): SlotProblem | null {
  if (namesError(slot.names, languages, SHORT_NAME_MAX)) return "name";

  const min = count(slot.min);
  const max = count(slot.max);

  if (min === null || max === null || max < 1 || min > max) return "range";
  if (slot.items.some((row) => !AMOUNT.test(row.delta.trim() || "0"))) return "delta";

  const ids = slot.items.map((row) => row.itemId);

  if (new Set(ids).size !== ids.length) return "repeated";
  if (publishing && slot.items.length < Math.max(min, 1)) return "few";

  return null;
}

/*
 * What stops a save, by field. `publishing`
 * adds what an active combo needs (at least one
 * slot, each with enough items).
 */
export function comboProblems(values: ComboValues, languages: readonly string[], publishing = false): Partial<Record<ComboField, string>> {
  const problems: Partial<Record<ComboField, string>> = {};
  const names = namesError(values.names, languages, NAME_MAX);

  if (names) problems.names = names;
  if (Object.values(values.descriptions).some((text) => text.trim().length > DESCRIPTION_MAX)) problems.descriptions = "combos.errors.description";
  if (Object.values(values.badges).some((text) => text.trim().length > BADGE_MAX)) problems.badges = "combos.errors.badge";
  if (values.sku.trim() && !SKU.test(values.sku.trim())) problems.sku = "combos.errors.sku";
  if (!positive(values.price)) problems.price = "combos.errors.price";
  if (values.calories.trim() && (!/^\d+$/.test(values.calories.trim()) || Number(values.calories) > 20000)) problems.calories = "combos.errors.calories";
  if (Object.values(values.currencyPrices).some((price) => price.trim() && !positive(price))) problems.currency = "combos.errors.price";
  if (!values.channels.length) problems.channels = "combos.errors.channels";
  if (values.image?.file) {
    const image = imageProblem(values.image.file);

    if (image) problems.image = image;
  }

  const schedule = scheduleProblem(values.schedule);

  if (schedule) problems.schedule = schedule;

  const barcodes = barcodesProblem(values.barcodes);

  if (barcodes) problems.barcodes = barcodes;

  if (publishing && values.slots.length === 0) problems.slots = "combos.errors.noSlots";
  else if (values.slots.some((slot) => slotProblem(slot, languages, publishing))) problems.slots = "combos.errors.slots";

  return problems;
}

/*
 * A branch with another currency needs a
 * price in it before the combo goes on sale
 * (v2.0 §1.4).
 */
export function missingCurrencies(values: ComboValues, extraCurrencies: readonly string[]): string[] {
  return extraCurrencies.filter((code) => !positive(values.currencyPrices[code] ?? ""));
}

/*
 * The cheapest and dearest the guest can pay
 * (base currency): the base price + the
 * required picks' smallest differences, and
 * up to max picks of the largest positive ones.
 */
export function priceRange(values: Pick<ComboValues, "price" | "slots">): { min: number; max: number } | null {
  if (!positive(values.price)) return null;

  let low = amount(values.price);
  let high = low;

  for (const slot of values.slots) {
    const deltas = slot.items.map((row) => amount(row.delta.trim() || "0")).filter((value) => Number.isFinite(value));
    const min = count(slot.min) ?? 0;
    const max = count(slot.max) ?? 1;
    const ascending = [...deltas].sort((a, b) => a - b);
    const descending = [...deltas].sort((a, b) => b - a);
    const negatives = ascending.filter((value) => value < 0);

    // the fewest picks allowed, or more when extra picks are cheaper
    const cheapest = ascending.slice(0, Math.min(Math.max(min, negatives.length), max));
    const dearest = descending.slice(0, max).filter((value, index) => index < min || value > 0);

    low += cheapest.reduce((sum, value) => sum + value, 0);
    high += dearest.reduce((sum, value) => sum + value, 0);
  }

  return { min: round4(low), max: round4(high) };
}

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

// ---------- request bodies ----------
function currencyBody(values: ComboValues): Record<string, number | null> {
  const out: Record<string, number | null> = {};

  for (const [code, price] of Object.entries(values.currencyPrices)) {
    if (price.trim() && price.trim() !== (values.original?.currencyPrices[code] ?? "")) out[code] = amount(price);
  }

  for (const code of Object.keys(values.original?.currencyPrices ?? {})) {
    if (!(values.currencyPrices[code] ?? "").trim()) out[code] = null;
  }

  return out;
}

export function slotItemsBody(slot: SlotValues): { item_id: string; price_delta: number; sort_order: number }[] {
  return slot.items.map((row, index) => ({ item_id: row.itemId, price_delta: amount(row.delta.trim() || "0"), sort_order: index }));
}

export function slotBody(slot: SlotValues, index: number, before: SlotValues["saved"]): Record<string, unknown> {
  const names = namesBody(slot.names, before?.names ?? null);

  if (!before) {
    return { names, min_select: Number(slot.min), max_select: Number(slot.max), sort_order: index, items: slotItemsBody(slot) };
  }

  return {
    ...(Object.keys(names).length ? { names } : {}),
    ...(Number(slot.min) !== before.min ? { min_select: Number(slot.min) } : {}),
    ...(Number(slot.max) !== before.max ? { max_select: Number(slot.max) } : {}),
    ...(index !== before.sortOrder ? { sort_order: index } : {}),
  };
}

/*
 * POST: everything (slots included, status
 * draft). PATCH: only what changed; slots go
 * through their own endpoints.
 */
export function comboBody(values: ComboValues, isNew: boolean): Record<string, unknown> {
  const before = values.original;
  const names = namesBody(values.names, before?.names);
  const descriptions = namesBody(values.descriptions, before?.descriptions);
  const badges = namesBody(values.badges, isNew ? null : (before?.badges ?? {}));
  const prices = currencyBody(values);
  const channels = orderedChannels(values.channels);
  const channelsChanged = isNew || !before || channels.join() !== orderedChannels(before.channels).join();
  const sku = values.sku.trim();
  const calories = values.calories.trim();

  return {
    ...(Object.keys(names).length || isNew ? { names } : {}),
    ...(Object.keys(descriptions).length ? { descriptions } : {}),
    ...(values.categoryId || !isNew ? { category_id: values.categoryId || null } : {}),
    ...(isNew && values.branchId !== "all" ? { branch_id: values.branchId } : {}),
    ...(sku || !isNew ? { sku: sku || null } : {}),
    base_price: amount(values.price),
    ...(values.taxCode || !isNew ? { default_tax_group_code: values.taxCode || null } : {}),
    sort_order: Number(values.sortOrder) || 0,
    is_featured: values.featured,
    ...(Object.keys(badges).length ? { badge_labels: badges } : {}),
    ...(channelsChanged ? { channels } : {}),
    calories: calories ? Number(calories) : null,
    allergens: values.allergens,
    ...(Object.keys(prices).length ? { currency_prices: prices } : {}),
    ...(isNew ? { status: "draft", slots: values.slots.map((slot, index) => slotBody(slot, index, null)) } : {}),
  };
}

/*
 * The requests that bring the server's slots
 * to what's on screen, in a safe order for an
 * active combo: add before removing.
 */
export type SlotStep =
  | { kind: "add-slot"; slotKey: string; body: Record<string, unknown> }
  | { kind: "patch-slot"; slotKey: string; slotId: string; body: Record<string, unknown> }
  | { kind: "add-item"; slotKey: string; slotId: string; itemKey: string; body: { item_id: string; price_delta: number; sort_order: number } }
  | { kind: "remove-item"; slotKey: string; slotId: string; itemId: string }
  | { kind: "remove-slot"; slotId: string };

export function slotSteps(values: Pick<ComboValues, "slots" | "removedSlotIds">): SlotStep[] {
  const adds: SlotStep[] = [];
  const removes: SlotStep[] = [];
  const replaces: SlotStep[] = [];

  values.slots.forEach((slot, index) => {
    if (!slot.id || !slot.saved) {
      adds.push({ kind: "add-slot", slotKey: slot.key, body: slotBody(slot, index, null) });
      return;
    }

    const body = slotBody(slot, index, slot.saved);

    if (Object.keys(body).length) adds.push({ kind: "patch-slot", slotKey: slot.key, slotId: slot.id, body });

    const kept = new Set(slot.items.map((row) => row.itemId));

    slot.items.forEach((row, position) => {
      const itemBody = { item_id: row.itemId, price_delta: amount(row.delta.trim() || "0"), sort_order: position };

      if (row.savedDelta === null) adds.push({ kind: "add-item", slotKey: slot.key, slotId: slot.id!, itemKey: row.key, body: itemBody });
      else if (amount(row.savedDelta) !== itemBody.price_delta) {
        replaces.push({ kind: "remove-item", slotKey: slot.key, slotId: slot.id!, itemId: row.itemId });
        replaces.push({ kind: "add-item", slotKey: slot.key, slotId: slot.id!, itemKey: row.key, body: itemBody });
      }
    });

    for (const itemId of slot.saved.itemIds) {
      if (!kept.has(itemId)) removes.push({ kind: "remove-item", slotKey: slot.key, slotId: slot.id, itemId });
    }
  });

  for (const slotId of values.removedSlotIds) removes.push({ kind: "remove-slot", slotId });

  return [...adds, ...removes, ...replaces];
}

// ---------- saving ----------
const path = (id: string) => `/menu/combos/${id}`;

function syncSlots(values: ComboValues, combo: ComboDetail, primary: string): SlotValues[] {
  return values.slots.map((slot, index) => {
    const server = slot.id ? combo.slots.find((row) => row.id === slot.id) : [...combo.slots].sort((a, b) => a.sort_order - b.sort_order)[index];

    if (!server) return slot;

    const fresh = slotValues(server, primary);

    return { ...fresh, key: slot.key };
  });
}

export async function saveCombo(start: ComboValues, status: "active" | null, primary: string, onProgress: (values: ComboValues) => void): Promise<ComboValues> {
  let values = start;

  const step = (patch: Partial<ComboValues>) => {
    values = { ...values, ...patch };
    onProgress(values);
  };

  const isNew = !values.id;
  const body = comboBody(values, isNew);
  let combo = values.id ? await menuSend<ComboDetail>("patch", path(values.id), body) : await menuSend<ComboDetail>("post", "/menu/combos", body);
  const original: ComboOriginal = {
    names: { ...values.names },
    descriptions: { ...values.descriptions },
    badges: { ...values.badges },
    channels: orderedChannels(values.channels),
    currencyPrices: Object.fromEntries(Object.entries(values.currencyPrices).filter(([, price]) => price.trim())),
  };

  step({ id: combo.id, original, ...(isNew ? { slots: syncSlots(values, combo, primary) } : {}) });

  if (values.imageRemoved && !values.image?.file) {
    combo = await menuSend<ComboDetail>("delete", `${path(combo.id)}/image`);
    step({ imageRemoved: false });
  }

  if (values.image?.file) {
    combo = await menuUpload<ComboDetail>(`${path(combo.id)}/image`, values.image.file);
    step({ image: { file: null, url: values.image.url }, imageRemoved: false });
  }

  // barcodes are unique across items and combos (409 DUPLICATE_BARCODE)
  for (const id of values.removedBarcodeIds) {
    combo = await menuSend<ComboDetail>("delete", `${path(combo.id)}/barcodes/${id}`);
    step({ removedBarcodeIds: values.removedBarcodeIds.filter((other) => other !== id) });
  }

  for (const row of values.barcodes) {
    if (row.saved) continue;

    const code = row.barcode.trim();

    combo = await menuSend<ComboDetail>("post", `${path(combo.id)}/barcodes`, { barcode: code, barcode_type: row.type, is_primary: row.isPrimary });

    const id = combo.barcodes?.find((other) => other.barcode === code)?.id;

    step({ barcodes: values.barcodes.map((other) => (other.key === row.key ? { ...other, saved: true, id } : other)) });
  }

  if (!isNew) {
    for (const action of slotSteps(values)) {
      if (action.kind === "add-slot") combo = await menuSend<ComboDetail>("post", `${path(combo.id)}/slots`, action.body);
      else if (action.kind === "patch-slot") combo = await menuSend<ComboDetail>("patch", `${path(combo.id)}/slots/${action.slotId}`, action.body);
      else if (action.kind === "add-item") combo = await menuSend<ComboDetail>("post", `${path(combo.id)}/slots/${action.slotId}/items`, action.body);
      else if (action.kind === "remove-item") combo = await menuSend<ComboDetail>("delete", `${path(combo.id)}/slots/${action.slotId}/items/${action.itemId}`);
      else combo = await menuSend<ComboDetail>("delete", `${path(combo.id)}/slots/${action.slotId}`);

      if (action.kind === "remove-slot") step({ removedSlotIds: values.removedSlotIds.filter((id) => id !== action.slotId) });
      else step({ slots: syncSlots(values, combo, primary) });
    }
  }

  if (!values.scheduleSaved) {
    await menuSend("put", `${path(combo.id)}/availability-schedule`, { windows: windowsFromRows(values.schedule) });
    step({ scheduleSaved: true });
  }

  if (status && status !== combo.status) await menuSend("patch", path(combo.id), { status });

  return values;
}

/*
 * The combo as a guest sees it, for the live
 * preview (slot items carry no add-ons here).
 */
export function previewComboMenu(values: ComboValues, languages: readonly string[], currency: string): BranchMenuDto {
  const primary = languages[0] ?? "ar";
  const price = positive(values.price) ? String(amount(values.price)) : "0";
  const combo: BranchMenuComboDto = {
    id: "preview-combo",
    name: values.names[primary] ?? "",
    names: values.names,
    description: values.descriptions[primary] ?? null,
    descriptions: values.descriptions,
    category_id: null,
    sku: null,
    calories: values.calories.trim() ? Number(values.calories) : null,
    allergens: values.allergens as BranchMenuComboDto["allergens"],
    has_image: Boolean(values.image),
    image_url: values.image?.url ?? null,
    base_price: price,
    price,
    price_source: "base",
    tax_group_code: values.taxCode || null,
    sort_order: 0,
    is_featured: values.featured,
    badge_label: (values.badges[primary] ?? "").trim() || null,
    badge_labels: values.badges,
    available: true,
    unavailable_reason: null,
    slots: values.slots.map((slot) => ({
      id: slot.key,
      name: slot.names[primary] ?? "",
      names: slot.names,
      min_select: count(slot.min) ?? 0,
      max_select: Math.max(count(slot.max) ?? 1, 1),
      items: slot.items.map((row) => ({
        item_id: row.itemId,
        name: row.name,
        names: { [primary]: row.name },
        price_delta: String(amount(row.delta.trim() || "0")),
        available: true,
        modifier_groups: [],
      })),
    })),
  };

  return {
    branch_id: "preview",
    channel: "dine_in",
    currency_code: currency,
    menu_languages: [...languages],
    menu_version: 0,
    local_time: "12:00",
    local_day_of_week: 0,
    categories: [],
    combos: [combo],
  };
}

// ---------- queries ----------
export interface ScheduleReply {
  windows: ScheduleWindow[];
  source?: string;
  general_windows?: ScheduleWindow[];
}

export function scheduleToEdit(reply: ScheduleReply): ScheduleWindow[] {
  return reply.general_windows ?? (reply.source === "category" ? [] : reply.windows);
}

export function useCombos(params: { status?: string | null; branch_id?: string | null }) {
  return useMenuQuery(["combos", params], () => menuGet<ComboDetail[]>("/menu/combos", { status: params.status ?? undefined, branch_id: params.branch_id ?? undefined }));
}

export function useCombo(id: string | undefined) {
  return useMenuQuery(["combo", id], () => menuGet<ComboDetail>(path(id ?? "")), Boolean(id));
}

export function useComboSchedule(id: string | undefined) {
  return useMenuQuery(["combo-schedule", id], () => menuGet<ScheduleReply>(`${path(id ?? "")}/availability-schedule`), Boolean(id));
}

export function useSaveCombo() {
  return useMenuMutation(({ values, status, primary, onProgress }: { values: ComboValues; status: "active" | null; primary: string; onProgress: (values: ComboValues) => void }) => saveCombo(values, status, primary, onProgress));
}

export function useComboStatus() {
  return useMenuMutation(({ id, status }: { id: string; status: ComboStatus }) => menuSend<ComboDetail>("patch", path(id), { status }));
}

/*
 * The list has no search on the server: by name
 * in any language, on the page.
 */
export function filterCombos(rows: readonly ComboDetail[], search: string): ComboDetail[] {
  const text = search.trim().toLowerCase();

  if (!text) return [...rows];

  return rows.filter((row) => [row.name, ...Object.values(row.names ?? {})].some((name) => name.toLowerCase().includes(text)));
}

export function sortCombos(rows: readonly ComboDetail[]): ComboDetail[] {
  return [...rows].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));
}

/*
 * Swap a combo with its neighbour in the shown
 * order; every combo gets its new place
 * (PATCH /menu/combos/reorder). Null at either
 * end.
 */
export function moveCombo(rows: readonly ComboDetail[], id: string, direction: -1 | 1): { id: string; sort_order: number }[] | null {
  const ordered = sortCombos(rows);
  const at = ordered.findIndex((row) => row.id === id);
  const to = at + direction;

  if (at < 0 || to < 0 || to >= ordered.length) return null;

  const moved = ordered[at]!;

  ordered[at] = ordered[to]!;
  ordered[to] = moved;

  return ordered.map((row, index) => ({ id: row.id, sort_order: index }));
}

export function useReorderCombos() {
  return useMenuMutation((items: { id: string; sort_order: number }[]) => menuSend<unknown>("patch", "/menu/combos/reorder", { items }));
}
