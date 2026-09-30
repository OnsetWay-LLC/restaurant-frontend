import {
  z,
} from "zod";

import {
  parseQty,
  readQtyInput,
} from "../inventory-format";

import {
  CREATABLE_MOVEMENT_TYPES,
  type BalanceRow,
  type BalanceRowDto,
  type CreateMovementRequestDto,
  type ItemBalance,
  type ItemBalanceDto,
  type KnownItem,
  type Movement,
  type MovementDto,
  type MovementType,
} from "./stock.types";

export function mapMovement(dto: MovementDto): Movement {
  return {
    id: dto.id,
    branchId: dto.branch_id ?? null,
    warehouseId: dto.warehouse_id,
    itemId: dto.item_id,
    type: dto.movement_type,
    qtyEntered: dto.qty_entered,
    uomEnteredId: dto.uom_entered_id,
    qtySigned: dto.qty_signed,
    reversedMovementId: dto.reversed_movement_id ?? null,
    sourceType: dto.source_type,
    receivedAt: dto.server_received_at ?? dto.created_at,
    createdBy: dto.created_by ?? null,
  };
}

export function mapBalanceRow(dto: BalanceRowDto): BalanceRow {
  return {
    itemId: dto.item_id,
    sku: dto.sku ?? null,
    itemName: dto.item_name,
    baseUomId: dto.base_uom_id,
    warehouseId: dto.warehouse_id,
    branchId: dto.branch_id ?? null,
    qtyOnHand: dto.qty_on_hand,
  };
}

export function mapItemBalance(dto: ItemBalanceDto): ItemBalance {
  return {
    itemId: dto.item_id,
    baseUomId: dto.base_uom_id,
    qtyOnHand: dto.qty_on_hand,
    warehouses: dto.warehouses.map((row) => ({
      warehouseId: row.warehouse_id,
      branchId: row.branch_id ?? null,
      qtyOnHand: row.qty_on_hand,
    })),
  };
}

/*
 * ==========================================
 * KNOWN ITEMS
 * ==========================================
 *
 * The items API has no contract yet, but
 * every item that ever moved appears in the
 * balances list with its name, SKU and base
 * unit. One entry per item, A→Z.
 */
export function knownItemsFromBalances(rows: readonly BalanceRow[], locale = "en"): KnownItem[] {
  const byId = new Map<string, KnownItem>();

  for (const row of rows) {
    if (!byId.has(row.itemId)) {
      byId.set(row.itemId, {
        id: row.itemId,
        name: row.itemName,
        sku: row.sku,
        baseUomId: row.baseUomId,
      });
    }
  }

  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, locale));
}

/*
 * Stock of one item in one warehouse, from
 * the rows we have (0 when none).
 */
export function onHand(
  rows: readonly BalanceRow[],
  itemId: string,
  warehouseId: string,
): number {
  return parseQty(
    rows.find((row) => row.itemId === itemId && row.warehouseId === warehouseId)?.qtyOnHand,
  );
}

/*
 * ==========================================
 * MOVEMENT TYPES
 * ==========================================
 */
export function directionOf(type: MovementType, qtySigned?: string): "in" | "out" | "neutral" {
  if (qtySigned !== undefined) {
    const qty = parseQty(qtySigned);

    return qty > 0 ? "in" : qty < 0 ? "out" : "neutral";
  }

  return type === "receive" ? "in" : type === "issue" || type === "waste" ? "out" : "neutral";
}

/*
 * The reverse action (§5 notes):
 * - needs inv.movement.create (caller checks)
 * - not on a correction itself
 * - not on one already reversed
 */
export function canReverse(
  movement: Pick<Movement, "id" | "reversedMovementId" | "type">,
  reversedIds: ReadonlySet<string>,
): boolean {
  return (
    movement.reversedMovementId === null &&
    !reversedIds.has(movement.id) &&
    movement.type !== "transfer" &&
    movement.type !== "count"
  );
}

/*
 * Ids of movements that were reversed by a
 * correction we can see.
 */
export function reversedIdsOf(movements: readonly Movement[]): Set<string> {
  return new Set(
    movements
      .map((movement) => movement.reversedMovementId)
      .filter((id): id is string => Boolean(id)),
  );
}

/*
 * ==========================================
 * NEW MOVEMENT FORM
 * ==========================================
 *
 * Messages are keys in restaurant/inventory.
 */
export const movementFormSchema = z
  .object({
    type: z.enum(CREATABLE_MOVEMENT_TYPES),
    itemId: z.string().min(1, "movements.form.errors.itemRequired"),
    warehouseId: z.string().min(1, "movements.form.errors.warehouseRequired"),
    qty: z.string().trim().min(1, "movements.form.errors.qtyRequired"),
    uomId: z.string().min(1, "movements.form.errors.unitRequired"),
    adjustment: z.enum(["increase", "decrease"]),
  })
  .superRefine((values, context) => {
    const qty = readQtyInput(values.qty);

    if (qty === null) {
      context.addIssue({
        code: "custom",
        path: ["qty"],
        message: "movements.form.errors.qtyInvalid",
      });
    } else if (qty === 0) {
      context.addIssue({
        code: "custom",
        path: ["qty"],
        message: "movements.form.errors.qtyZero",
      });
    }
  });

export type MovementFormValues = z.infer<typeof movementFormSchema>;

export const NEW_MOVEMENT: MovementFormValues = {
  type: "receive",
  itemId: "",
  warehouseId: "",
  qty: "",
  uomId: "",
  adjustment: "increase",
};

/*
 * The signed change the movement will make
 * (in the base unit): + for receive and an
 * increase, − for issue / waste / decrease.
 *
 * `baseQty`: the typed quantity already
 * converted to the base unit by the server
 * (POST /units-of-measure/convert) when it
 * was typed in another unit.
 */
export function signedChange(
  values: Pick<MovementFormValues, "type" | "qty" | "adjustment">,
  baseQty?: number,
): number {
  const qty = baseQty ?? readQtyInput(values.qty) ?? 0;

  if (values.type === "receive") return qty;
  if (values.type === "adjustment") return values.adjustment === "increase" ? qty : -qty;

  return -qty;
}

/*
 * uom_id = the unit people typed the
 * quantity in; the server converts it to the
 * base unit (§4.2).
 */
export function toCreateMovementRequest(values: MovementFormValues): CreateMovementRequestDto {
  const qty = readQtyInput(values.qty) ?? 0;

  return {
    item_id: values.itemId,
    warehouse_id: values.warehouseId,
    movement_type: values.type,
    /*
     * Positive for receive / issue / waste;
     * the sign carries the direction only for
     * adjustments (§4.2).
     */
    qty: values.type === "adjustment" && values.adjustment === "decrease" ? -qty : qty,
    uom_id: values.uomId,
  };
}
