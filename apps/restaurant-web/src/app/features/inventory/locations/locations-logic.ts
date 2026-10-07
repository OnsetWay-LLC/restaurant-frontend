import {
  z,
} from "zod";

import {
  REASON_MAX,
} from "../batches/batch-logic";

import {
  parseQty,
  readQtyInput,
} from "../inventory-format";

import type {
  DefaultLocation,
  DefaultLocationDto,
  Location,
  LocationBalance,
  LocationBalanceDto,
  LocationDto,
  RelocationRequestDto,
  UpdateLocationRequestDto,
} from "./locations.types";

export function mapLocation(dto: LocationDto): Location {
  return {
    id: dto.id,
    warehouseId: dto.warehouse_id,
    code: dto.code,
    name: dto.name,
    isActive: dto.is_active,
    qtyOnHand: dto.qty_on_hand ?? null,
    createdAt: dto.created_at,
    updatedAt: dto.updated_at ?? null,
  };
}

export function mapLocationBalance(dto: LocationBalanceDto): LocationBalance {
  return {
    warehouseId: dto.warehouse_id,
    locationId: dto.location_id ?? null,
    locationCode: dto.location_code ?? null,
    locationName: dto.location_name ?? null,
    itemId: dto.item_id,
    itemSku: dto.item_sku ?? null,
    itemName: dto.item_name,
    batchId: dto.batch_id ?? null,
    batchNo: dto.batch_no ?? null,
    expiryDate: dto.expiry_date ?? null,
    qtyOnHand: dto.qty_on_hand,
  };
}

export function mapDefaultLocation(dto: DefaultLocationDto): DefaultLocation {
  return {
    itemId: dto.item_id,
    warehouseId: dto.warehouse_id,
    warehouseName: dto.warehouse_name,
    branchId: dto.branch_id ?? null,
    locationId: dto.location_id,
    locationCode: dto.location_code,
    locationName: dto.location_name,
  };
}

/*
 * ==========================================
 * SHELF CODE (§1.2)
 * ==========================================
 *
 * Letters, digits, ".", "_", "-", up to 30;
 * the server saves it upper-case ("t1" →
 * "T1"). We do the same while typing so
 * people see what will be saved:
 *   "a 01"  → "A-01"
 *   "رف 1"  → "-1" → people fix it
 */
export const LOCATION_CODE_MAX = 30;

export const LOCATION_NAME_MAX = 100;

export function normalizeLocationCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/[^A-Z0-9._-]/g, "")
    .slice(0, LOCATION_CODE_MAX);
}

/*
 * A first free label to start from: A-01,
 * A-02… (people can change it).
 */
export function suggestLocationCode(taken: readonly string[]): string {
  const used = new Set(taken.map((code) => code.toUpperCase()));

  for (let number = 1; ; number += 1) {
    const code = `A-${String(number).padStart(2, "0")}`;

    if (!used.has(code)) {
      return code;
    }
  }
}

export function isLocationCodeTaken(
  locations: readonly Pick<Location, "id" | "code">[],
  code: string,
  exceptId?: string,
): boolean {
  const wanted = normalizeLocationCode(code.trim());

  return locations.some((location) => location.id !== exceptId && location.code === wanted);
}

/*
 * A-2 before A-10 (numbers compared as
 * numbers).
 */
export function sortLocations<T extends Pick<Location, "code">>(
  locations: readonly T[],
  locale = "en",
): T[] {
  return [...locations].sort((a, b) =>
    a.code.localeCompare(b.code, locale, { numeric: true }),
  );
}

/*
 * Messages are keys in restaurant/inventory.
 */
export const locationFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "locations.form.errors.codeRequired")
    .max(LOCATION_CODE_MAX, "locations.form.errors.tooLong")
    .regex(/^[A-Za-z0-9._-]+$/, "locations.form.errors.codeInvalid"),
  name: z
    .string()
    .trim()
    .min(1, "locations.form.errors.nameRequired")
    .max(LOCATION_NAME_MAX, "locations.form.errors.tooLong"),
});

export type LocationFormValues = z.infer<typeof locationFormSchema>;

/*
 * Only what changed (an empty PATCH is
 * NOTHING_TO_UPDATE).
 */
export function buildLocationPatch(
  location: Pick<Location, "code" | "name">,
  values: LocationFormValues,
): UpdateLocationRequestDto {
  const patch: UpdateLocationRequestDto = {};
  const code = normalizeLocationCode(values.code.trim());
  const name = values.name.trim();

  if (code && code !== location.code) {
    patch.code = code;
  }

  if (name && name !== location.name) {
    patch.name = name;
  }

  return patch;
}

/*
 * ==========================================
 * STOCK BY SHELF (§1.4)
 * ==========================================
 *
 * One group per shelf (A→Z), then "not on a
 * shelf" last. Inside: item A→Z, nearest
 * expiry first.
 */
export interface LocationGroup {
  key: string;
  locationId: string | null;
  code: string | null;
  name: string | null;
  total: number;
  rows: LocationBalance[];
}

export const UNASSIGNED = "unassigned";

export function groupBalancesByLocation(
  rows: readonly LocationBalance[],
  locale = "en",
): LocationGroup[] {
  const groups = new Map<string, LocationGroup>();

  for (const row of rows) {
    const key = row.locationId ?? UNASSIGNED;
    const group = groups.get(key) ?? {
      key,
      locationId: row.locationId,
      code: row.locationCode,
      name: row.locationName,
      total: 0,
      rows: [],
    };

    group.total += parseQty(row.qtyOnHand);
    group.rows.push(row);
    groups.set(key, group);
  }

  for (const group of groups.values()) {
    group.rows.sort(
      (a, b) =>
        a.itemName.localeCompare(b.itemName, locale) ||
        (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
    );
  }

  return [...groups.values()].sort((a, b) => {
    if (a.locationId === null) return 1;
    if (b.locationId === null) return -1;

    return (a.code ?? "").localeCompare(b.code ?? "", locale, { numeric: true });
  });
}

/*
 * ==========================================
 * SHELF ON A MOVEMENT (§1.5)
 * ==========================================
 *
 *   receive / adjustment +   required, unless
 *                            the item has a
 *                            default shelf in
 *                            that warehouse
 *   issue / waste / adj −    optional (empty =
 *                            FEFO over every
 *                            shelf)
 *
 * Returns the message key, or null.
 */
export function locationProblem({
  locationId,
  stockIn,
  hasDefault,
  warehouseHasShelves,
}: {
  locationId: string;
  stockIn: boolean;
  hasDefault: boolean;
  warehouseHasShelves: boolean;
}): string | null {
  if (!stockIn || locationId || hasDefault) {
    return null;
  }

  return warehouseHasShelves
    ? "movements.form.errors.locationRequired"
    : "movements.form.errors.noShelves";
}

/*
 * ==========================================
 * MOVE BETWEEN SHELVES (§1.6)
 * ==========================================
 */
export const relocationFormSchema = z
  .object({
    itemId: z.string().min(1, "relocation.errors.itemRequired"),

    /*
     * UNASSIGNED = from the stock that isn't
     * on a shelf.
     */
    fromLocationId: z.string().min(1, "relocation.errors.fromRequired"),
    toLocationId: z.string().min(1, "relocation.errors.toRequired"),
    batchId: z.string(),
    qty: z.string().trim().min(1, "movements.form.errors.qtyRequired"),
    uomId: z.string().min(1, "movements.form.errors.unitRequired"),
    reason: z.string().trim().max(REASON_MAX, "movements.form.errors.tooLong"),
  })
  .superRefine((values, context) => {
    const qty = readQtyInput(values.qty);

    if (qty === null) {
      context.addIssue({ code: "custom", path: ["qty"], message: "movements.form.errors.qtyInvalid" });
    } else if (qty <= 0) {
      context.addIssue({ code: "custom", path: ["qty"], message: "movements.form.errors.qtyZero" });
    }

    if (values.toLocationId && values.toLocationId === values.fromLocationId) {
      context.addIssue({
        code: "custom",
        path: ["toLocationId"],
        message: "relocation.errors.sameLocation",
      });
    }
  });

export type RelocationFormValues = z.infer<typeof relocationFormSchema>;

export function toRelocationRequest(
  values: RelocationFormValues,
  warehouseId: string,
): RelocationRequestDto {
  const body: RelocationRequestDto = {
    item_id: values.itemId,
    warehouse_id: warehouseId,
    from_location_id: values.fromLocationId === UNASSIGNED ? null : values.fromLocationId,
    to_location_id: values.toLocationId,
    qty: readQtyInput(values.qty) ?? 0,
    uom_id: values.uomId,
  };

  if (values.batchId) {
    body.batch_id = values.batchId;
  }

  if (values.reason.trim()) {
    body.reason = values.reason.trim();
  }

  return body;
}
