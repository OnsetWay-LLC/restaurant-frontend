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
};

export function toCreateItemRequest(values: ItemFormValues): CreateItemRequestDto {
  return {
    sku: normalizeSku(values.sku.trim()),
    name: values.name.trim(),
    base_uom_id: values.baseUomId,
    branch_id: values.scope === "branch" ? values.branchId : null,
    costing_method: values.costingMethod,
  };
}

/*
 * Only what changed: an empty PATCH is
 * NOTHING_TO_UPDATE (§5).
 */
export function buildItemPatch(
  item: Pick<Item, "name" | "sku">,
  values: Pick<ItemFormValues, "name" | "sku">,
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

  return patch;
}
