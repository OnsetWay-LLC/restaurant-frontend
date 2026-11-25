import {
  z,
} from "zod";

import {
  parseQty,
  readQtyInput,
} from "../inventory-format";

import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  fromUnits,
  MONEY_SCALE,
  toUnits,
} from "../../../lib/money";

import {
  BATCH_NO_MAX,
  batchUseOf,
  isFefoOverride,
  REASON_MAX,
  REASON_MIN,
} from "../batches/batch-logic";

import {
  CREATABLE_MOVEMENT_TYPES,
  type CreatableMovementType,
  type BalanceRow,
  type BalanceRowDto,
  type ItemBalance,
  type ItemBalanceDto,
  type KnownItem,
  type Movement,
  type MovementDto,
  type MovementGroup,
  type MovementGroupDto,
  type MovementType,
  type NewMovementRequestDto,
  receiveKindOf,
} from "./stock.types";

export {
  receiveKindOf,
} from "./stock.types";

/*
 * Old supplier returns kept movement type
 * issue with source_type "pur_return"; they
 * show as «returned to supplier» like the new
 * supplier_return ones.
 */
export function movementTypeOf(type: MovementType, sourceType: string | null | undefined): MovementType {
  return type === "issue" && sourceType === "pur_return" ? "supplier_return" : type;
}

export function mapMovement(dto: MovementDto): Movement {
  return {
    id: dto.id,
    branchId: dto.branch_id ?? null,
    warehouseId: dto.warehouse_id,
    itemId: dto.item_id,
    type: movementTypeOf(dto.movement_type, dto.source_type),
    qtyEntered: dto.qty_entered,
    uomEnteredId: dto.uom_entered_id,
    qtySigned: dto.qty_signed,
    reversedMovementId: dto.reversed_movement_id ?? null,
    sourceType: dto.source_type,
    receiveKind: receiveKindOf(dto.receive_kind),
    supplierId: dto.supplier_id ?? null,
    supplierName: dto.supplier_name ?? null,
    receivedAt: dto.server_received_at ?? dto.created_at,
    createdBy: dto.created_by ?? null,
    batchId: dto.batch_id ?? null,
    groupId: dto.movement_group_id ?? null,
    reason: dto.reason ?? null,
    unitCost: dto.unit_cost ?? null,
    totalCost: dto.total_cost ?? null,
    locationId: dto.location_id ?? null,
    journalEntry: dto.journal_entry
      ? { id: dto.journal_entry.id, entryNumber: dto.journal_entry.entry_number }
      : null,
  };
}

/*
 * POST answer (Batches v1.2 §1.2). An old
 * single-movement answer is read as a group
 * of one, so nothing breaks while servers
 * differ.
 */
export function mapMovementGroup(dto: MovementGroupDto | MovementDto): MovementGroup {
  if (!("movement_group_id" in dto) || !("allocations" in dto)) {
    const movement = mapMovement(dto as MovementDto);

    return {
      groupId: movement.groupId ?? movement.id,
      type: movement.type,
      itemId: movement.itemId,
      warehouseId: movement.warehouseId,
      qtySignedTotal: movement.qtySigned,
      allocations: [
        {
          movementId: movement.id,
          batchId: movement.batchId,
          batchNo: null,
          expiryDate: null,
          qtySigned: movement.qtySigned,
          locationId: movement.locationId,
        },
      ],
      movements: [movement],
      journalEntry: movement.journalEntry,
    };
  }

  return {
    groupId: dto.movement_group_id,
    type: dto.movement_type,
    itemId: dto.item_id,
    warehouseId: dto.warehouse_id,
    qtySignedTotal: dto.qty_signed_total,
    allocations: (dto.allocations ?? []).map((row) => ({
      movementId: row.movement_id,
      batchId: row.batch_id ?? null,
      batchNo: row.batch_no ?? null,
      expiryDate: row.expiry_date ?? null,
      qtySigned: row.qty_signed,
      locationId: row.location_id ?? null,
    })),
    movements: (dto.movements ?? []).map(mapMovement),
    journalEntry: dto.journal_entry
      ? { id: dto.journal_entry.id, entryNumber: dto.journal_entry.entry_number }
      : null,
  };
}

/*
 * ==========================================
 * THE VOUCHER A MOVEMENT MADE (2026-11-19)
 * ==========================================
 *
 * An issue / waste / adjustment / opening
 * receipt makes a POSTED voucher by itself;
 * its number starts the movement's note
 * ("OUT-HQ-000045 · …", "KIT-HQ-000001",
 * "IN-000003: …"). Split it off so the number
 * shows as a link and the rest as the note.
 * Anything else is a plain note.
 */
const VOUCHER_NUMBER_AT_START =
  /^\s*\[?([A-Z][A-Z0-9]{1,9}(?:-[A-Z0-9_]{1,20}){0,2}-\d{3,})\]?(?=$|[\s:·|,;()–—-])/;

export function splitMovementReason(
  reason: string | null | undefined,
): { voucherNumber: string | null; note: string | null } {
  const text = (reason ?? "").trim();

  if (!text) {
    return { voucherNumber: null, note: null };
  }

  const match = VOUCHER_NUMBER_AT_START.exec(text);

  if (!match) {
    return { voucherNumber: null, note: text };
  }

  const rest = text
    .slice(match[0].length)
    .replace(/^[\s:·|,;–—-]+/, "")
    .trim();

  return { voucherNumber: match[1], note: rest || null };
}

/*
 * The vouchers list opened on that number
 * (the list searches by number); the
 * direction follows the stock change.
 */
export function voucherSearchPath(
  voucherNumber: string,
  direction: "in" | "out" | "neutral",
): string {
  const params = new URLSearchParams({
    search: voucherNumber,
    direction: direction === "in" ? "in" : "out",
  });

  return `/inventory/vouchers?${params.toString()}`;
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

  return type === "receive" ? "in" : type === "issue" || type === "waste" || type === "supplier_return" ? "out" : "neutral";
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
    movement.type !== "count" &&
    // Undone by reversing the purchase return.
    movement.type !== "supplier_return"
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
 *
 * Batches (v1.2 §2) and cost (v1.3 §1):
 *
 *   receive        new batch: number + expiry
 *                  (+ supplier's number), and
 *                  the price per typed unit
 *   adjustment +   an existing batch, or a new
 *                  one; price optional
 *   issue          automatic (FEFO) or a
 *                  picked batch (+ reason when
 *                  it isn't FEFO's)
 *   waste / adj −  automatic or picked (even
 *                  expired / blocked)
 */
export const BATCH_MODES = ["auto", "pick", "new"] as const;

/*
 * Where a receipt here comes from: opening
 * stock only (stock that was already there →
 * Inventory / Opening balances). From a
 * supplier it is a goods receipt in
 * Purchasing: the server answers 422
 * USE_GOODS_RECEIPT to a receive with a
 * supplier, so the form never offers it.
 */
export const RECEIPT_SOURCES = ["opening"] as const;

export type ReceiptSource = (typeof RECEIPT_SOURCES)[number];

export type BatchMode = (typeof BATCH_MODES)[number];

/*
 * Which batch choices a movement offers; the
 * first one is the default.
 */
export function batchModesFor(
  type: CreatableMovementType,
  adjustment: "increase" | "decrease",
): readonly BatchMode[] {
  if (type === "receive") return ["new"];
  if (type === "adjustment" && adjustment === "increase") return ["new", "pick"];

  return ["auto", "pick"];
}

/*
 * Stock comes in: a price can (receive:
 * must) be given. Going out: never (400).
 */
export function addsStock(
  values: Pick<MovementFormValues, "type" | "adjustment">,
): boolean {
  return values.type === "receive" || (values.type === "adjustment" && values.adjustment === "increase");
}

export const movementFormSchema = z
  .object({
    type: z.enum(CREATABLE_MOVEMENT_TYPES),
    itemId: z.string().min(1, "movements.form.errors.itemRequired"),
    warehouseId: z.string().min(1, "movements.form.errors.warehouseRequired"),
    qty: z.string().trim().min(1, "movements.form.errors.qtyRequired"),
    uomId: z.string().min(1, "movements.form.errors.unitRequired"),
    adjustment: z.enum(["increase", "decrease"]),
    batchMode: z.enum(BATCH_MODES),
    batchId: z.string(),
    batchNo: z.string().trim().max(BATCH_NO_MAX, "movements.form.errors.tooLong"),
    expiryDate: z.string(),
    supplierRef: z.string().trim().max(BATCH_NO_MAX, "movements.form.errors.tooLong"),
    unitCost: z.string().trim(),
    reason: z.string().trim().max(REASON_MAX, "movements.form.errors.tooLong"),
    /*
     * v1.5 §1.5 — "" = the item's default
     * shelf (stock in) or every shelf (stock
     * out). Whether it's required needs the
     * default shelf: see locationProblem.
     */
    locationId: z.string(),
  })
  .superRefine((values, context) => {
    const issue = (path: keyof MovementFormValues, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });

    const qty = readQtyInput(values.qty);

    if (qty === null) {
      issue("qty", "movements.form.errors.qtyInvalid");
    } else if (qty === 0) {
      issue("qty", "movements.form.errors.qtyZero");
    }

    const mode = batchModesFor(values.type, values.adjustment).includes(values.batchMode)
      ? values.batchMode
      : batchModesFor(values.type, values.adjustment)[0];

    if (mode === "new") {
      if (!values.batchNo) {
        issue("batchNo", "movements.form.errors.batchNoRequired");
      }

      if (!values.expiryDate) {
        issue("expiryDate", "movements.form.errors.expiryRequired");
      } else if (!isCalendarDay(values.expiryDate)) {
        issue("expiryDate", "movements.form.errors.expiryInvalid");
      }
    }

    if (mode === "pick" && !values.batchId) {
      issue("batchId", "movements.form.errors.batchRequired");
    }

    if (addsStock(values)) {
      const cost = readQtyInput(values.unitCost);

      if (!values.unitCost) {
        if (values.type === "receive") {
          issue("unitCost", "movements.form.errors.costRequired");
        }
      } else if (cost === null) {
        issue("unitCost", "movements.form.errors.costInvalid");
      } else if (cost <= 0) {
        issue("unitCost", "movements.form.errors.costPositive");
      }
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
  batchMode: "new",
  batchId: "",
  batchNo: "",
  expiryDate: "",
  supplierRef: "",
  unitCost: "",
  reason: "",
  locationId: "",
};

/*
 * The batch choice in effect (a stale one
 * from another type falls back to the
 * default).
 */
export function effectiveBatchMode(
  values: Pick<MovementFormValues, "type" | "adjustment" | "batchMode">,
): BatchMode {
  const modes = batchModesFor(values.type, values.adjustment);

  return modes.includes(values.batchMode) ? values.batchMode : modes[0];
}

/*
 * Rules that need what the screen knows
 * (today, FEFO's batch, the override
 * permission). Same message keys.
 */
export function checkBatchRules(
  values: MovementFormValues,
  context: {
    today: string;
    fefoBatchId: string | null;
    canOverrideFefo: boolean;
  },
): { field: keyof MovementFormValues; message: string }[] {
  const problems: { field: keyof MovementFormValues; message: string }[] = [];
  const mode = effectiveBatchMode(values);

  if (mode === "new" && isCalendarDay(values.expiryDate) && values.expiryDate < context.today) {
    problems.push({ field: "expiryDate", message: "movements.form.errors.expiryPast" });
  }

  const use = batchUseOf(values.type, values.adjustment);

  if (mode === "pick" && isFefoOverride(use, values.batchId, context.fefoBatchId)) {
    if (!context.canOverrideFefo) {
      problems.push({ field: "batchId", message: "movements.form.errors.overrideNotAllowed" });
    } else if (values.reason.trim().length < REASON_MIN) {
      problems.push({ field: "reason", message: "movements.form.errors.reasonRequired" });
    }
  }

  return problems;
}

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
 * Price per typed unit × typed quantity, in
 * whole ten-thousandths (no float drift).
 */
export function movementTotalCost(
  values: Pick<MovementFormValues, "qty" | "unitCost">,
): string | null {
  const qty = toUnits(values.qty);
  const cost = toUnits(values.unitCost);

  if (qty === null || cost === null) {
    return null;
  }

  return fromUnits((qty * cost) / MONEY_SCALE);
}

/*
 * uom_id = the unit people typed the
 * quantity in; the server converts it to the
 * base unit (§4.2). Only the batch / cost
 * fields this type takes are sent — an extra
 * one is a 400.
 */
export function toCreateMovementRequest(values: MovementFormValues): NewMovementRequestDto {
  const qty = readQtyInput(values.qty) ?? 0;
  const mode = effectiveBatchMode(values);
  const reason = values.reason.trim();

  const body: NewMovementRequestDto = {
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

  if (mode === "new") {
    body.batch_no = values.batchNo.trim();
    body.expiry_date = values.expiryDate;

    if (values.supplierRef.trim()) {
      body.supplier_batch_ref = values.supplierRef.trim();
    }
  } else if (mode === "pick" && values.batchId) {
    body.batch_id = values.batchId;
  }

  if (addsStock(values) && values.unitCost.trim()) {
    body.unit_cost = readQtyInput(values.unitCost) ?? undefined;
  }

  if (reason) {
    body.reason = reason;
  }

  if (values.locationId) {
    body.location_id = values.locationId;
  }

  return body;
}