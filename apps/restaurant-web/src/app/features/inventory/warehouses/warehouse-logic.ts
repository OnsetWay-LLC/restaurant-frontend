import {
  z,
} from "zod";

import {
  randomCode,
} from "../../../lib/random-code";

import {
  STORAGE_KINDS,
  WAREHOUSE_TYPES,
  type CreateWarehouseRequestDto,
  type StorageKind,
  type SupplyLink,
  type SupplyLinkDto,
  type UpdateWarehouseRequestDto,
  type Warehouse,
  type WarehouseDto,
  type WarehouseStatus,
} from "./warehouses.types";

export function mapWarehouse(dto: WarehouseDto): Warehouse {
  return {
    id: dto.id,
    branchId: dto.branch_id ?? null,
    code: dto.code,
    name: dto.name,
    type: dto.warehouse_type,
    costingMethod: dto.costing_method,
    status: dto.status,
    isActive: dto.is_active,
    frozenAt: dto.frozen_at,
    frozenReason: dto.frozen_reason,
    frozenBy: dto.frozen_by,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at,
    storageKind: dto.storage_kind ?? "general",
    isSystem: Boolean(dto.is_system),
  };
}

/*
 * ==========================================
 * SYSTEM WAREHOUSES (v1.5 §1.1)
 * ==========================================
 *
 * "In transit" and "scrap" show up in the
 * list and the balances, but never in a
 * picker where people move stock (receive,
 * issue, count, transfer, vouchers).
 */
export function selectableWarehouses<T extends Pick<Warehouse, "isSystem">>(
  warehouses: readonly T[],
): T[] {
  return warehouses.filter((warehouse) => !warehouse.isSystem);
}

/*
 * A storage kind people can pick (the
 * system ones fall back to general when a
 * form needs a value).
 */
export function pickableStorageKind(kind: string | null | undefined): StorageKind {
  return (STORAGE_KINDS as readonly string[]).includes(kind ?? "")
    ? (kind as StorageKind)
    : "general";
}

export function mapSupplyLink(dto: SupplyLinkDto): SupplyLink {
  return {
    id: dto.id,
    sourceWarehouseId: dto.source_warehouse_id,
    targetWarehouseId: dto.target_warehouse_id,
    priority: dto.priority,
    isActive: dto.is_active,
    createdAt: dto.created_at,
  };
}

/*
 * ==========================================
 * HIDDEN WAREHOUSE CODE
 * ==========================================
 *
 * The contract needs a unique code; people
 * only name the warehouse (same as roles and
 * branches). SRS FR-WHS-002 also generates
 * it when it's not given.
 *
 *   "Central Store"      → CENTRAL_STORE
 *   "مستودع عبدون"       → WH_7K2M9Q (random)
 * attempt > 0 (taken) → CENTRAL_STORE_4F7K
 */
const CODE_MAX = 30;

export function suggestWarehouseCode(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, CODE_MAX)
    .replace(/_+$/g, "");
}

export function generateWarehouseCode(name: string, attempt = 0): string {
  const base = suggestWarehouseCode(name);

  if (base.length < 2) {
    return `WH_${randomCode(6)}`;
  }

  return attempt === 0
    ? base
    : `${base.slice(0, CODE_MAX - 5).replace(/_+$/g, "")}_${randomCode(4)}`;
}

/*
 * ==========================================
 * WAREHOUSE FORM
 * ==========================================
 *
 * Messages are keys in restaurant/inventory.
 */
export const warehouseFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "warehouses.form.errors.nameRequired")
      .max(150, "warehouses.form.errors.tooLong"),
    type: z.enum(WAREHOUSE_TYPES),
    branchId: z.string(),
    storageKind: z.enum(STORAGE_KINDS),
  })
  .refine((values) => values.type === "parent" || values.branchId !== "", {
    path: ["branchId"],
    message: "warehouses.form.errors.branchRequired",
  });

export type WarehouseFormValues = z.infer<typeof warehouseFormSchema>;

export const NEW_WAREHOUSE: WarehouseFormValues = {
  name: "",
  type: "child",
  branchId: "",
  storageKind: "general",
};

export function toCreateWarehouseRequest(
  values: WarehouseFormValues,
  code: string,
): CreateWarehouseRequestDto {
  const name = values.name.trim();
  const storage_kind = values.storageKind;

  return values.type === "parent"
    ? { code, name, warehouse_type: "parent", storage_kind }
    : { code, name, warehouse_type: "child", branch_id: values.branchId, storage_kind };
}

/*
 * Only what changed (name, storage kind).
 */
export function buildWarehousePatch(
  warehouse: Pick<Warehouse, "name"> & Partial<Pick<Warehouse, "storageKind">>,
  values: Pick<WarehouseFormValues, "name"> & Partial<Pick<WarehouseFormValues, "storageKind">>,
): UpdateWarehouseRequestDto {
  const patch: UpdateWarehouseRequestDto = {};
  const name = values.name.trim();

  if (name !== warehouse.name) {
    patch.name = name;
  }

  if (
    values.storageKind !== undefined &&
    values.storageKind !== pickableStorageKind(warehouse.storageKind)
  ) {
    patch.storage_kind = values.storageKind;
  }

  return patch;
}

export function isWarehouseNameTaken(
  warehouses: readonly Warehouse[],
  name: string,
  exceptId?: string,
): boolean {
  const wanted = name.trim().toLocaleLowerCase();

  return warehouses.some(
    (warehouse) =>
      warehouse.id !== exceptId && warehouse.name.trim().toLocaleLowerCase() === wanted,
  );
}

/*
 * ==========================================
 * LIST ORDER, FILTER, COUNTS
 * ==========================================
 *
 * Parent (restaurant-wide) warehouses first,
 * then by branch name, then by name; the
 * system ones (in transit, scrap) last.
 */
export function sortWarehouses(
  warehouses: readonly Warehouse[],
  branchName: (id: string | null) => string,
  locale = "en",
): Warehouse[] {
  return [...warehouses].sort(
    (a, b) =>
      Number(Boolean(a.isSystem)) - Number(Boolean(b.isSystem)) ||
      Number(a.type === "child") - Number(b.type === "child") ||
      branchName(a.branchId).localeCompare(branchName(b.branchId), locale) ||
      a.name.localeCompare(b.name, locale),
  );
}

export function filterWarehouses(
  warehouses: readonly Warehouse[],
  { search, status }: { search: string; status?: WarehouseStatus },
  branchName: (id: string | null) => string = () => "",
): Warehouse[] {
  const needle = search.trim().toLocaleLowerCase();

  return warehouses
    .filter((warehouse) => !status || warehouse.status === status)
    .filter(
      (warehouse) =>
        !needle ||
        warehouse.name.toLocaleLowerCase().includes(needle) ||
        branchName(warehouse.branchId).toLocaleLowerCase().includes(needle),
    );
}

/*
 * The tiles count the restaurant's own
 * warehouses: the system ones aren't
 * counted.
 */
export function countWarehouses(all: readonly Warehouse[]) {
  const warehouses = all.filter((warehouse) => !warehouse.isSystem);

  return {
    all: warehouses.length,
    active: warehouses.filter((warehouse) => warehouse.status === "active").length,
    frozen: warehouses.filter((warehouse) => warehouse.status === "frozen").length,
    parent: warehouses.filter((warehouse) => warehouse.type === "parent").length,
    branches: new Set(warehouses.map((warehouse) => warehouse.branchId).filter(Boolean)).size,
  };
}

/*
 * ==========================================
 * FREEZE
 * ==========================================
 */
export const freezeSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "warehouses.freeze.errors.reasonRequired")
    .max(255, "warehouses.form.errors.tooLong"),
});

export type FreezeFormValues = z.infer<typeof freezeSchema>;

/*
 * ==========================================
 * SUPPLY LINKS
 * ==========================================
 *
 * Checked before sending (the server checks
 * again — §9 Business validations):
 * - not the same warehouse
 * - never child → parent
 * - no duplicate source → target
 */
export type SupplyLinkProblem = "self" | "direction" | "duplicate";

export function supplyLinkProblem(
  source: Pick<Warehouse, "id" | "type"> | undefined,
  target: Pick<Warehouse, "id" | "type"> | undefined,
  links: readonly SupplyLink[],
): SupplyLinkProblem | null {
  if (!source || !target) {
    return null;
  }

  if (source.id === target.id) {
    return "self";
  }

  if (source.type === "child" && target.type === "parent") {
    return "direction";
  }

  if (
    links.some(
      (link) => link.sourceWarehouseId === source.id && link.targetWarehouseId === target.id,
    )
  ) {
    return "duplicate";
  }

  return null;
}

/*
 * Links where this warehouse is the source
 * ("supplies") or the target ("supplied by"),
 * highest priority (1) first.
 */
export function linksOf(links: readonly SupplyLink[], warehouseId: string) {
  const byPriority = (a: SupplyLink, b: SupplyLink) => a.priority - b.priority;

  return {
    supplies: links.filter((link) => link.sourceWarehouseId === warehouseId).sort(byPriority),
    suppliedBy: links.filter((link) => link.targetWarehouseId === warehouseId).sort(byPriority),
  };
}

export const supplyLinkSchema = z.object({
  direction: z.enum(["supplies", "suppliedBy"]),
  otherWarehouseId: z.string().min(1, "links.form.errors.warehouseRequired"),
  priority: z
    .number({ message: "links.form.errors.priority" })
    .int("links.form.errors.priority")
    .min(1, "links.form.errors.priority")
    .max(99, "links.form.errors.priority"),
});

export type SupplyLinkFormValues = z.infer<typeof supplyLinkSchema>;
