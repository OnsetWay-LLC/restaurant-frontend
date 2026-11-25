import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  readQtyInput,
} from "../inventory-format";

import type {
  AddCountLineRequestDto,
  Count,
  CountDto,
  CountLine,
  CountLineDto,
  CountStatus,
  CountType,
  CreateCountRequestDto,
} from "./counts.types";

import {
  mapApproval,
} from "../../approvals/approvals-logic";

import type {
  ApprovalMode,
} from "../../approvals/approvals.types";

/*
 * ==========================================
 * STOCK COUNT LOGIC (v1.5 §2)
 * ==========================================
 */
export function mapCountLine(dto: CountLineDto): CountLine {
  return {
    id: dto.id,
    itemId: dto.item_id,
    itemSku: dto.item_sku,
    itemName: dto.item_name,
    baseUomId: dto.base_uom_id,
    locationId: dto.location_id,
    locationCode: dto.location_code,
    locationName: dto.location_name,
    batchId: dto.batch_id,
    batchNo: dto.batch_no,
    expiryDate: dto.expiry_date,
    expectedQty: dto.expected_qty,
    countedQty: dto.counted_qty,
    varianceQty: dto.variance_qty,
    varianceValue: dto.variance_value,
    countedAt: dto.counted_at,
    adjustmentGroupId: dto.adjustment_group_id,
  };
}

export function mapCount(dto: CountDto): Count {
  return {
    id: dto.id,
    number: dto.count_number,
    warehouseId: dto.warehouse_id,
    warehouseName: dto.warehouse_name,
    branchId: dto.branch_id,
    type: dto.count_type,
    locationId: dto.location_id,
    locationCode: dto.location_code,
    status: dto.status,
    frozeWarehouse: dto.froze_warehouse,
    notes: dto.notes,
    totalVarianceValue: dto.total_variance_value,
    linesTotal: dto.lines_total,
    linesCounted: dto.lines_counted,
    createdAt: dto.created_at,
    postedAt: dto.posted_at,
    cancelledAt: dto.cancelled_at,
    cancelReason: dto.cancel_reason,
    reversedAt: dto.reversed_at ?? null,
    reverseReason: dto.reverse_reason ?? null,
    submittedAt: dto.submitted_at ?? null,
    rejectionReason: dto.rejection_reason ?? null,
    approval: mapApproval(dto.approval),
    lines: (dto.lines ?? []).map(mapCountLine),
  };
}

export const COUNT_ITEMS_MAX = 500;

export const COUNT_NOTES_MAX = 500;

export const COUNT_REASON_MIN = 3;

export const COUNT_REASON_MAX = 500;

/*
 * Open a count: the warehouse, full or spot;
 * a spot count needs a shelf and / or items.
 */
export const newCountFormSchema = z
  .object({
    warehouseId: z.string().min(1, "movements.form.errors.warehouseRequired"),
    type: z.enum(["full", "spot"]),
    locationId: z.string(),
    itemIds: z.array(z.string()).max(COUNT_ITEMS_MAX, "counts.form.tooManyItems"),
    notes: z.string().max(COUNT_NOTES_MAX, "movements.form.errors.tooLong"),
  })
  .superRefine((values, ctx) => {
    if (values.type === "spot" && !values.locationId && values.itemIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["itemIds"],
        message: "counts.form.scopeRequired",
      });
    }
  });

export type NewCountFormValues = z.infer<typeof newCountFormSchema>;

export function newCountDefaults(warehouseId = ""): NewCountFormValues {
  return {
    warehouseId,
    type: "spot",
    locationId: "",
    itemIds: [],
    notes: "",
  };
}

/*
 * A full count never sends a shelf or items
 * (INVALID_COUNT_SCOPE).
 */
export function toCreateCountRequest(values: NewCountFormValues): CreateCountRequestDto {
  const body: CreateCountRequestDto = {
    warehouse_id: values.warehouseId,
    count_type: values.type,
  };

  if (values.type === "spot") {
    if (values.locationId) {
      body.location_id = values.locationId;
    }

    if (values.itemIds.length > 0) {
      body.item_ids = [...values.itemIds];
    }
  }

  if (values.notes.trim()) {
    body.notes = values.notes.trim();
  }

  return body;
}

/*
 * What people typed in "Counted": a number ≥ 0
 * (up to 4 decimals), "" = not touched.
 */
export function readCounted(raw: string): number | null {
  return readQtyInput(raw);
}

/*
 * Counted − book. null while not counted.
 */
export function lineVariance(expected: string | number, counted: string | number | null): number | null {
  if (counted === null || counted === "") {
    return null;
  }

  const value = Number(counted) - Number(expected);

  return Math.round(value * 10_000) / 10_000;
}

export type VarianceTone = "shortage" | "surplus" | "match";

export function varianceTone(variance: number | null): VarianceTone | null {
  if (variance === null) {
    return null;
  }

  return variance < 0 ? "shortage" : variance > 0 ? "surplus" : "match";
}

/*
 * Typed but not saved yet: line id → text.
 */
export type CountEdits = Record<string, string>;

/*
 * The counted quantity to show: the edit
 * when there is one, else the saved value.
 */
export function effectiveCounted(line: CountLine, edits: CountEdits): string | null {
  if (line.id in edits) {
    const value = readCounted(edits[line.id] ?? "");

    return value === null ? null : String(value);
  }

  return line.countedQty;
}

/*
 * PATCH /inventory/stock-counts/:id/lines:
 * the lines whose typed value is valid and
 * different from what is saved. Lines with
 * text that isn't a number come back in
 * `invalid` (marked on screen, not sent).
 */
export function buildCountPatch(
  lines: readonly CountLine[],
  edits: CountEdits,
): {
  lines: { line_id: string; counted_qty: number }[];
  invalid: string[];
} {
  const out: { line_id: string; counted_qty: number }[] = [];
  const invalid: string[] = [];

  for (const line of lines) {
    if (!(line.id in edits)) {
      continue;
    }

    const raw = (edits[line.id] ?? "").trim();

    if (raw === "") {
      continue;
    }

    const value = readCounted(raw);

    if (value === null) {
      invalid.push(line.id);
      continue;
    }

    if (line.countedQty !== null && Number(line.countedQty) === value) {
      continue;
    }

    out.push({
      line_id: line.id,
      counted_qty: value,
    });
  }

  return {
    lines: out,
    invalid,
  };
}

export interface CountStats {
  total: number;
  counted: number;
  notCounted: number;
  shortage: number;
  surplus: number;
  match: number;
}

export function countStats(lines: readonly CountLine[], edits: CountEdits = {}): CountStats {
  const stats: CountStats = {
    total: lines.length,
    counted: 0,
    notCounted: 0,
    shortage: 0,
    surplus: 0,
    match: 0,
  };

  for (const line of lines) {
    const counted = effectiveCounted(line, edits);
    const tone = varianceTone(lineVariance(line.expectedQty, counted));

    if (tone === null) {
      stats.notCounted += 1;
      continue;
    }

    stats.counted += 1;
    stats[tone] += 1;
  }

  return stats;
}

export const COUNT_LINE_FILTERS = [
  "all",
  "notCounted",
  "variance",
] as const;

export type CountLineFilter = (typeof COUNT_LINE_FILTERS)[number];

export function filterCountLines(
  lines: readonly CountLine[],
  edits: CountEdits,
  filter: CountLineFilter,
  search: string,
): CountLine[] {
  const needle = search.trim().toLocaleLowerCase();

  return lines.filter((line) => {
    if (
      needle &&
      !line.itemName.toLocaleLowerCase().includes(needle) &&
      !(line.itemSku ?? "").toLocaleLowerCase().includes(needle) &&
      !(line.batchNo ?? "").toLocaleLowerCase().includes(needle)
    ) {
      return false;
    }

    if (filter === "all") {
      return true;
    }

    const variance = lineVariance(line.expectedQty, effectiveCounted(line, edits));

    return filter === "notCounted" ? variance === null : variance !== null && variance !== 0;
  });
}

/*
 * Shelf by shelf (A-01, A-02 … then lines
 * with no shelf), then item, then soonest
 * expiry.
 */
export function groupCountLines(
  lines: readonly CountLine[],
  locale: string,
): {
  key: string;
  code: string | null;
  name: string | null;
  lines: CountLine[];
}[] {
  const groups = new Map<string, { key: string; code: string | null; name: string | null; lines: CountLine[] }>();

  for (const line of lines) {
    const key = line.locationId ?? "none";
    const group = groups.get(key) ?? {
      key,
      code: line.locationCode,
      name: line.locationName,
      lines: [],
    };

    group.lines.push(line);
    groups.set(key, group);
  }

  const byCode = new Intl.Collator(locale, { numeric: true });

  return [...groups.values()]
    .sort((a, b) => {
      if (a.code === null) {
        return 1;
      }

      if (b.code === null) {
        return -1;
      }

      return byCode.compare(a.code, b.code);
    })
    .map((group) => ({
      ...group,
      lines: [...group.lines].sort(
        (a, b) =>
          a.itemName.localeCompare(b.itemName, locale) ||
          (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"),
      ),
    }));
}

/*
 * Buttons per status (§2.6 + APR §4):
 *   open              save counts · add found
 *                     item (inv.count.update) ·
 *                     cancel (inv.count.create);
 *                     no approval levels → approve
 *                     (inv.count.approve, every
 *                     line counted); levels → send
 *                     for approval instead
 *   pending_approval  approve / reject when it's
 *                     my turn · cancel
 *   posted            reverse (inv.count.approve,
 *                     with a reason)
 *   cancelled / reversed   view only
 */
export function countActions(
  status: CountStatus,
  can: {
    update: boolean;
    approve: boolean;
    create: boolean;
  },
  approval: { mode: ApprovalMode | null; myTurn: boolean } = { mode: null, myTurn: false },
): {
  edit: boolean;
  approve: boolean;
  submit: boolean;
  decide: boolean;
  cancel: boolean;
  reverse: boolean;
} {
  const open = status === "open";
  const levels = approval.mode === "policy";

  return {
    edit: open && can.update,
    approve: open && !levels && can.approve,
    submit: open && levels && can.update,
    decide: status === "pending_approval" && approval.myTurn,
    cancel: (open || status === "pending_approval") && can.create,
    reverse: status === "posted" && can.approve,
  };
}

/*
 * Lines the server said aren't counted
 * (COUNT_LINES_NOT_COUNTED → lines_not_counted).
 */
export function notCountedFromError(error: unknown): number | null {
  const value = Number(toApiError(error).data?.lines_not_counted);

  return Number.isInteger(value) && value > 0 ? value : null;
}

/*
 * Found stock not in the books.
 */
export const addCountLineSchema = z.object({
  itemId: z.string().min(1, "movements.form.errors.itemRequired"),
  locationId: z.string().min(1, "counts.add.shelfRequired"),
  batchId: z.string(),
  countedQty: z
    .string()
    .trim()
    .min(1, "movements.form.errors.qtyRequired")
    .refine((value) => readCounted(value) !== null, "counts.add.qtyInvalid"),
});

export type AddCountLineValues = z.infer<typeof addCountLineSchema>;

export function toAddCountLineRequest(values: AddCountLineValues): AddCountLineRequestDto {
  const body: AddCountLineRequestDto = {
    item_id: values.itemId,
    location_id: values.locationId,
    counted_qty: readCounted(values.countedQty) ?? 0,
  };

  if (values.batchId) {
    body.batch_id = values.batchId;
  }

  return body;
}

export function isCountType(value: string | null | undefined): value is CountType {
  return value === "full" || value === "spot";
}
