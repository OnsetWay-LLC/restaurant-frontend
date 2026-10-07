import {
  z,
} from "zod";

import {
  readQtyInput,
} from "../inventory-format";

import type {
  ReorderAlert,
  ReorderAlertDto,
  ReorderPolicy,
  ReorderPolicyDto,
  ReorderPolicyRequestDto,
} from "./reorder.types";

/*
 * ==========================================
 * REORDER LOGIC (v1.5 §3)
 * ==========================================
 */
export function mapReorderPolicy(dto: ReorderPolicyDto): ReorderPolicy {
  return {
    itemId: dto.item_id,
    baseUomId: dto.base_uom_id,
    level: dto.reorder_level,
    qty: dto.reorder_qty,
    uomId: dto.reorder_uom_id,
    levelBase: dto.reorder_level_base,
    branches: dto.branches.map((branch) => ({
      branchId: branch.branch_id,
      branchName: branch.branch_name,
      qtyOnHand: branch.qty_on_hand,
      belowLevel: branch.below_level,
      openAlertId: branch.open_alert_id,
    })),
  };
}

export function mapReorderAlert(dto: ReorderAlertDto): ReorderAlert {
  return {
    id: dto.id,
    itemId: dto.item_id,
    itemSku: dto.item_sku,
    itemName: dto.item_name,
    baseUomId: dto.base_uom_id,
    branchId: dto.branch_id,
    branchName: dto.branch_name,
    currentQty: dto.current_qty,
    level: dto.reorder_level,
    reorderQty: dto.reorder_qty,
    reorderUomId: dto.reorder_uom_id,
    shortageQty: dto.shortage_qty,
    severity: dto.severity,
    status: dto.status,
    triggeredAt: dto.triggered_at,
    updatedAt: dto.updated_at,
    resolvedAt: dto.resolved_at,
    resolvedReason: dto.resolved_reason,
  };
}

const positive = (message: string) =>
  z
    .string()
    .trim()
    .refine((value) => value === "" || (readQtyInput(value) ?? 0) > 0, message);

/*
 * watch on: level required (> 0), suggested
 * order quantity optional (> 0), unit (the
 * base one by default). watch off: the level
 * is cleared.
 */
export const reorderFormSchema = z
  .object({
    watch: z.boolean(),
    level: positive("reorder.form.levelInvalid"),
    qty: positive("reorder.form.qtyInvalid"),
    uomId: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.watch && values.level.trim() === "") {
      ctx.addIssue({
        code: "custom",
        path: ["level"],
        message: "reorder.form.levelRequired",
      });
    }
  });

export type ReorderFormValues = z.infer<typeof reorderFormSchema>;

/*
 * The form opens watching (it is opened to
 * set a level) and shows the numbers in the
 * unit they were set in.
 */
export function reorderToForm(policy: ReorderPolicy | null, baseUomId: string): ReorderFormValues {
  return {
    watch: true,
    level: policy?.level ? String(Number(policy.level)) : "",
    qty: policy?.qty ? String(Number(policy.qty)) : "",
    uomId: policy?.uomId ?? baseUomId,
  };
}

export function toReorderRequest(values: ReorderFormValues, baseUomId: string): ReorderPolicyRequestDto {
  if (!values.watch) {
    return {
      reorder_level: null,
    };
  }

  const body: ReorderPolicyRequestDto = {
    reorder_level: readQtyInput(values.level) ?? 0,
  };

  const qty = readQtyInput(values.qty);

  if (qty) {
    body.reorder_qty = qty;
  }

  if (values.uomId && values.uomId !== baseUomId) {
    body.reorder_uom_id = values.uomId;
  }

  return body;
}

/*
 * How full the branch is against its level
 * (0–1, for the bar).
 */
export function stockRatio(current: string | number, level: string | number): number {
  const max = Number(level);

  if (!(max > 0)) {
    return 1;
  }

  return Math.max(0, Math.min(1, Number(current) / max));
}

export const SEVERITY_TONE = {
  critical: "error",
  high: "warning",
  normal: "pending",
} as const;
