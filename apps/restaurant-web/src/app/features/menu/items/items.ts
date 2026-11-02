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
  scheduleProblem,
  useMenuMutation,
  useMenuQuery,
  windowsFromRows,
  type Names,
  type ScheduleRow,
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

export type ItemStatus = (typeof ITEM_STATUSES)[number] | "archived";
export type BarcodeType = (typeof BARCODE_TYPES)[number];

export { ALLERGENS, BUILDER_KINDS, SALES_CHANNELS };

export interface MenuItem {
  id: string;
  branch_id: string | null;
  category_id: string;
  category_name?: string | null;
  name: string;
  names?: Names;
  sku: string | null;
  base_price: string;
  is_open_price: boolean;
  min_amount: string | null;
  max_amount: string | null;
  status: ItemStatus;
  is_featured: boolean;
  has_image: boolean;
  image_url: string | null;

  /*
   * Not in the contract yet: a reply that has
   * them means the server keeps them.
   */
  channels?: string[];
  builder?: string | null;
}

export interface ItemPage {
  items: MenuItem[];
  total: number;
  page: number;
  limit: number;
}

export interface PendingImage {
  key: string;
  file: File;
  url: string;
  uploaded: boolean;
}

export interface BarcodeValues {
  key: string;
  barcode: string;
  type: BarcodeType;
  isPrimary: boolean;
  saved: boolean;
}

export interface ItemValues {
  id: string | null;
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
  badge: string;
  calories: string;
  allergens: string[];
  builder: string;
  channels: string[];
  currencyPrices: Record<string, string>;
  images: PendingImage[];
  barcodes: BarcodeValues[];
  groupIds: string[];
  linkedGroupIds: string[];
  schedule: ScheduleRow[];
  scheduleSaved: boolean;
}

export function emptyItem(): ItemValues {
  return {
    id: null,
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
    badge: "",
    calories: "",
    allergens: [],
    builder: "none",
    channels: [...SALES_CHANNELS],
    currencyPrices: {},
    images: [],
    barcodes: [],
    groupIds: [],
    linkedGroupIds: [],
    schedule: [],
    scheduleSaved: false,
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

export type ItemField = "names" | "descriptions" | "category" | "sku" | "price" | "range" | "calories" | "currency" | "channels" | "barcodes" | "schedule" | "images";

/*
 * The problems that stop any save, by field. What
 * only a published item needs is in `checklist`.
 */
export function itemProblems(values: ItemValues, languages: readonly string[]): Partial<Record<ItemField, string>> {
  const problems: Partial<Record<ItemField, string>> = {};
  const names = namesError(values.names, languages, NAME_MAX);

  if (names) problems.names = names;
  if (Object.values(values.descriptions).some((text) => text.trim().length > DESCRIPTION_MAX)) problems.descriptions = "items.errors.description";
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

  const codes = values.barcodes.map((row) => row.barcode.trim().toLowerCase());

  if (values.barcodes.some((row) => !BARCODE.test(row.barcode.trim()))) problems.barcodes = "items.errors.barcode";
  else if (new Set(codes).size !== codes.length) problems.barcodes = "items.errors.barcodeRepeated";

  const schedule = scheduleProblem(values.schedule);

  if (schedule) problems.schedule = schedule;

  const image = values.images.map((row) => imageProblem(row.file)).find(Boolean);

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

export function itemBody(values: ItemValues, isNew: boolean): Record<string, unknown> {
  const prices = Object.fromEntries(Object.entries(values.currencyPrices).filter(([, price]) => price.trim()).map(([code, price]) => [code, amount(price)]));
  const descriptions = namesBody(values.descriptions);
  const sku = values.sku.trim();
  const badge = values.badge.trim();
  const calories = values.calories.trim();

  return {
    names: namesBody(values.names),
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
    ...(badge || !isNew ? { badge_label: badge || null } : {}),
    calories: calories ? Number(calories) : null,
    allergens: values.allergens,
    ...(Object.keys(prices).length ? { currency_prices: prices } : {}),
  };
}

/*
 * Asked of the backend, not in the contract yet
 * (a strict server refuses unknown fields).
 */
export function pendingBody(values: ItemValues): Record<string, unknown> {
  return { channels: values.channels, builder: values.builder === "none" ? null : values.builder };
}

export function serverKeepsPending(item: MenuItem): boolean {
  return "channels" in item;
}

export interface SaveResult {
  values: ItemValues;
  pendingDropped: boolean;
}

/*
 * Every step reports what it finished, so a failed
 * save leaves the page knowing what is already done.
 */
export async function saveItem(start: ItemValues, publish: boolean, onProgress: (values: ItemValues) => void): Promise<SaveResult> {
  let values = start;

  const step = (patch: Partial<ItemValues>) => {
    values = { ...values, ...patch };
    onProgress(values);
  };

  const item = values.id
    ? await menuSend<MenuItem>("patch", `/menu/items/${values.id}`, itemBody(values, false))
    : await menuSend<MenuItem>("post", "/menu/items", { ...itemBody(values, true), status: "draft" });

  step({ id: item.id });

  const path = `/menu/items/${item.id}`;
  const pendingDropped = !serverKeepsPending(item);

  if (!pendingDropped) await menuSend("patch", path, pendingBody(values));

  for (const image of values.images) {
    if (image.uploaded) continue;

    await menuUpload(`${path}/images`, image.file);
    step({ images: values.images.map((row) => (row.key === image.key ? { ...row, uploaded: true } : row)) });
  }

  for (const row of values.barcodes) {
    if (row.saved) continue;

    await menuSend("post", `${path}/barcodes`, { barcode: row.barcode.trim(), barcode_type: row.type, is_primary: row.isPrimary });
    step({ barcodes: values.barcodes.map((other) => (other.key === row.key ? { ...other, saved: true } : other)) });
  }

  for (const [index, id] of values.groupIds.entries()) {
    if (values.linkedGroupIds.includes(id)) continue;

    await menuSend("post", `${path}/modifier-groups`, { modifier_group_id: id, display_order: index });
    step({ linkedGroupIds: [...values.linkedGroupIds, id] });
  }

  if (values.schedule.length && !values.scheduleSaved) {
    await menuSend("put", `${path}/availability-schedule`, { windows: windowsFromRows(values.schedule) });
    step({ scheduleSaved: true });
  }

  if (publish) await menuSend("patch", path, { status: "active" });

  return { values, pendingDropped };
}

/*
 * The cover is the first picture: the server makes
 * the first upload the main one.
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
            badge_label: values.badge.trim() || null,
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

export function useSaveItem() {
  return useMenuMutation(({ values, publish, onProgress }: { values: ItemValues; publish: boolean; onProgress: (values: ItemValues) => void }) => saveItem(values, publish, onProgress));
}
