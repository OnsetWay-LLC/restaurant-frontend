import {
  toNumber,
} from "./kit/form-logic";

/*
 * ==========================================
 * PRODUCTION ORDERS — PAGE RULES (no requests)
 * K2 + Q2 §5–6 + X1 §11
 * ==========================================
 */
export type OrderStatus = "planned" | "in_progress" | "closed" | "cancelled";

export type OrderAction = "start" | "commit" | "close" | "reopen" | "cancel" | "spoilage" | "transfer";

export interface OrderPerms {
  create: boolean;
  close: boolean;
  reopen: boolean;
  spoilage: boolean;
}

/*
 * planned → start → in_progress (pick) →
 * commit (stock out, output batch) → close;
 * closed → reopen. Cancel only before commit;
 * after commit a batch is reversed instead.
 */
export function orderActions(order: { status: OrderStatus; committed_at?: string | null }, perms: OrderPerms): OrderAction[] {
  const out: OrderAction[] = [];
  const committed = Boolean(order.committed_at);

  if (order.status === "planned" && perms.create) out.push("start", "cancel");

  if (order.status === "in_progress") {
    if (!committed && perms.create) out.push("commit", "cancel");
    if (committed && perms.close) out.push("close");
    if (committed && perms.spoilage) out.push("spoilage");
    if (committed && perms.create) out.push("transfer");
  }

  if (order.status === "closed" && perms.reopen) out.push("reopen");

  return out;
}

/*
 * What the screen calls the step: in progress
 * before and after the stock went out differ.
 */
export function orderStage(order: { status: OrderStatus; committed_at?: string | null }): "planned" | "picking" | "committed" | "closed" | "cancelled" {
  if (order.status === "in_progress") return order.committed_at ? "committed" : "picking";

  return order.status;
}

export function stageTone(stage: ReturnType<typeof orderStage>): "neutral" | "info" | "warning" | "success" | "danger" {
  return ({ planned: "neutral", picking: "info", committed: "warning", closed: "success", cancelled: "danger" } as const)[stage];
}

// ---------- pick with PIN (Q2 §6, BR-PRD-12) ----------
export const PIN = /^\d{4,8}$/;

/*
 * A PIN is always needed for someone else; for
 * myself only while the rule is on (default on).
 */
export function pinNeeded({ pickedBy, me, requirePin }: { pickedBy: string; me: string | null; requirePin: boolean | null | undefined }): boolean {
  if (pickedBy && pickedBy !== me) return true;

  return requirePin !== false;
}

export interface OverrideRow {
  batchId: string;
  qty: string;
}

export interface PickValues {
  qty: string;
  pickedBy: string;
  pin: string;
  note: string;
  override: boolean;
  batches: OverrideRow[];
  confirmDeviation: boolean;
  allowExpired: boolean;
}

export type PickProblem = "qty" | "pin" | "pinFormat" | "batch" | "batchQty" | "batchDuplicate" | "note";

export function pickProblems(values: PickValues, needPin: boolean): Partial<Record<"qty" | "pin" | "batches" | "note", PickProblem>> {
  const out: Partial<Record<"qty" | "pin" | "batches" | "note", PickProblem>> = {};
  const text = values.qty.trim();

  if (text && !(toNumber(text) >= 0)) out.qty = "qty";

  if (needPin && !values.pin.trim()) out.pin = "pin";
  else if (values.pin.trim() && !PIN.test(values.pin.trim())) out.pin = "pinFormat";

  if (values.override) {
    const ids = values.batches.map((row) => row.batchId);

    if (!values.batches.length || ids.some((id) => !id)) out.batches = "batch";
    else if (values.batches.some((row) => !(toNumber(row.qty) > 0))) out.batches = "batchQty";
    else if (new Set(ids).size !== ids.length) out.batches = "batchDuplicate";

    if (!values.note.trim()) out.note = "note";
  }

  return out;
}

export function pickBody(values: PickValues, me: string | null): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (values.qty.trim()) body.picked_qty = toNumber(values.qty);
  if (values.pickedBy && values.pickedBy !== me) body.picked_by = values.pickedBy;
  if (values.pin.trim()) body.pin = values.pin.trim();
  if (values.note.trim()) body.override_note = values.note.trim();

  if (values.override) {
    body.batches = values.batches.map((row) => ({ batch_id: row.batchId, qty: toNumber(row.qty) }));
    if (values.confirmDeviation) body.confirm_deviation = true;
    if (values.allowExpired) body.allow_expired = true;
  }

  return body;
}

/*
 * The override batches add up to the picked
 * quantity (or what the line needs).
 */
export function overrideTotal(batches: readonly OverrideRow[]): number {
  return batches.reduce((sum, row) => sum + (toNumber(row.qty) || 0), 0);
}

// ---------- settings (Q2 §5) ----------
export interface SettingsRow {
  branch_id: string | null;
  rework_approval_threshold: string | null;
  pick_strategy: "fefo" | "fifo" | null;
  require_pick_pin: boolean | null;
  default_tolerance_pct: string | null;
  effective_pick_strategy: "fefo" | "fifo";
  effective_require_pick_pin: boolean;
  effective_tolerance_pct: string;
}

/*
 * "inherit" = null (the restaurant row, then the
 * default).
 */
export interface SettingsValues {
  strategy: "inherit" | "fefo" | "fifo";
  pin: "inherit" | "on" | "off";
  tolerance: string;
  threshold: string;
}

export function settingsValues(row: SettingsRow | null | undefined): SettingsValues {
  return {
    strategy: row?.pick_strategy ?? "inherit",
    pin: row?.require_pick_pin === true ? "on" : row?.require_pick_pin === false ? "off" : "inherit",
    tolerance: row?.default_tolerance_pct === null || row?.default_tolerance_pct === undefined ? "" : String(Number(row.default_tolerance_pct)),
    threshold: row?.rework_approval_threshold === null || row?.rework_approval_threshold === undefined ? "" : String(Number(row.rework_approval_threshold)),
  };
}

export function settingsProblems(values: SettingsValues): Partial<Record<"tolerance" | "threshold", "number">> {
  const out: Partial<Record<"tolerance" | "threshold", "number">> = {};
  const bad = (text: string) => Boolean(text.trim()) && !(/^\d+([.,]\d{1,4})?$/.test(text.trim()));

  if (bad(values.tolerance)) out.tolerance = "number";
  if (bad(values.threshold)) out.threshold = "number";

  return out;
}

/*
 * Patch: only what changed; an emptied field or
 * "inherit" goes out as null.
 */
export function settingsBody(values: SettingsValues, before: SettingsValues, branchId: string | null): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const num = (text: string) => (text.trim() ? toNumber(text) : null);

  if (values.strategy !== before.strategy) body.pick_strategy = values.strategy === "inherit" ? null : values.strategy;
  if (values.pin !== before.pin) body.require_pick_pin = values.pin === "inherit" ? null : values.pin === "on";
  if (values.tolerance.trim() !== before.tolerance.trim()) body.default_tolerance_pct = num(values.tolerance);
  if (values.threshold.trim() !== before.threshold.trim()) body.rework_approval_threshold = num(values.threshold);

  if (Object.keys(body).length && branchId) body.branch_id = branchId;

  return body;
}

// ---------- commit (K2) ----------
export function commitProblems(values: { actual: string; expiry: string; allowUnpicked: boolean; notes: string }, today: string): Partial<Record<"actual" | "expiry" | "notes", string>> {
  const out: Partial<Record<"actual" | "expiry" | "notes", string>> = {};

  if (!(toNumber(values.actual) > 0)) out.actual = "positive";
  if (!values.expiry) out.expiry = "required";
  else if (values.expiry < today) out.expiry = "past";
  if (values.allowUnpicked && !values.notes.trim()) out.notes = "required";

  return out;
}

/*
 * P3 §4: start short of stock → 409
 * INSUFFICIENT_STOCK with shortages[]. Reads
 * the error's data; [] when there's none.
 */
export interface ProductionShortage {
  itemId: string;
  itemName: string;
  required: string;
  onHand: string;
  shortage: string;
}

export function productionShortages(data: unknown): ProductionShortage[] {
  const raw = data && typeof data === "object" ? (data as { shortages?: unknown }).shortages : undefined;

  if (!Array.isArray(raw)) return [];

  return raw
    .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
    .map((entry) => ({
      itemId: String(entry.inventory_item_id ?? ""),
      itemName: typeof entry.item_name === "string" ? entry.item_name : "",
      required: String(entry.required_qty ?? "0"),
      onHand: String(entry.on_hand ?? "0"),
      shortage: String(entry.shortage ?? "0"),
    }));
}
