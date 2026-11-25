import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  BATCH_NO_MAX,
} from "../batches/batch-logic";

import {
  readQtyInput,
} from "../inventory-format";

import {
  BASE_EFFECTS_BY_DIRECTION,
  VOUCHER_DIRECTIONS,
  type BaseEffect,
  type CreateVoucherRequestDto,
  type UpdateVoucherRequestDto,
  type Voucher,
  type VoucherDirection,
  type VoucherDto,
  type VoucherLineRequestDto,
  type VoucherStatus,
  type VoucherType,
  type VoucherTypeDto,
} from "./vouchers.types";

import {
  mapApproval,
} from "../../approvals/approvals-logic";

import type {
  ApprovalMode,
} from "../../approvals/approvals.types";

export function mapVoucherType(dto: VoucherTypeDto): VoucherType {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    direction: dto.direction,
    baseEffect: dto.base_effect,
    isSystem: Boolean(dto.is_system),
    isActive: Boolean(dto.is_active),
    sortOrder: dto.sort_order ?? 0,
    numberPrefix: dto.number_prefix ?? null,
  };
}

/*
 * ==========================================
 * NUMBER PREFIX (weekly edits v2 §2)
 * ==========================================
 *
 * 2–10 letters and digits, upper-cased (the
 * server does too). Empty = numbered IN- /
 * OUT- by direction as before; old vouchers
 * keep their numbers.
 */
export const PREFIX_PATTERN = /^[A-Z0-9]{2,10}$/;

export function cleanPrefix(text: string): string {
  return text.trim().toUpperCase();
}

/*
 * How the first voucher number will look;
 * `branch` is the branch part as people
 * should read it.
 */
export function voucherNumberExample(prefix: string, direction: VoucherDirection, branch: string): string {
  const clean = cleanPrefix(prefix);

  return PREFIX_PATTERN.test(clean) ? `${clean}-${branch}-000001` : `${direction === "in" ? "IN" : "OUT"}-000001`;
}

export function mapVoucher(dto: VoucherDto): Voucher {
  return {
    id: dto.id,
    number: dto.voucher_number,
    direction: dto.direction,
    typeId: dto.voucher_type_id,
    typeCode: dto.voucher_type_code,
    typeName: dto.voucher_type_name,
    baseEffect: dto.base_effect,
    warehouseId: dto.warehouse_id,
    warehouseName: dto.warehouse_name,
    branchId: dto.branch_id ?? null,
    supplierId: dto.supplier_id ?? null,
    supplierName: dto.supplier_name ?? null,
    referenceNo: dto.reference_no ?? null,
    notes: dto.notes ?? null,
    status: dto.status,
    linesCount: dto.lines_count ?? dto.lines?.length ?? 0,
    totalCost: dto.total_cost ?? null,
    createdAt: dto.created_at,
    postedAt: dto.posted_at ?? null,
    cancelledAt: dto.cancelled_at ?? null,
    cancelReason: dto.cancel_reason ?? null,
    reversedAt: dto.reversed_at ?? null,
    reverseReason: dto.reverse_reason ?? null,
    submittedAt: dto.submitted_at ?? null,
    rejectedAt: dto.rejected_at ?? null,
    rejectionReason: dto.rejection_reason ?? null,
    approval: mapApproval(dto.approval),
    isAutomatic: dto.is_automatic === true,
    lines: (dto.lines ?? []).map((line) => ({
      id: line.id,
      lineNo: line.line_no,
      itemId: line.item_id,
      itemSku: line.item_sku ?? null,
      itemName: line.item_name,
      qty: line.qty,
      uomId: line.uom_id,
      locationId: line.location_id ?? null,
      locationCode: line.location_code ?? null,
      batchId: line.batch_id ?? null,
      existingBatchNo: line.existing_batch_no ?? null,
      batchNo: line.batch_no ?? null,
      expiryDate: line.expiry_date ?? null,
      unitCost: line.unit_cost ?? null,
      notes: line.notes ?? null,
      movementGroupId: line.movement_group_id ?? null,
      totalCost: line.total_cost ?? null,
      journalEntry: line.journal_entry
        ? { id: line.journal_entry.id, entryNumber: line.journal_entry.entry_number }
        : null,
    })),
  };
}

/*
 * ==========================================
 * TYPE NAMES
 * ==========================================
 *
 * The 11 ready-made types (§5.3) arrive with
 * their Arabic name. While nobody renamed one,
 * people see it in their own language; a
 * renamed one shows what the owner typed.
 */
export const SYSTEM_TYPE_NAMES: Record<string, string> = {
  KITCHEN_ISSUE: "صرف للمطبخ",
  HOSPITALITY: "ضيافة",
  SAMPLES: "عينات",
  WASTE: "هدر",
  DAMAGED: "تالف",
  EXPIRED: "منتهي الصلاحية",
  SHORTAGE: "تسوية بالنقص",
  PURCHASE: "شراء من مورد",
  OPENING: "رصيد افتتاحي",
  KITCHEN_RETURN: "مرتجع من المطبخ",
  SURPLUS: "تسوية بالزيادة",
};

/*
 * The key under vouchers.systemTypes, or null
 * when the name is the owner's own.
 */
export function systemTypeKey(
  type: { code: string; name: string; isSystem?: boolean },
): string | null {
  const known = SYSTEM_TYPE_NAMES[type.code];

  return type.isSystem !== false && known !== undefined && known === type.name.trim()
    ? type.code
    : null;
}

/*
 * ==========================================
 * NO "PURCHASE FROM A SUPPLIER" (2026-11-19)
 * ==========================================
 *
 * Stock bought from a supplier comes in by a
 * goods receipt (Purchasing), not a voucher.
 * The voucher form no longer offers types with
 * the purchase effect, and a new type can't
 * take it. A draft that already has one (or a
 * type already set to it) keeps it, so editing
 * never loses the saved choice.
 */
export const HIDDEN_BASE_EFFECTS: readonly BaseEffect[] = ["purchase"];

export function offeredVoucherTypes<T extends Pick<VoucherType, "id" | "baseEffect">>(
  types: readonly T[],
  currentTypeId = "",
): T[] {
  return types.filter((type) => type.id === currentTypeId || !HIDDEN_BASE_EFFECTS.includes(type.baseEffect));
}

export function offeredBaseEffects(
  direction: VoucherDirection,
  currentEffect?: BaseEffect | null,
): readonly BaseEffect[] {
  return (BASE_EFFECTS_BY_DIRECTION[direction] as readonly BaseEffect[]).filter(
    (effect) => effect === currentEffect || !HIDDEN_BASE_EFFECTS.includes(effect),
  );
}

export function sortVoucherTypes<T extends Pick<VoucherType, "sortOrder" | "name">>(
  types: readonly T[],
  locale = "en",
): T[] {
  return [...types].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, locale),
  );
}

/*
 * ==========================================
 * TYPE FORM (§5.3) — messages are keys in
 * restaurant/inventory
 * ==========================================
 *
 * The code isn't sent: the server makes one
 * (CUSTOM_1…) and nobody sees it.
 */
export const voucherTypeFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "voucherTypes.form.errors.nameRequired")
      .max(100, "voucherTypes.form.errors.tooLong"),
    direction: z.enum(VOUCHER_DIRECTIONS),
    baseEffect: z.string().min(1, "voucherTypes.form.errors.effectRequired"),
    sortOrder: z
      .string()
      .trim()
      .refine((value) => value === "" || /^\d+$/.test(value), "voucherTypes.form.errors.sortInvalid"),
    numberPrefix: z
      .string()
      .refine((value) => value.trim() === "" || PREFIX_PATTERN.test(cleanPrefix(value)), "voucherTypes.form.errors.prefixInvalid"),
  })
  .superRefine((values, context) => {
    if (
      values.baseEffect &&
      !(BASE_EFFECTS_BY_DIRECTION[values.direction] as readonly string[]).includes(values.baseEffect)
    ) {
      context.addIssue({
        code: "custom",
        path: ["baseEffect"],
        message: "voucherTypes.form.errors.effectRequired",
      });
    }
  });

export type VoucherTypeFormValues = z.infer<typeof voucherTypeFormSchema>;

/*
 * The effect can change only on a type that
 * is not ready-made AND never used
 * (SYSTEM_VOUCHER_TYPE_LOCKED /
 * VOUCHER_TYPE_IN_USE). The server knows
 * "used"; the form learns it from the 409.
 */
export function canEditBaseEffect(
  type: Pick<VoucherType, "isSystem"> | null,
  knownInUse = false,
): boolean {
  return type === null || (!type.isSystem && !knownInUse);
}

/*
 * ==========================================
 * LINE RULES PER EFFECT (§5.4)
 * ==========================================
 *
 *                 out (issue / waste /   in purchase /   in adjustment
 *                 adjustment)            opening
 *   batch         optional, existing     new batch       existing OR new
 *                 (none = FEFO)          (number +       (one of them)
 *                                        expiry)
 *   unit cost     never                  required > 0    optional
 *   shelf         optional               required unless the item has a
 *                                        default shelf there
 */
export type BatchRule = "existingOptional" | "newRequired" | "existingOrNew";

export type CostRule = "forbidden" | "required" | "optional";

export interface VoucherLineRules {
  batch: BatchRule;
  cost: CostRule;
  shelfRequired: boolean;
  supplierRequired: boolean;
}

export function voucherLineRules(
  direction: VoucherDirection,
  effect: BaseEffect | "",
): VoucherLineRules {
  if (direction === "out") {
    return { batch: "existingOptional", cost: "forbidden", shelfRequired: false, supplierRequired: false };
  }

  if (effect === "adjustment") {
    return { batch: "existingOrNew", cost: "optional", shelfRequired: true, supplierRequired: false };
  }

  return {
    batch: "newRequired",
    cost: "required",
    shelfRequired: true,
    supplierRequired: effect === "purchase",
  };
}

/*
 * ==========================================
 * VOUCHER FORM
 * ==========================================
 */
export const LINE_BATCH_MODES = ["auto", "existing", "new"] as const;

export type LineBatchMode = (typeof LINE_BATCH_MODES)[number];

export const VOUCHER_LINES_MAX = 200;

const lineSchema = z.object({
  /*
   * Keeps a line's server errors on the right
   * card while lines are added / removed.
   */
  key: z.string(),
  itemId: z.string(),
  qty: z.string().trim(),
  uomId: z.string(),
  locationId: z.string(),
  batchMode: z.enum(LINE_BATCH_MODES),
  batchId: z.string(),
  batchNo: z.string().trim().max(BATCH_NO_MAX, "vouchers.form.errors.tooLong"),
  expiryDate: z.string(),
  unitCost: z.string().trim(),
  notes: z.string().trim().max(500, "vouchers.form.errors.tooLong"),
});

export type VoucherLineValues = z.infer<typeof lineSchema>;

export const voucherFormSchema = z
  .object({
    voucherTypeId: z.string().min(1, "vouchers.form.errors.typeRequired"),
    direction: z.enum(VOUCHER_DIRECTIONS),
    baseEffect: z.string(),
    warehouseId: z.string().min(1, "vouchers.form.errors.warehouseRequired"),
    supplierId: z.string(),
    referenceNo: z.string().trim().max(100, "vouchers.form.errors.tooLong"),
    notes: z.string().trim().max(500, "vouchers.form.errors.tooLong"),
    lines: z
      .array(lineSchema)
      .min(1, "vouchers.form.errors.linesRequired")
      .max(VOUCHER_LINES_MAX, "vouchers.form.errors.tooManyLines"),
  })
  .superRefine((values, context) => {
    const rules = voucherLineRules(values.direction, values.baseEffect as BaseEffect);

    if (rules.supplierRequired && !values.supplierId) {
      context.addIssue({ code: "custom", path: ["supplierId"], message: "vouchers.form.errors.supplierRequired" });
    }

    values.lines.forEach((line, index) => {
      const issue = (field: keyof VoucherLineValues, message: string) =>
        context.addIssue({ code: "custom", path: ["lines", index, field], message });

      if (!line.itemId) {
        issue("itemId", "vouchers.form.errors.itemRequired");
      }

      const qty = readQtyInput(line.qty);

      if (!line.qty) {
        issue("qty", "vouchers.form.errors.qtyRequired");
      } else if (qty === null) {
        issue("qty", "vouchers.form.errors.qtyInvalid");
      } else if (qty <= 0) {
        issue("qty", "vouchers.form.errors.qtyPositive");
      }

      if (!line.uomId) {
        issue("uomId", "vouchers.form.errors.unitRequired");
      }

      const mode = effectiveLineBatchMode(rules.batch, line.batchMode);

      if (mode === "new") {
        if (!line.batchNo) {
          issue("batchNo", "vouchers.form.errors.batchNoRequired");
        }

        if (!line.expiryDate) {
          issue("expiryDate", "vouchers.form.errors.expiryRequired");
        } else if (!isCalendarDay(line.expiryDate)) {
          issue("expiryDate", "vouchers.form.errors.expiryInvalid");
        }
      }

      if (mode === "existing" && rules.batch === "existingOrNew" && !line.batchId) {
        issue("batchId", "vouchers.form.errors.batchRequired");
      }

      if (rules.cost !== "forbidden" && line.unitCost) {
        const cost = readQtyInput(line.unitCost);

        if (cost === null) {
          issue("unitCost", "vouchers.form.errors.costInvalid");
        } else if (cost <= 0) {
          issue("unitCost", "vouchers.form.errors.costPositive");
        }
      } else if (rules.cost === "required") {
        issue("unitCost", "vouchers.form.errors.costRequired");
      }
    });
  });

export type VoucherFormValues = z.infer<typeof voucherFormSchema>;

let lineSeq = 0;

export function newLine(): VoucherLineValues {
  lineSeq += 1;

  return {
    key: `line-${Date.now()}-${lineSeq}`,
    itemId: "",
    qty: "",
    uomId: "",
    locationId: "",
    batchMode: "auto",
    batchId: "",
    batchNo: "",
    expiryDate: "",
    unitCost: "",
    notes: "",
  };
}

export function newVoucher(direction: VoucherDirection): VoucherFormValues {
  return {
    voucherTypeId: "",
    direction,
    baseEffect: "",
    warehouseId: "",
    supplierId: "",
    referenceNo: "",
    notes: "",
    lines: [newLine()],
  };
}

/*
 * The batch choice a line really uses for
 * its effect (a stale one falls back).
 */
export function effectiveLineBatchMode(rule: BatchRule, mode: LineBatchMode): LineBatchMode {
  if (rule === "newRequired") return "new";
  if (rule === "existingOptional") return mode === "existing" ? "existing" : "auto";

  return mode === "existing" ? "existing" : "new";
}

/*
 * A saved voucher back into the form (edit a
 * draft).
 */
export function voucherToForm(voucher: Voucher): VoucherFormValues {
  const rules = voucherLineRules(voucher.direction, voucher.baseEffect);

  return {
    voucherTypeId: voucher.typeId,
    direction: voucher.direction,
    baseEffect: voucher.baseEffect,
    warehouseId: voucher.warehouseId,
    supplierId: voucher.supplierId ?? "",
    referenceNo: voucher.referenceNo ?? "",
    notes: voucher.notes ?? "",
    lines: voucher.lines.map((line) => ({
      ...newLine(),
      itemId: line.itemId,
      qty: String(Number(line.qty)),
      uomId: line.uomId,
      locationId: line.locationId ?? "",
      batchMode: line.batchId ? "existing" : rules.batch === "existingOptional" ? "auto" : "new",
      batchId: line.batchId ?? "",
      batchNo: line.batchNo ?? "",
      expiryDate: line.expiryDate ?? "",
      unitCost: line.unitCost ? String(Number(line.unitCost)) : "",
      notes: line.notes ?? "",
    })),
  };
}

/*
 * Only the fields this effect takes (§5.4);
 * a forbidden one is LINE_FIELD_NOT_ALLOWED.
 */
export function toVoucherLine(
  line: VoucherLineValues,
  rules: VoucherLineRules,
): VoucherLineRequestDto {
  const body: VoucherLineRequestDto = {
    item_id: line.itemId,
    qty: readQtyInput(line.qty) ?? 0,
    uom_id: line.uomId,
  };

  if (line.locationId) {
    body.location_id = line.locationId;
  }

  const mode = effectiveLineBatchMode(rules.batch, line.batchMode);

  if (mode === "existing" && line.batchId) {
    body.batch_id = line.batchId;
  } else if (mode === "new") {
    body.batch_no = line.batchNo.trim();
    body.expiry_date = line.expiryDate;
  }

  if (rules.cost !== "forbidden" && line.unitCost.trim()) {
    body.unit_cost = readQtyInput(line.unitCost) ?? undefined;
  }

  if (line.notes.trim()) {
    body.notes = line.notes.trim();
  }

  return body;
}

export function toCreateVoucherRequest(values: VoucherFormValues): CreateVoucherRequestDto {
  const rules = voucherLineRules(values.direction, values.baseEffect as BaseEffect);

  const body: CreateVoucherRequestDto = {
    voucher_type_id: values.voucherTypeId,
    warehouse_id: values.warehouseId,
    lines: values.lines.map((line) => toVoucherLine(line, rules)),
  };

  if (rules.supplierRequired && values.supplierId) {
    body.supplier_id = values.supplierId;
  }

  if (values.referenceNo.trim()) {
    body.reference_no = values.referenceNo.trim();
  }

  if (values.notes.trim()) {
    body.notes = values.notes.trim();
  }

  return body;
}

/*
 * PATCH a draft: everything again (lines
 * replace all lines); a supplier only on a
 * purchase, else cleared.
 */
export function toUpdateVoucherRequest(values: VoucherFormValues): UpdateVoucherRequestDto {
  const rules = voucherLineRules(values.direction, values.baseEffect as BaseEffect);

  return {
    voucher_type_id: values.voucherTypeId,
    warehouse_id: values.warehouseId,
    supplier_id: rules.supplierRequired && values.supplierId ? values.supplierId : null,
    reference_no: values.referenceNo.trim() || null,
    notes: values.notes.trim() || null,
    lines: values.lines.map((line) => toVoucherLine(line, rules)),
  };
}

/*
 * ==========================================
 * BUTTONS PER STATUS (§5.8)
 * ==========================================
 *
 *   draft      edit · post · cancel
 *   posted     reverse (head office)
 *   cancelled / reversed   view only
 */
export interface VoucherActions {
  edit: boolean;
  post: boolean;
  submit: boolean;
  approve: boolean;
  reject: boolean;
  cancel: boolean;
  reverse: boolean;
}

/*
 * Buttons per status:
 *   draft             edit · cancel, and
 *                     post (no approval setting
 *                     or "no approval") or send
 *                     for approval (levels,
 *                     APR §4 — posting directly
 *                     is refused then)
 *   pending_approval  approve / reject when it's
 *                     my turn (the inbox says) ·
 *                     cancel
 *   posted            reverse
 */
export function voucherActions(
  status: VoucherStatus,
  who: { canCreate: boolean; canPost: boolean; canReverse: boolean },
  approval: { mode: ApprovalMode | null; myTurn: boolean } = { mode: null, myTurn: false },
): VoucherActions {
  const draft = status === "draft";
  const pending = status === "pending_approval";
  const levels = approval.mode === "policy";

  return {
    edit: draft && who.canCreate,
    post: draft && !levels && who.canPost,
    submit: draft && levels && who.canCreate,
    approve: pending && approval.myTurn,
    reject: pending && approval.myTurn,
    cancel: (draft || pending) && who.canCreate,
    reverse: status === "posted" && who.canReverse,
  };
}

/*
 * The line a server error is about (§5.10:
 * `line_no`, 1-based), or null.
 */
export function voucherErrorLine(error: unknown): number | null {
  const lineNo = Number(toApiError(error).data?.line_no);

  return Number.isInteger(lineNo) && lineNo > 0 ? lineNo : null;
}

/*
 * P2: 409 INSUFFICIENT_AVAILABLE_STOCK on post —
 * an issue would take the balance below what
 * is reserved. Quantities are base-unit
 * strings, shown as they are (trailing zeros
 * dropped). null = another error.
 */
export interface AvailableShortfall {
  lineNo: number | null;
  available: string;
  requested: string;
  reserved: string;
  onHand: string;
}

export function availableShortfall(error: unknown): AvailableShortfall | null {
  const apiError = toApiError(error);

  if (apiError.code !== "INSUFFICIENT_AVAILABLE_STOCK") return null;

  const data = apiError.data ?? {};
  const qty = (value: unknown) => {
    const number = Number(value);

    return value === null || value === undefined || value === "" || !Number.isFinite(number) ? "—" : String(number);
  };

  return { lineNo: voucherErrorLine(error), available: qty(data.available_qty), requested: qty(data.requested_qty), reserved: qty(data.reserved_qty), onHand: qty(data.on_hand_qty) };
}

export const VOUCHER_REASON_MIN = 3;

export const VOUCHER_REASON_MAX = 500;
