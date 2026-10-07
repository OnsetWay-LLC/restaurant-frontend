import {
  z,
} from "zod";

import {
  randomCode,
} from "../../../lib/random-code";

import {
  COSTING_METHODS,
  type CreateItemRequestDto,
  type Item,
  type ItemDto,
  type ItemValuation,
  type ItemValuationDto,
  type UpdateItemRequestDto,
} from "./items.types";

export function mapItem(dto: ItemDto): Item {
  return {
    id: dto.id,
    branchId: dto.branch_id ?? null,
    sku: dto.sku,
    name: dto.name,
    baseUomId: dto.base_uom_id,
    requiresBatchTracking: Boolean(dto.requires_batch_tracking),
    costingMethod: dto.costing_method,
    movingAvgCost: dto.moving_avg_cost ?? null,
    allowNegativeStock: Boolean(dto.allow_negative_stock),
    status: dto.status,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at ?? null,
  };
}

/* ==========================================
 * SKU
 * ==========================================
 *
 * The Backend upper-cases the SKU and trims
 * it (§2) — we do the same while typing, so
 * people see what will be saved.
 */
export const SKU_MAX = 64;

export const NAME_MAX = 200;

export function normalizeSku(value: string): string {
  return value.toUpperCase().replace(/\s+/g, "-").slice(0, SKU_MAX);
}

/*
 * A starting SKU from the name (people can
 * change it):
 *   "Olive Oil"     → OLIVE-OIL
 *   "Extra Virgin Olive Oil 1L" → EXTRA-VIRGIN-OLIVE-OIL-1L
 *   "سكر"           → ITEM-7K2M (random)
 */
export function suggestSku(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");

  return base.length >= 2 ? base : `ITEM-${randomCode(4)}`;
}

/* ==========================================
 * ITEM FORM (messages = keys in
 * restaurant/inventory)
 * ========================================== */

export const itemFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "items.form.errors.nameRequired")
      .max(NAME_MAX, "items.form.errors.tooLong"),
    sku: z
      .string()
      .trim()
      .min(1, "items.form.errors.skuRequired")
      .max(SKU_MAX, "items.form.errors.tooLong"),
    baseUomId: z.string(),
    scope: z.enum(["restaurant", "branch"]),
    branchId: z.string(),
    costingMethod: z.enum(COSTING_METHODS),
    allowNegativeStock: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.scope === "branch" && !values.branchId) {
      context.addIssue({
        code: "custom",
        path: ["branchId"],
        message: "items.form.errors.branchRequired",
      });
    }
  });

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export const NEW_ITEM: ItemFormValues = {
  name: "",
  sku: "",
  baseUomId: "",
  scope: "restaurant",
  branchId: "",
  costingMethod: "weighted_average",
  allowNegativeStock: false,
};

/*
 * Whole restaurant = branch_id left out
 * (Items §2: "فارغ = الصنف للمطعم كله"). An
 * explicit null was answered with 404 by the
 * server (looked up as a branch).
 */
export function toCreateItemRequest(values: ItemFormValues): CreateItemRequestDto {
  return {
    sku: normalizeSku(values.sku.trim()),
    name: values.name.trim(),
    base_uom_id: values.baseUomId,
    ...(values.scope === "branch" ? { branch_id: values.branchId } : {}),
    costing_method: values.costingMethod,
    allow_negative_stock: values.allowNegativeStock,
  };
}

/*
 * Only what changed: an empty PATCH is
 * NOTHING_TO_UPDATE (§5).
 */
export function buildItemPatch(
  item: Pick<Item, "name" | "sku"> & Partial<Pick<Item, "allowNegativeStock">>,
  values: Pick<ItemFormValues, "name" | "sku"> & Partial<Pick<ItemFormValues, "allowNegativeStock">>,
): UpdateItemRequestDto {
  const patch: UpdateItemRequestDto = {};

  const name = values.name.trim();
  const sku = normalizeSku(values.sku.trim());

  if (name && name !== item.name) {
    patch.name = name;
  }

  if (sku && sku !== item.sku) {
    patch.sku = sku;
  }

  if (
    values.allowNegativeStock !== undefined &&
    values.allowNegativeStock !== Boolean(item.allowNegativeStock)
  ) {
    patch.allow_negative_stock = values.allowNegativeStock;
  }

  return patch;
}

export function mapItemValuation(dto: ItemValuationDto): ItemValuation {
  return {
    itemId: dto.item_id,
    costingMethod: dto.costing_method,
    movingAvgCost: dto.moving_avg_cost ?? null,
    qtyOnHand: dto.qty_on_hand,
    totalValue: dto.total_value,
    layers: (dto.layers ?? []).map((layer) => ({
      batchId: layer.batch_id,
      batchNo: layer.batch_no,
      expiryDate: layer.expiry_date,
      unitCost: layer.unit_cost ?? null,
      qtyOnHand: layer.qty_on_hand,
      value: layer.value,
    })),
    unbatchedQty: dto.unbatched_qty ?? "0",
  };
}