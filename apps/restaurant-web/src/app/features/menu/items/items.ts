import {
  ALLERGENS,
  BUILDER_KINDS,
  SALES_CHANNELS,
  type BranchMenuDto,
  type BuilderKind,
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
  useMenuMutation,
  useMenuQuery,
  windowsFromRows,
  type Names,
  type ScheduleRow,
  type ScheduleWindow,
} from "../menu-common";

/*
 * ==========================================
 * MENU ITEMS (MNU v1.1 §4, v2.0 §1.3–§2.3)
 * ==========================================
 *
 * The contract needs an item before its pictures,
 * barcodes, add-ons and schedule, so saving is a
 * series of requests. Each finished step is kept
 * in the values: after a failure, saving again
 * carries on instead of repeating it.
 */
export const ITEM_STATUSES = ["draft", "active", "inactive"] as const;
export const BARCODE_TYPES = ["ean13", "ean8", "upc", "code128", "qr", "other"] as const;
export const MAX_IMAGES = 10;
export const DESCRIPTION_MAX = 500;

/*
 * M1 v2.1 §3.2: a badge per menu language, up
 * to 40 characters each.
 */
export const BADGE_MAX = 40;

export type ItemStatus = (typeof ITEM_STATUSES)[number] | "archived";

export const STATUS_TONE: Record<ItemStatus, "success" | "neutral" | "warning"> = {
  active: "success",
  draft: "neutral",
  inactive: "warning",
  archived: "neutral",
};
export type BarcodeType = (typeof BARCODE_TYPES)[number];

export { ALLERGENS, BUILDER_KINDS, SALES_CHANNELS };

export interface MenuItem {
  id: string;
  branch_id: string | null;
  category_id: string;
  category_name?: string | null;
  name: string;
  names?: Names;
  description?: string | null;
  descriptions?: Names;
  sku: string | null;
  base_price: string;
  is_open_price: boolean;
  min_amount: string | null;
  max_amount: string | null;
  default_tax_group_code?: string | null;
  status: ItemStatus;
  sort_order?: number;
  is_featured: boolean;

  /*
   * M1 v2.1 §3.2: `badge_label` is the first
   * language of `badge_labels`.
   */
  badge_label?: string | null;
  badge_labels?: Names | null;
  calories?: number | null;
  allergens?: string[];
  has_image: boolean;
  image_url: string | null;

  /*
   * M1 v2.1 §3.1 / §3.4: where it is sold
   * (all six by default) and its
   * build-your-order dish (null = a plain item).
   */
  channels?: string[];
  builder?: string | null;
}

export interface ItemImage {
  id: string;
  image_url: string;
  sort_order: number;
  is_primary: boolean;
}

export interface ItemBarcode {
  id: string;
  barcode: string;
  barcode_type: BarcodeType;
  is_primary: boolean;
}

export interface OptionOverride {
  id: string;
  branch_id: string;
  reason: string | null;
  expires_at: string | null;
}

export interface LinkedGroup {
  link_id: string;
  display_order: number;
  id: string;
  name: string;
  names?: Names;
  min_select: number;
  max_select: number;
  is_required: boolean;
  status: "active" | "inactive";
  options: {
    id: string;
    name: string;
    names?: Names;
    price_delta: string;
    sort_order: number;
    status: "active" | "inactive";
    is_default?: boolean;
    branch_overrides?: OptionOverride[];
    layer_art?: string | null;
    layer_count?: number | null;
    layer_image_url?: string | null;
  }[];
}

export interface MenuItemDetail extends MenuItem {
  images?: ItemImage[];
  barcodes: ItemBarcode[];
  modifier_groups: LinkedGroup[];
  base_currency?: string;
  currency_prices?: Record<string, string | number>;
  warnings?: string[];
}

export interface ItemPage {
  items: MenuItem[];
  total: number;
  page: number;
  limit: number;
}

/*
 * A picture on the page: a new file waiting to
 * upload, or one the server has (`id`).
 */
export interface PendingImage {
  key: string;
  file: File | null;
  url: string;
  uploaded: boolean;
  id?: string;
}

export interface BarcodeValues {
  key: string;
  barcode: string;
  type: BarcodeType;
  isPrimary: boolean;
  saved: boolean;
  id?: string;
}

/*
 * What the item had when the page opened, so an
 * edit sends only changes (and clears what was
 * emptied).
 */
export interface ItemOriginal {
  names: Names;
  descriptions: Names;
  badges: Names;
  channels: string[];
  builder: string;
  currencyPrices: Record<string, string>;
}

export interface ItemValues {
  id: string | null;
  original: ItemOriginal | null;
  names: Names;
  descriptions: Names;
  categoryId: string;
  branchId: string;
  sku: string;
  isOpenPrice: boolean;
  price: string;
  min: string;
  max: string;
  taxCode: string;
  sortOrder: string;
  featured: boolean;
  badges: Names;
  calories: string;
  allergens: string[];
  builder: string;
  channels: string[];
  currencyPrices: Record<string, string>;
  images: PendingImage[];
  removedImageIds: string[];
  barcodes: BarcodeValues[];
  removedBarcodeIds: string[];
  groupIds: string[];
  linkedGroupIds: string[];
  schedule: ScheduleRow[];
  scheduleSaved: boolean;
}

export function emptyItem(): ItemValues {
  return {
    id: null,
    original: null,
    names: {},
    descriptions: {},
    categoryId: "",
    branchId: "all",
    sku: "",
    isOpenPrice: false,
    price: "",
    min: "",
    max: "",
    taxCode: "",
    sortOrder: "0",
    featured: false,
    badges: {},
    calories: "",
    allergens: [],
    builder: "none",
    channels: [...SALES_CHANNELS],
    currencyPrices: {},
    images: [],
    removedImageIds: [],
    barcodes: [],
    removedBarcodeIds: [],
    groupIds: [],
    linkedGroupIds: [],
    schedule: [],
    scheduleSaved: true,
  };
}

/*
 * Channels the way the server answers them:
 * the contract's order, no repeats.
 */
export function orderedChannels(channels: readonly string[]): string[] {
  return SALES_CHANNELS.filter((channel) => channels.includes(channel));
}

/*
 * An item from before M1 may answer the single
 * `badge_label` only: it is the main language.
 */
export function badgesOf(item: Pick<MenuItem, "badge_labels" | "badge_label" | "names">, primary?: string): Names {
  if (item.badge_labels && Object.keys(item.badge_labels).length) return { ...item.badge_labels };

  const main = primary ?? Object.keys(item.names ?? {})[0];

  return item.badge_label && main ? { [main]: item.badge_label } : {};
}

function originalOf(item: MenuItem, fallback: ItemValues, currencyPrices: Record<string, string>): ItemOriginal {
  return {
    names: item.names ?? fallback.names,
    descriptions: item.descriptions ?? fallback.descriptions,
    badges: badgesOf(item),
    channels: item.channels ? orderedChannels(item.channels) : [...SALES_CHANNELS],
    builder: item.builder ?? "none",
    currencyPrices,
  };
}

function plain(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";

  return String(Number(value));
}

/*
 * The page's values for an item the server has.
 * Pictures come resolved for <img>; the cover is
 * the server's main picture.
 */
export function valuesFromItem(item: MenuItemDetail, windows: readonly ScheduleWindow[], resolve: (path: string) => string): ItemValues {
  const images = [...(item.images ?? [])].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order);
  const currencyPrices = Object.fromEntries(Object.entries(item.currency_prices ?? {}).map(([code, price]) => [code, plain(price)]));
  const names = item.names ?? {};
  const descriptions = item.descriptions ?? {};
  const groups = [...item.modifier_groups].sort((a, b) => a.display_order - b.display_order).map((group) => group.id);
  const original = originalOf(item, emptyItem(), currencyPrices);

  return {
    ...emptyItem(),
    id: item.id,
    original,
    names: { ...names },
    descriptions: { ...descriptions },
    categoryId: item.category_id,
    branchId: item.branch_id ?? "all",
    sku: item.sku ?? "",
    isOpenPrice: item.is_open_price,
    price: item.is_open_price ? "" : plain(item.base_price),
    min: plain(item.min_amount),
    max: plain(item.max_amount),
    taxCode: item.default_tax_group_code ?? "",
    sortOrder: String(item.sort_order ?? 0),
    featured: item.is_featured,
    badges: { ...original.badges },
    calories: item.calories === null || item.calories === undefined ? "" : String(item.calories),
    allergens: [...(item.allergens ?? [])],
    builder: original.builder,
    channels: [...original.channels],
    currencyPrices,
    images: images.map((image) => ({ key: `image-${image.id}`, file: null, url: resolve(image.image_url), uploaded: true, id: image.id })),
    barcodes: item.barcodes.map((row) => ({ key: `barcode-${row.id}`, barcode: row.barcode, type: row.barcode_type, isPrimary: row.is_primary, saved: true, id: row.id })),
    groupIds: groups,
    linkedGroupIds: groups,
    schedule: rowsFromWindows(windows),
    scheduleSaved: true,
  };
}

const AMOUNT = /^\d+([.,]\d{1,4})?$/;
const SKU = /^[\p{L}\p{N}._\-/]{1,60}$/u;
const BARCODE = /^[\p{L}\p{N}.-]{3,60}$/u;

function amount(value: string): number {
  return Number(value.trim().replace(",", "."));
}

function positive(value: string): boolean {
  return AMOUNT.test(value.trim()) && amount(value) > 0;
}

/*
 * Barcodes (items and combos alike): 3–60
 * letters, numbers, dots or dashes, none twice.
 */
export function barcodesProblem(rows: readonly Pick<BarcodeValues, "barcode">[]): string | null {
  const codes = rows.map((row) => row.barcode.trim().toLowerCase());

  if (rows.some((row) => !BARCODE.test(row.barcode.trim()))) return "items.errors.barcode";

  return new Set(codes).size !== codes.length ? "items.errors.barcodeRepeated" : null;
}

export type ItemField = "names" | "descriptions" | "badges" | "category" | "sku" | "price" | "range" | "calories" | "currency" | "channels" | "barcodes" | "schedule" | "images";

/*
 * The problems that stop any save, by field. What
 * only a published item needs is in `checklist`.
 */
export function itemProblems(values: ItemValues, languages: readonly string[]): Partial<Record<ItemField, string>> {
  const problems: Partial<Record<ItemField, string>> = {};
  const names = namesError(values.names, languages, NAME_MAX);

  if (names) problems.names = names;
  if (Object.values(values.descriptions).some((text) => text.trim().length > DESCRIPTION_MAX)) problems.descriptions = "items.errors.description";
  if (Object.values(values.badges).some((text) => text.trim().length > BADGE_MAX)) problems.badges = "items.errors.badge";
  if (!values.categoryId) problems.category = "items.errors.category";
  if (values.sku.trim() && !SKU.test(values.sku.trim())) problems.sku = "items.errors.sku";

  if (values.isOpenPrice) {
    if (!positive(values.min) || !positive(values.max)) problems.range = "items.errors.limits";
    else if (amount(values.min) > amount(values.max)) problems.range = "items.errors.range";
  } else if (!positive(values.price)) {
    problems.price = "items.errors.price";
  }

  if (values.calories.trim() && (!/^\d+$/.test(values.calories.trim()) || Number(values.calories) > 20000)) problems.calories = "items.errors.calories";
  if (Object.values(values.currencyPrices).some((price) => price.trim() && !positive(price))) problems.currency = "items.errors.price";
  if (!values.channels.length) problems.channels = "items.errors.channels";

  const barcodes = barcodesProblem(values.barcodes);

  if (barcodes) problems.barcodes = barcodes;

  const schedule = scheduleProblem(values.schedule);

  if (schedule) problems.schedule = schedule;

  const image = values.images.map((row) => (row.file ? imageProblem(row.file) : null)).find(Boolean);

  if (image) problems.images = image;

  return problems;
}

export interface CheckRow {
  key: "name" | "description" | "category" | "price" | "tax" | "image" | "channels" | "currency";
  done: boolean;
  required: boolean;
}

/*
 * What the page's progress card shows. Required
 * rows are what the server insists on to publish.
 */
export function checklist(values: ItemValues, languages: readonly string[], extraCurrencies: readonly string[]): CheckRow[] {
  const problems = itemProblems(values, languages);

  return [
    { key: "name", done: !problems.names, required: true },
    { key: "description", done: Boolean((values.descriptions[languages[0] ?? ""] ?? "").trim()), required: false },
    { key: "category", done: !problems.category, required: true },
    { key: "price", done: !problems.price && !problems.range, required: true },
    { key: "tax", done: Boolean(values.taxCode), required: false },
    { key: "image", done: values.images.length > 0, required: false },
    { key: "channels", done: !problems.channels, required: false },
    { key: "currency", done: values.isOpenPrice || extraCurrencies.every((code) => positive(values.currencyPrices[code] ?? "")), required: !values.isOpenPrice && extraCurrencies.length > 0 },
  ];
}

export function canPublish(rows: readonly CheckRow[]): boolean {
  return rows.every((row) => row.done || !row.required);
}

/*
 * An edit sends names that changed, and `null`
 * for a currency price that was emptied.
 */
function currencyBody(values: ItemValues): Record<string, number | null> {
  const out: Record<string, number | null> = {};

  for (const [code, price] of Object.entries(values.currencyPrices)) {
    if (price.trim()) out[code] = amount(price);
  }

  for (const code of Object.keys(values.original?.currencyPrices ?? {})) {
    if (!(values.currencyPrices[code] ?? "").trim()) out[code] = null;
  }

  return out;
}

export function itemBody(values: ItemValues, isNew: boolean): Record<string, unknown> {
  const prices = currencyBody(values);
  const names = namesBody(values.names, values.original?.names);
  const descriptions = namesBody(values.descriptions, values.original?.descriptions);
  const badges = namesBody(values.badges, isNew ? null : (values.original?.badges ?? {}));
  const channels = orderedChannels(values.channels);
  const builder = values.builder === "none" ? null : values.builder;
  const before = values.original;
  const channelsChanged = isNew || !before || channels.join() !== orderedChannels(before.channels).join();
  const builderChanged = isNew ? builder !== null : !before || values.builder !== before.builder;
  const sku = values.sku.trim();
  const calories = values.calories.trim();

  return {
    ...(Object.keys(names).length || isNew ? { names } : {}),
    ...(Object.keys(descriptions).length ? { descriptions } : {}),
    category_id: values.categoryId,
    ...(isNew && values.branchId !== "all" ? { branch_id: values.branchId } : {}),
    ...(sku || !isNew ? { sku: sku || null } : {}),
    ...(values.isOpenPrice
      ? { is_open_price: true, min_amount: amount(values.min), max_amount: amount(values.max) }
      : { is_open_price: false, base_price: amount(values.price) }),
    ...(values.taxCode || !isNew ? { default_tax_group_code: values.taxCode || null } : {}),
    sort_order: Number(values.sortOrder) || 0,
    is_featured: values.featured,
    ...(Object.keys(badges).length ? { badge_labels: badges } : {}),
    ...(channelsChanged ? { channels } : {}),
    ...(builderChanged ? { builder } : {}),
    calories: calories ? Number(calories) : null,
    allergens: values.allergens,
    ...(Object.keys(prices).length ? { currency_prices: prices } : {}),
  };
}

export interface SaveResult {
  values: ItemValues;
}

/*
 * The one on the server that is the main picture.
 */
function primaryOf(images: readonly ItemImage[]): string | null {
  return images.find((image) => image.is_primary)?.id ?? null;
}

/*
 * Every step reports what it finished, so a failed
 * save leaves the page knowing what is already done.
 * `status` is set last, once everything else is in.
 */
export async function saveItem(start: ItemValues, status: "active" | "inactive" | "draft" | null, onProgress: (values: ItemValues) => void): Promise<SaveResult> {
  let values = start;

  const step = (patch: Partial<ItemValues>) => {
    values = { ...values, ...patch };
    onProgress(values);
  };

  const isNew = !values.id;
  const body = itemBody(values, isNew);

  const item = values.id
    ? Object.keys(body).length
      ? await menuSend<MenuItemDetail>("patch", `/menu/items/${values.id}`, body)
      : await menuGet<MenuItemDetail>(`/menu/items/${values.id}`)
    : await menuSend<MenuItemDetail>("post", "/menu/items", { ...body, status: "draft" });

  step({
    id: item.id,
    original: originalOf(item, values, Object.fromEntries(Object.entries(values.currencyPrices).filter(([, price]) => price.trim()))),
  });

  const path = `/menu/items/${item.id}`;
  let pictures = item.images ?? [];

  for (const id of values.removedImageIds) {
    pictures = (await menuSend<MenuItemDetail>("delete", `${path}/images/${id}`)).images ?? [];
    step({ removedImageIds: values.removedImageIds.filter((other) => other !== id) });
  }

  for (const image of values.images) {
    if (image.uploaded || !image.file) continue;

    const known = new Set(pictures.map((row) => row.id));

    pictures = await menuUpload<ItemImage[]>(`${path}/images`, image.file);

    const added = pictures.find((row) => !known.has(row.id));

    step({ images: values.images.map((row) => (row.key === image.key ? { ...row, uploaded: true, id: added?.id } : row)) });
  }

  const cover = values.images[0]?.id;

  if (cover && cover !== primaryOf(pictures)) await menuSend("patch", `${path}/images/${cover}`, { is_primary: true });

  for (const id of values.removedBarcodeIds) {
    await menuSend("delete", `${path}/barcodes/${id}`);
    step({ removedBarcodeIds: values.removedBarcodeIds.filter((other) => other !== id) });
  }

  for (const row of values.barcodes) {
    if (row.saved) continue;

    const saved = await menuSend<MenuItemDetail>("post", `${path}/barcodes`, { barcode: row.barcode.trim(), barcode_type: row.type, is_primary: row.isPrimary });
    const id = saved.barcodes.find((other) => other.barcode === row.barcode.trim())?.id;

    step({ barcodes: values.barcodes.map((other) => (other.key === row.key ? { ...other, saved: true, id } : other)) });
  }

  for (const id of values.linkedGroupIds) {
    if (values.groupIds.includes(id)) continue;

    await menuSend("delete", `${path}/modifier-groups/${id}`);
    step({ linkedGroupIds: values.linkedGroupIds.filter((other) => other !== id) });
  }

  for (const [index, id] of values.groupIds.entries()) {
    if (values.linkedGroupIds.includes(id)) continue;

    await menuSend("post", `${path}/modifier-groups`, { modifier_group_id: id, display_order: index });
    step({ linkedGroupIds: [...values.linkedGroupIds, id] });
  }

  if (!values.scheduleSaved) {
    await menuSend("put", `${path}/availability-schedule`, { windows: windowsFromRows(values.schedule) });
    step({ scheduleSaved: true });
  }

  if (status && status !== item.status) await menuSend("patch", path, { status });

  return { values };
}

/*
 * The cover is the first picture: saving makes it
 * the server's main one.
 */
export function moveToCover(images: readonly PendingImage[], key: string): PendingImage[] {
  const row = images.find((image) => image.key === key);

  return row ? [row, ...images.filter((image) => image.key !== key)] : [...images];
}

export interface PreviewContext {
  languages: string[];
  currency: string;
  categoryName: string;
  groups: BranchMenuDto["categories"][number]["items"][number]["modifier_groups"];
}

/*
 * The item as a guest gets it, for the live menu.
 */
export function previewMenu(values: ItemValues, context: PreviewContext): BranchMenuDto {
  const primary = context.languages[0] ?? "ar";
  const cover = values.images[0]?.url ?? null;

  return {
    branch_id: "preview",
    channel: "qr_order",
    currency_code: context.currency,
    menu_languages: context.languages,
    menu_version: 0,
    local_time: "12:00",
    local_day_of_week: 0,
    combos: [],
    categories: [
      {
        id: "preview-category",
        name: context.categoryName,
        names: { [primary]: context.categoryName },
        has_image: false,
        image_url: null,
        level: 1,
        sort_order: 0,
        children: [],
        items: [
          {
            id: "preview-item",
            name: values.names[primary] ?? "",
            names: values.names,
            description: values.descriptions[primary] ?? null,
            descriptions: values.descriptions,
            sku: values.sku || null,
            calories: values.calories.trim() ? Number(values.calories) : null,
            allergens: values.allergens as BranchMenuDto["categories"][number]["items"][number]["allergens"],
            has_image: Boolean(cover),
            image_url: cover,
            is_open_price: values.isOpenPrice,
            price: values.isOpenPrice ? null : String(amount(values.price) || 0),
            min_amount: values.isOpenPrice ? String(amount(values.min) || 0) : null,
            max_amount: values.isOpenPrice ? String(amount(values.max) || 0) : null,
            price_source: values.isOpenPrice ? "open_price" : "base",
            tax_group_code: values.taxCode || null,
            available: true,
            unavailable_reason: null,
            is_featured: values.featured,
            badge_label: (values.badges[primary] ?? "").trim() || null,
            badge_labels: values.badges,
            modifier_groups: context.groups,
            builder: values.builder === "none" ? null : (values.builder as BuilderKind),
          },
        ],
      },
    ],
  };
}

export function useItems(params: Record<string, unknown>) {
  return useMenuQuery(["items", params], () => menuGet<ItemPage>("/menu/items", params));
}

export function useItem(id: string | undefined) {
  return useMenuQuery(["item", id], () => menuGet<MenuItemDetail>(`/menu/items/${id}`), Boolean(id));
}

export interface ScheduleReply {
  windows: ScheduleWindow[];
  source?: "branch" | "general" | "category";
  category_id?: string | null;
  general_windows?: ScheduleWindow[];
  branch_windows?: ScheduleWindow[];
}

/*
 * The item's own times to edit: one taken from
 * its category isn't the item's.
 */
export function scheduleToEdit(reply: ScheduleReply): ScheduleWindow[] {
  return reply.general_windows ?? (reply.source === "category" ? [] : reply.windows);
}

/*
 * No branch: the item's own (general) schedule.
 */
/*
 * `owner`: items or combos — the same endpoints
 * and replies (v2.0 §2.5, §2.11).
 */
export type ScheduleOwner = "/menu/items" | "/menu/combos";

export function useItemSchedule(id: string | undefined, branchId?: string, owner: ScheduleOwner = "/menu/items") {
  return useMenuQuery([owner === "/menu/items" ? "item-schedule" : "combo-schedule", id, branchId ?? null], () => menuGet<ScheduleReply>(`${owner}/${id}/availability-schedule`, { branch_id: branchId }), Boolean(id));
}

export function useSaveSchedule(owner: ScheduleOwner = "/menu/items") {
  return useMenuMutation(({ id, branchId, rows }: { id: string; branchId?: string; rows: readonly ScheduleRow[] }) => menuSend<ScheduleReply>("put", `${owner}/${id}/availability-schedule${branchId ? `?branch_id=${encodeURIComponent(branchId)}` : ""}`, { windows: windowsFromRows(rows) }));
}

export function useSaveItem() {
  return useMenuMutation(({ values, status, onProgress }: { values: ItemValues; status: "active" | "inactive" | "draft" | null; onProgress: (values: ItemValues) => void }) => saveItem(values, status, onProgress));
}

export function useItemStatus() {
  return useMenuMutation(({ id, status }: { id: string; status: ItemStatus }) => menuSend<MenuItemDetail>("patch", `/menu/items/${id}`, { status }));
}
