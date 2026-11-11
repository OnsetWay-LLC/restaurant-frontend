import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
} from "./kiosk-common";

/*
 * ==========================================
 * TABLE SERVICE PANEL (C1 DRC §8)
 * ==========================================
 *
 * What guests can ask for from the table QR
 * (napkins, water, coffee…), how the waiter's
 * screen rings, and how fast calls are answered.
 * Queries live under ["dining", "service", …].
 */
export interface ServiceItem {
  id: string;
  branch_id?: string;
  code: string;
  names: { ar?: string; en?: string };
  icon_key: string | null;
  group_key: string | null;
  default_qty: number;
  max_qty: number;
  sort_order: number;
  is_active: boolean;
}

export interface ServiceSettings {
  ring_interval_seconds: number;
  escalate_after_seconds: number;
  max_rings: number;
  allow_note: boolean;
}

export interface ServiceReport {
  overall: { total: number; answered: number; unanswered: number; escalated: number; avg_seconds: number | null; max_seconds: number | null; p90_seconds: number | null };
  per_waiter: { user_id: string; name: string; answered: number; avg_seconds: number | null; max_seconds: number | null }[];
  per_hour: { hour: number; calls: number; avg_seconds: number | null }[];
  items_requested: { code: string; names: Record<string, string>; times: number; total_quantity: number }[];
}

/*
 * The item's code is never typed or shown: it is
 * made from the English name (a-z0-9_), else
 * from the time, so it stays unique.
 */
export function serviceCode(names: { en?: string }, now = Date.now()): string {
  const base = (names.en ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return base || `item_${now.toString(36)}`;
}

export function serviceItemProblems(values: { ar: string; en: string; defaultQty: string; maxQty: string }): Partial<Record<"ar" | "en" | "defaultQty" | "maxQty", string>> {
  const out: Partial<Record<"ar" | "en" | "defaultQty" | "maxQty", string>> = {};
  const whole = (value: string) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 99;

  if (!values.ar.trim()) out.ar = "service.errors.name";
  if (!values.en.trim()) out.en = "service.errors.name";
  if (!whole(values.defaultQty)) out.defaultQty = "service.errors.qty";
  if (!whole(values.maxQty)) out.maxQty = "service.errors.qty";
  else if (whole(values.defaultQty) && Number(values.defaultQty) > Number(values.maxQty)) out.defaultQty = "service.errors.defaultAboveMax";

  return out;
}

export function serviceSettingsProblems(values: { ring: string; escalate: string; maxRings: string }): Partial<Record<"ring" | "escalate" | "maxRings", string>> {
  const out: Partial<Record<"ring" | "escalate" | "maxRings", string>> = {};
  const within = (value: string, min: number, max: number) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;

  if (!within(values.ring, 5, 600)) out.ring = "service.errors.ring";
  if (!within(values.escalate, 10, 3600)) out.escalate = "service.errors.escalate";
  if (!within(values.maxRings, 1, 1000)) out.maxRings = "service.errors.maxRings";

  return out;
}

/*
 * Seconds as "1m 20s" pieces (minutes, seconds)
 * for the report; nothing → null.
 */
export function splitSeconds(value: number | null | undefined): { minutes: number; seconds: number } | null {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;

  const total = Math.max(0, Math.round(Number(value)));

  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

export function reportOf(data: unknown): ServiceReport {
  const box = (data && typeof data === "object" ? data : {}) as Partial<ServiceReport>;
  const overall = box.overall ?? ({} as ServiceReport["overall"]);

  return {
    overall: { total: Number(overall.total) || 0, answered: Number(overall.answered) || 0, unanswered: Number(overall.unanswered) || 0, escalated: Number(overall.escalated) || 0, avg_seconds: overall.avg_seconds ?? null, max_seconds: overall.max_seconds ?? null, p90_seconds: overall.p90_seconds ?? null },
    per_waiter: Array.isArray(box.per_waiter) ? box.per_waiter : [],
    per_hour: Array.isArray(box.per_hour) ? box.per_hour : [],
    items_requested: Array.isArray(box.items_requested) ? box.items_requested : [],
  };
}

// ---------- history (C1 §8 GET /pos/service-calls/history) ----------
export interface ServiceCallLine {
  code: string;
  names: Record<string, string | undefined>;
  icon_key?: string | null;
  quantity: number;
}

export interface ServiceCallRow {
  id: string;
  table_code: string | null;
  section_name: string | null;
  type: string | null;
  note: string | null;
  status: string;
  is_red: boolean;
  lines: ServiceCallLine[];
  answered_by: string | null;
  created_at: string | null;
  acknowledged_at: string | null;
  resolved_at: string | null;
  response_seconds: number | null;
}

export const SERVICE_CALL_STATUSES = ["pending", "acknowledged", "resolved", "cancelled"] as const;

export const HISTORY_PAGE = 25;

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : typeof value === "number" ? String(value) : null);

/*
 * The history reply's shape isn't spelled out
 * (C1 §8): rows like the waiter's stream, as a
 * list or a page. Read both, keep a total.
 */
export function historyOf(data: unknown): { items: ServiceCallRow[]; total: number } {
  const rows = listOf<Record<string, unknown>>(data);
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const items = rows.map((row) => ({
    id: String(row.id ?? ""),
    table_code: text(row.table_code),
    section_name: text(row.section_name),
    type: text(row.type),
    note: text(row.note),
    status: text(row.status) ?? "pending",
    is_red: row.is_red === true || row.escalated === true || Boolean(row.escalated_at),
    lines: Array.isArray(row.lines) ? (row.lines as ServiceCallLine[]).map((line) => ({ ...line, quantity: Number(line.quantity) || 1 })) : [],
    answered_by: text(row.answered_by),
    created_at: text(row.created_at),
    acknowledged_at: text(row.acknowledged_at),
    resolved_at: text(row.resolved_at),
    response_seconds: row.response_seconds === null || row.response_seconds === undefined || !Number.isFinite(Number(row.response_seconds)) ? null : Number(row.response_seconds),
  }));
  const total = Number(box.total);

  return { items, total: Number.isFinite(total) && total >= 0 ? total : items.length };
}

export function callStatusTone(status: string): "warning" | "info" | "success" | "neutral" {
  if (status === "pending") return "warning";
  if (status === "acknowledged") return "info";
  if (status === "resolved") return "success";

  return "neutral";
}

/*
 * What the guest asked for, in the shown
 * language ("Water ×2، Napkins"); a bare
 * waiter call has no lines.
 */
export function callSummary(lines: readonly ServiceCallLine[], language: string, separator = "، "): string {
  return lines
    .map((line) => {
      const name = line.names?.[language] || line.names?.ar || line.names?.en || "";

      return name ? (line.quantity > 1 ? `${name} ×${line.quantity}` : name) : "";
    })
    .filter(Boolean)
    .join(separator);
}

export function historyRangeProblem(from: string, to: string): "required" | "order" | null {
  const day = /^\d{4}-\d{2}-\d{2}$/;

  if (!day.test(from) || !day.test(to)) return "required";

  return from > to ? "order" : null;
}

// ---------- plumbing ----------
function useServiceMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["dining", "service"] });
    },
  });
}

export const useServiceCatalog = (branchId: string) =>
  useQuery({
    queryKey: ["dining", "service", "catalog", branchId],
    queryFn: async () => listOf<ServiceItem>(await menuGet<unknown>("/direct/service-catalog", { branch_id: branchId })).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    enabled: Boolean(branchId),
    placeholderData: keepPreviousData,
  });

export const useSaveServiceItem = () =>
  useServiceMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<ServiceItem>("patch", `/direct/service-catalog/${id}`, body) : menuSend<ServiceItem>("post", "/direct/service-catalog", body)));

export const useDeleteServiceItem = () => useServiceMutation((id: string) => menuSend("delete", `/direct/service-catalog/${id}`));

export const useSeedServiceItems = () => useServiceMutation((branchId: string) => menuSend("post", "/direct/service-catalog/seed-defaults", { branch_id: branchId }));

export const useServiceSettings = (branchId: string) =>
  useQuery({ queryKey: ["dining", "service", "settings", branchId], queryFn: () => menuGet<ServiceSettings>("/direct/service-settings", { branch_id: branchId }), enabled: Boolean(branchId) });

export const useSaveServiceSettings = () => useServiceMutation(({ branchId, body }: { branchId: string; body: Partial<ServiceSettings> }) => menuSend<ServiceSettings>("put", `/direct/service-settings?branch_id=${branchId}`, body));

export const useServiceReport = (params: { branch_id: string; from: string; to: string; tz: string }, enabled = true) =>
  useQuery({ queryKey: ["dining", "service", "report", params], queryFn: async () => reportOf(await menuGet<unknown>("/pos/service-calls/report", params)), enabled: Boolean(params.branch_id) && enabled, placeholderData: keepPreviousData });

export const useServiceHistory = (params: { branch_id: string; from: string; to: string; tz: string; page: number; limit: number }, enabled = true) =>
  useQuery({ queryKey: ["dining", "service", "history", params], queryFn: async () => historyOf(await menuGet<unknown>("/pos/service-calls/history", params)), enabled: Boolean(params.branch_id) && enabled, placeholderData: keepPreviousData });
