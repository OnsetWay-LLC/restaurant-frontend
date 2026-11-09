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
}

export interface QrDraft {
  id: string;
  table_id: string;
  table_code?: string;
  status: string;
  note: string | null;
  submitted_at?: string;
  items: { id: string; item_name?: string; item_id: string; quantity: number | string; notes: string | null; modifiers?: unknown[] }[];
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
