import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * KITCHEN DISPLAY — shared API (branches,
 * stations, archive: POS gaps appendix §5;
 * change notices: W2 §5). Tickets: kds-tickets.ts
 * ==========================================
 */
export interface Branch {
  id: string;
  name: string;
}

export interface Station {
  id: string;
  branch_id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface AllergyWarning {
  value: string;
  severity: string | null;
}

export interface ArchiveRow {
  id?: string;
  line_id?: string;
  order_id?: string;
  daily_no?: number | string | null;
  order_type?: string | null;
  table_code?: string | null;
  station_id?: string | null;
  name?: string;
  quantity?: number | string;
  kitchen_status?: string;
  event?: string;
  at: string | null;
}

const client = () => getApiClient();

/*
 * A list from the server, whether it comes plain
 * or inside an object ({ items }, { data }…).
 */
export function asList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = ["items", "data", "rows", "tickets", "stations", "branches", "archive"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export const listBranches = async () => asList<Branch>((await client().get<unknown>("/organization/branches/accessible")).data);

export const listStations = async (branchId: string) =>
  asList<Station>((await client().get<unknown>("/pos/kitchen/stations", { params: { branch_id: branchId } })).data).filter((row) => row.is_active !== false);

const TIME_KEYS = ["created_at", "at", "snapshot_at", "archived_at", "kitchen_archived_at", "served_at", "ready_at", "sent_at"];

/*
 * Archive rows: the ticket fields may sit on the
 * row itself or inside a `snapshot`/`payload`.
 */
function normalizeArchive(raw: Record<string, unknown>): ArchiveRow {
  const nested = [raw.snapshot, raw.payload, raw.line].find((value) => value && typeof value === "object") as Record<string, unknown> | undefined;
  const row = { ...(nested ?? {}), ...raw } as Record<string, unknown>;
  const at = TIME_KEYS.map((key) => row[key]).find((value) => typeof value === "string") as string | undefined;
  const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? value : undefined);

  return {
    id: typeof row.id === "string" ? row.id : undefined,
    line_id: typeof row.line_id === "string" ? row.line_id : undefined,
    order_id: typeof row.order_id === "string" ? row.order_id : undefined,
    daily_no: text(row.daily_no) ?? null,
    order_type: typeof row.order_type === "string" ? row.order_type : null,
    table_code: typeof row.table_code === "string" ? row.table_code : null,
    station_id: typeof row.station_id === "string" ? row.station_id : null,
    name: typeof row.name === "string" ? row.name : typeof row.item_name === "string" ? row.item_name : undefined,
    quantity: text(row.quantity),
    kitchen_status: typeof row.kitchen_status === "string" ? row.kitchen_status : undefined,
    event: typeof row.event === "string" ? row.event : undefined,
    at: at ?? null,
  };
}

export const listArchive = async (branchId: string, from: string, to: string) => {
  const params: Record<string, string | number> = { branch_id: branchId, limit: 500 };

  if (from) params.from = from;
  if (to) params.to = to;

  return asList<Record<string, unknown>>((await client().get<unknown>("/pos/kitchen/tickets/archive", { params })).data).map(normalizeArchive);
};

/*
 * Age in whole seconds.
 */
export function secondsSince(at: string | null, now = Date.now()): number {
  if (!at) return 0;

  const time = new Date(at).getTime();

  return Number.isNaN(time) ? 0 : Math.max(0, Math.floor((now - time) / 1000));
}

/*
 * mm:ss, or h:mm:ss after an hour.
 */
export function clock(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const two = (value: number) => String(value).padStart(2, "0");

  return hours > 0 ? `${hours}:${two(minutes)}:${two(rest)}` : `${two(minutes)}:${two(rest)}`;
}

export const quantityText = (value: number | string | undefined) => {
  const number = Number(value ?? 1);

  return Number.isFinite(number) ? String(Number(number.toFixed(3))) : String(value);
};

/*
 * ==========================================
 * PER-DEVICE MEMORY
 * ==========================================
 */
export function readSaved(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function save(key: string, value: string): void {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // per-device convenience only
  }
}

export const BRANCH_KEY = "onsetway:kds:branch";
export const STATION_KEY = "onsetway:kds:station";
export const FILTER_KEY = "onsetway:kds:filter";

/*
 * ==========================================
 * KITCHEN CHANGE ACKNOWLEDGEMENTS (W2 §5)
 * ==========================================
 *
 * A void / options change / swap of a line the
 * kitchen already has → a notice the station
 * confirms. Not confirmed in time → escalated
 * (a manager is told).
 */
export type AckChange = "void" | "modifiers" | "swap";

export type AckStatus = "pending" | "escalated" | "acknowledged";

export interface KitchenAck {
  id: string;
  order_id: string;
  daily_no: number | string | null;
  table_code: string | null;
  line_name: string;
  change_type: AckChange | string;
  summary: string;
  status: AckStatus | string;
  seconds_waiting: number;
  created_at: string | null;
  escalated_at: string | null;
}

export interface AckSnapshot {
  items: KitchenAck[];
  escalateAfter: number;
}

const DEFAULT_ESCALATE_S = 120;

export function normalizeAck(raw: Record<string, unknown>): KitchenAck {
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const seconds = Number(raw.seconds_waiting);

  return {
    id: text(raw.id),
    order_id: text(raw.order_id),
    daily_no: typeof raw.daily_no === "number" || typeof raw.daily_no === "string" ? raw.daily_no : null,
    table_code: typeof raw.table_code === "string" ? raw.table_code : null,
    line_name: text(raw.line_name),
    change_type: text(raw.change_type) || "void",
    summary: text(raw.summary),
    status: text(raw.status) || "pending",
    seconds_waiting: Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0,
    created_at: typeof raw.created_at === "string" ? raw.created_at : null,
    escalated_at: typeof raw.escalated_at === "string" ? raw.escalated_at : null,
  };
}

export function acksFrom(data: unknown): AckSnapshot {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const after = Number(box.escalate_after_seconds);

  return {
    items: asList<Record<string, unknown>>(data).map(normalizeAck).filter((row) => row.id),
    escalateAfter: Number.isFinite(after) && after > 0 ? after : DEFAULT_ESCALATE_S,
  };
}

export function ackParams(branchId: string, stationId: string): Record<string, string> {
  const params: Record<string, string> = { branch_id: branchId, status: "open", limit: "100" };

  if (stationId) params.station_id = stationId;

  return params;
}

export const listAcks = async (branchId: string, stationId: string) => acksFrom((await client().get<unknown>("/pos/kitchen/acks", { params: ackParams(branchId, stationId) })).data);

export const acknowledgeAck = async (id: string) => (await client().post<unknown>(`/pos/kitchen/acks/${id}/actions/acknowledge`)).data;

export const acknowledgeAcks = async (ids: string[]) => (await client().post<{ acknowledged?: string[]; skipped?: unknown[] }>("/pos/kitchen/acks/actions/acknowledge", { ids })).data;

/*
 * Still waiting for the kitchen: escalated
 * first, then the longest waiting.
 */
export function openAcks(items: readonly KitchenAck[]): KitchenAck[] {
  return items
    .filter((row) => row.status === "pending" || row.status === "escalated")
    .sort((a, b) => (a.status === b.status ? b.seconds_waiting - a.seconds_waiting : a.status === "escalated" ? -1 : 1));
}

/*
 * Seconds waiting now: the server's count at
 * the snapshot + the time since.
 */
export function ackWaiting(ack: Pick<KitchenAck, "seconds_waiting">, snapshotAt: number, now = Date.now()): number {
  return ack.seconds_waiting + Math.max(0, Math.floor((now - snapshotAt) / 1000));
}

/*
 * Escalated by the server, or already past the
 * wait the branch allows.
 */
export const isEscalated = (ack: Pick<KitchenAck, "status">, waiting: number, escalateAfter: number) => ack.status === "escalated" || waiting >= escalateAfter;

/*
 * New notices since the last snapshot (for
 * the chime). The first snapshot rings nothing.
 */
export function newAckIds(previous: ReadonlySet<string> | null, items: readonly KitchenAck[]): string[] {
  if (!previous) return [];

  return openAcks(items)
    .map((row) => row.id)
    .filter((id) => !previous.has(id));
}
