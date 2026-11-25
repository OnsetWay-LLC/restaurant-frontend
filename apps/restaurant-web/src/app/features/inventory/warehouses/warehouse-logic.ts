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
    isStore: dto.is_store === true || dto.warehouse_type === "store",
    archivedAt: dto.archived_at ?? null,
    relocationWarehouseId: dto.relocation_warehouse_id ?? null,
  };
}

/*
 * ==========================================
 * RELOCATION WAREHOUSE (weekly edits v2 §1)
 * ==========================================
 *
 * Where the stock may go when a warehouse is
 * archived: an open (not archived) warehouse
 * other than itself. System warehouses (in
 * transit, scrap) aren't offered — stock
 * isn't moved into them by hand.
 */
export function relocationCandidates(
  warehouses: readonly Warehouse[],
  selfId: string | null,
): Warehouse[] {
  return warehouses.filter((warehouse) => warehouse.id !== selfId && !warehouse.archivedAt && !warehouse.isSystem);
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
 * The branch name inside a store's automatic
 * name ("ستور <branch>", or the old "ستور
 * الفرع"); null when the owner renamed it.
 */
export function autoStoreBranch(warehouse: Pick<Warehouse, "isStore" | "name">, branchName: string | null): string | null {
  if (!warehouse.isStore || !branchName) return null;

  const name = warehouse.name.trim();

  return name === `ستور ${branchName.trim()}` || name === "ستور الفرع" ? branchName : null;
}

/*
 * Branch store (2026-11-15): when the chosen
 * branch's only place is its store, stock goes
 * there without asking for a warehouse (only
 * the shelf). Otherwise null → pick one.
 */
export function onlyStoreOf<T extends Pick<Warehouse, "id" | "branchId" | "isStore" | "isSystem">>(
  warehouses: readonly T[],
  branchId: string | null | undefined,
): T | null {
  if (!branchId) return null;

  const places = warehouses.filter((warehouse) => !warehouse.isSystem && warehouse.branchId === branchId);

  return places.length === 1 && places[0].isStore ? places[0] : null;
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
    relocationWarehouseId: z.string(),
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
  relocationWarehouseId: "",
};

export function toCreateWarehouseRequest(
  values: WarehouseFormValues,
  code: string,
): CreateWarehouseRequestDto {
  const name = values.name.trim();
  const storage_kind = values.storageKind;
  const relocation = values.relocationWarehouseId ? { relocation_warehouse_id: values.relocationWarehouseId } : {};

  return values.type === "parent"
    ? { code, name, warehouse_type: "parent", storage_kind, ...relocation }
    : { code, name, warehouse_type: "child", branch_id: values.branchId, storage_kind, ...relocation };
}

/*
 * Only what changed (name, storage kind,
 * relocation warehouse).
 */
export function buildWarehousePatch(
  warehouse: Pick<Warehouse, "name"> & Partial<Pick<Warehouse, "storageKind" | "relocationWarehouseId">>,
  values: Pick<WarehouseFormValues, "name"> & Partial<Pick<WarehouseFormValues, "storageKind" | "relocationWarehouseId">>,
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

  if (
    values.relocationWarehouseId !== undefined &&
    (values.relocationWarehouseId || null) !== (warehouse.relocationWarehouseId ?? null)
  ) {
    patch.relocation_warehouse_id = values.relocationWarehouseId || null;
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
