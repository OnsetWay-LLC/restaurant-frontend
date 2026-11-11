import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * WAITER — TABLE CALLS AND QR ORDERS
 * (QR v1.0 §3, permission pos.qr.serve)
 * ==========================================
 */
export interface Branch {
  id: string;
  name: string;
}

export interface WaiterRequest {
  id: string;
  table_id: string;
  table_code?: string;
  section_name?: string | null;
  type: "call_waiter" | "order_more" | "bill" | "need_service" | "help_complaint";
  sub_type: "water" | "napkins" | "other" | null;
  note: string | null;
  status: "pending" | "acknowledged" | "resolved" | "cancelled";
  press_count: number;
  is_red?: boolean;
  created_at: string;
  since?: string;
  assigned_name?: string | null;

  /*
   * C1 §8 service calls: what the table asked
   * for, and the server's ring counter.
   */
  lines?: ServiceLine[];
  ringing?: boolean;
  ring_count?: number;
  answered_by?: string | null;
}

export interface ServiceLine {
  code: string;
  names: Record<string, string>;
  icon_key: string | null;
  quantity: number;
}

export interface QrDraft {
  id: string;
  table_id: string;
  table_code?: string;
  status: string;
  note: string | null;
  submitted_at?: string;
  items: { id: string; item_name?: string; item_names?: Record<string, string>; item_id: string; quantity: number | string; notes: string | null; modifiers?: { option_name?: string; group_name?: string }[] }[];
}

const client = () => getApiClient();

/*
 * A list from the server, whether it comes plain
 * or inside an object ({ items }, { data }…).
 */
export function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = ["items", "data", "rows", "requests", "drafts", "branches"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export const listBranches = async () => asList<Branch>((await client().get<unknown>("/organization/branches/accessible")).data);
export const listRequests = async (branchId: string) => asList<WaiterRequest>((await client().get<unknown>("/pos/qr/requests", { params: { branch_id: branchId } })).data);
export const listDrafts = async (branchId: string) => asList<QrDraft>((await client().get<unknown>("/pos/qr/drafts", { params: { branch_id: branchId } })).data).map((draft) => ({ ...draft, items: Array.isArray(draft.items) ? draft.items : [] }));
export const requestStep = async (id: string, step: "acknowledge" | "resolve") => (await client().post<WaiterRequest>(`/pos/qr/requests/${id}/${step}`, {})).data;

/*
 * C1 §8: the same calls with what was asked for
 * and the ring counter. An older server without
 * it → null, and the screen uses the requests.
 */
export async function listServiceCalls(branchId: string): Promise<WaiterRequest[] | null> {
  try {
    const data = (await client().get<unknown>("/pos/service-calls", { params: { branch_id: branchId } })).data;
    const calls = data && typeof data === "object" && !Array.isArray(data) && Array.isArray((data as { calls?: unknown }).calls) ? (data as { calls: unknown[] }).calls : asList<WaiterRequest>(data);

    return (calls as WaiterRequest[]).map((call) => ({ ...call, lines: Array.isArray(call.lines) ? call.lines : [] }));
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;

    if (status === 404) return null;

    throw error;
  }
}

export const serviceStep = async (id: string, step: "acknowledge" | "resolve") => (await client().post<WaiterRequest>(`/pos/service-calls/${id}/${step}`, {})).data;

/*
 * Ring again? A new waiting call, or the server
 * raised a waiting call's ring counter (it does
 * so every ring interval until someone takes
 * it, up to its limit).
 */
export function ringDue(before: ReadonlyMap<string, number>, rows: readonly WaiterRequest[]): boolean {
  return rows.some((row) => row.status === "pending" && (row.ringing ?? true) && (!before.has(row.id) || (row.ring_count ?? 0) > (before.get(row.id) ?? 0)));
}

export const ringCounts = (rows: readonly WaiterRequest[]) => new Map(rows.map((row) => [row.id, row.ring_count ?? 0]));

/*
 * A service call's lines as one line of text:
 * "2 × Napkins, Water".
 */
export function linesText(lines: readonly ServiceLine[] | undefined, language: string, separator = ", "): string {
  return (lines ?? []).map((line) => `${line.quantity > 1 ? `${line.quantity} × ` : ""}${line.names?.[language] || line.names?.ar || line.names?.en || ""}`).join(separator);
}
export const convertDraft = async (id: string, sendToKitchen: boolean) => (await client().post(`/pos/qr/drafts/${id}/convert`, { send_to_kitchen: sendToKitchen })).data;
export const rejectDraft = async (id: string, reason: string) => (await client().post(`/pos/qr/drafts/${id}/reject`, { reason })).data;

/*
 * How long ago, in whole minutes.
 */
export function minutesSince(at: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(at).getTime()) / 60_000));
}

/*
 * The calls still ringing: nobody has said
 * "on my way" yet.
 */
export function ringing(rows: readonly WaiterRequest[]): boolean {
  return rows.some((row) => row.status === "pending");
}

/*
 * Calls from the service list (C1 §8) when the
 * server has it, else the QR requests.
 */
export async function loadCalls(branch: string): Promise<{ rows: WaiterRequest[]; service: boolean }> {
  const calls = await listServiceCalls(branch);

  return calls ? { rows: calls, service: true } : { rows: await listRequests(branch), service: false };
}

/*
 * How many times the guest pressed (the
 * service list counts rings, the QR list
 * presses).
 */
export const pressesOf = (row: WaiterRequest) => Math.max(row.press_count ?? 0, row.ring_count ?? 0);

/*
 * The presses already answered, per call: a
 * call first seen as answered counts as heard,
 * calls that are gone are forgotten.
 */
export function noteHeard(heard: ReadonlyMap<string, number>, rows: readonly WaiterRequest[]): Map<string, number> {
  const next = new Map<string, number>();

  for (const row of rows) {
    const known = heard.get(row.id);

    if (known !== undefined) next.set(row.id, known);
    else if (row.status === "acknowledged") next.set(row.id, pressesOf(row));
  }

  return next;
}

/*
 * The calls that sound the alarm, oldest
 * first: waiting with nobody on it, or
 * pressed again after someone said "on my way".
 */
export function alarmCalls(rows: readonly WaiterRequest[], heard: ReadonlyMap<string, number>): WaiterRequest[] {
  return rows
    .filter((row) => (row.status === "pending" && (row.ringing ?? true)) || (row.status === "acknowledged" && pressesOf(row) > (heard.get(row.id) ?? Number.POSITIVE_INFINITY)))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}
