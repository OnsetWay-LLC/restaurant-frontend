import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * KITCHEN DISPLAY — API
 * (POS contract part 2 §5.3, §5.4, §9;
 * POS gaps appendix §5)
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

export type KitchenStatus = "pending" | "sent" | "ready" | "served";

export type OrderType = "dine_in" | "takeaway" | "delivery" | "drive_thru" | "kiosk" | "qr_order";

/*
 * One line on the kitchen screen. `status` is
 * not in the ticket shape of §5.3; when the
 * server sends it, a voided line shows struck.
 */
export interface Ticket {
  line_id: string;
  order_id: string;
  daily_no: number | string | null;
  order_type: OrderType | string | null;
  table_code: string | null;
  station_id: string | null;
  send_batch: number | null;
  name: string;
  quantity: number | string;
  course: number | string | null;
  notes: string | null;
  kitchen_status: KitchenStatus;
  sent_at: string | null;
  ready_at: string | null;
  modifiers: string[];
  status?: "active" | "removed" | "voided";

  /*
   * W2 §6: held back — not to cook yet. Fires
   * at fire_at (null = by hand); a failed timed
   * fire leaves fire_error.
   */
  held?: boolean;
  fire_at?: string | null;
  fire_error?: string | null;

  /*
   * W6 §4: the customer's allergies (most
   * serious first).
   */
  has_allergy_warning?: boolean;
  allergy_warnings?: AllergyWarning[];
}

export interface AllergyWarning {
  value: string;
  severity: string | null;
}

/*
 * "active" = the server default (sent + ready).
 */
export type StatusFilter = "active" | "sent" | "ready";

export interface TicketQuery {
  branchId: string;
  stationId: string;
  status: StatusFilter;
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

/*
 * The ticket fields, tolerant of missing ones.
 */
function allergyList(value: unknown): AllergyWarning[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (typeof entry === "string") return entry.trim() ? [{ value: entry.trim(), severity: null }] : [];

    const box = (entry ?? {}) as Record<string, unknown>;
    const text = typeof box.value === "string" ? box.value.trim() : "";

    return text ? [{ value: text, severity: typeof box.severity === "string" ? box.severity : null }] : [];
  });
}

/*
 * Modifiers may come as names or as objects.
 */
function modifierNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (typeof entry === "string") return [entry];

    const box = (entry ?? {}) as Record<string, unknown>;
    const name = box.name ?? box.option_name;

    return typeof name === "string" ? [name] : [];
  });
}

export function normalizeTicket(raw: Partial<Ticket>): Ticket {
  return {
    line_id: String(raw.line_id ?? ""),
    order_id: String(raw.order_id ?? ""),
    daily_no: raw.daily_no ?? null,
    order_type: raw.order_type ?? null,
    table_code: raw.table_code ?? null,
    station_id: raw.station_id ?? null,
    send_batch: raw.send_batch ?? null,
    name: raw.name ?? "",
    quantity: raw.quantity ?? 1,
    course: raw.course ?? null,
    notes: raw.notes ?? null,
    kitchen_status: raw.kitchen_status ?? "sent",
    sent_at: raw.sent_at ?? null,
    ready_at: raw.ready_at ?? null,
    modifiers: modifierNames(raw.modifiers),
    status: raw.status,
    held: raw.held === true,
    fire_at: typeof raw.fire_at === "string" ? raw.fire_at : null,
    fire_error: typeof raw.fire_error === "string" && raw.fire_error ? raw.fire_error : null,
    has_allergy_warning: raw.has_allergy_warning === true,
    allergy_warnings: allergyList(raw.allergy_warnings),
  };
}

export const ticketsFrom = (data: unknown) => asList<Partial<Ticket>>(data).map(normalizeTicket).filter((row) => row.line_id);

export function ticketParams(query: TicketQuery): Record<string, string> {
  const params: Record<string, string> = { branch_id: query.branchId };

  if (query.stationId) params.station_id = query.stationId;
  if (query.status !== "active") params.status = query.status;

  return params;
}

export const listBranches = async () => asList<Branch>((await client().get<unknown>("/organization/branches/accessible")).data);

export const listStations = async (branchId: string) =>
  asList<Station>((await client().get<unknown>("/pos/kitchen/stations", { params: { branch_id: branchId } })).data).filter((row) => row.is_active !== false);

export const listTickets = async (query: TicketQuery) => ticketsFrom((await client().get<unknown>("/pos/kitchen/tickets", { params: ticketParams(query) })).data);

export const markLine = async (lineId: string, step: "ready" | "served") =>
  (await client().post<{ line_id: string; kitchen_status: KitchenStatus }>(`/pos/kitchen/lines/${lineId}/actions/${step}`)).data;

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
 * ==========================================
 * TICKETS — lines grouped by order
 * ==========================================
 */
export interface OrderTicket {
  orderId: string;
  dailyNo: number | string | null;
  orderType: string | null;
  tableCode: string | null;
  firstSentAt: string | null;
  lines: Ticket[];

  /*
   * W6 §4: the customer's allergies, from any
   * of the order's lines (no duplicates).
   */
  allergyWarnings: AllergyWarning[];
}

const isVoided = (line: Ticket) => line.status === "voided";

export const isHeldLine = (line: Pick<Ticket, "held" | "kitchen_status">) => line.held === true && line.kitchen_status !== "ready" && line.kitchen_status !== "served";

export const liveLines = (lines: readonly Ticket[]) => lines.filter((line) => !isVoided(line));

/*
 * Lines the kitchen works on now (not voided,
 * not held).
 */
export const workLines = (lines: readonly Ticket[]) => liveLines(lines).filter((line) => !isHeldLine(line));

export function groupByOrder(rows: readonly Ticket[]): OrderTicket[] {
  const groups = new Map<string, OrderTicket>();

  for (const row of rows) {
    const group = groups.get(row.order_id) ?? {
      orderId: row.order_id,
      dailyNo: row.daily_no,
      orderType: row.order_type,
      tableCode: row.table_code,
      firstSentAt: row.sent_at,
      lines: [],
      allergyWarnings: [],
    };

    if (row.sent_at && (!group.firstSentAt || row.sent_at < group.firstSentAt)) group.firstSentAt = row.sent_at;
    group.lines.push(row);

    for (const warning of row.allergy_warnings ?? []) {
      if (!group.allergyWarnings.some((known) => known.value.toLowerCase() === warning.value.toLowerCase())) group.allergyWarnings.push(warning);
    }

    groups.set(row.order_id, group);
  }

  /*
   * Oldest first; orders with only held lines
   * (nothing sent yet) at the end.
   */
  return [...groups.values()].sort((a, b) => {
    if (!a.firstSentAt || !b.firstSentAt) return a.firstSentAt ? -1 : b.firstSentAt ? 1 : 0;

    return a.firstSentAt.localeCompare(b.firstSentAt);
  });
}

/*
 * Waiting since: the oldest line still being
 * made; when everything is ready, the first send.
 */
export function waitingSince(ticket: OrderTicket): string | null {
  const cooking = workLines(ticket.lines).filter((line) => line.kitchen_status === "sent" && line.sent_at);

  return cooking.reduce<string | null>((oldest, line) => (!oldest || line.sent_at! < oldest ? line.sent_at : oldest), null) ?? ticket.firstSentAt;
}

export const allReady = (ticket: OrderTicket) => {
  const lines = workLines(ticket.lines);

  return lines.length > 0 && lines.every((line) => line.kitchen_status !== "sent");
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

/*
 * Kitchen pace (no server setting for it yet):
 * amber from 8 minutes, red from 15.
 */
export const WARN_AFTER_S = 8 * 60;
export const LATE_AFTER_S = 15 * 60;

export type Pace = "ok" | "warn" | "late";

export function paceOf(seconds: number): Pace {
  if (seconds >= LATE_AFTER_S) return "late";
  if (seconds >= WARN_AFTER_S) return "warn";

  return "ok";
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
 * HELD LINES (W2 §6)
 * ==========================================
 *
 * GET /pos/kitchen/held: lines held back with
 * fire_at / seconds_left / fire_error. They
 * join their order's ticket as "not yet".
 */
export const listHeld = async (branchId: string) =>
  asList<Partial<Ticket> & { id?: string }>((await client().get<unknown>("/pos/kitchen/held", { params: { branch_id: branchId } })).data)
    .map((raw) => normalizeTicket({ ...raw, line_id: raw.line_id ?? raw.id, held: true, kitchen_status: "pending" }))
    .filter((row) => row.line_id && row.order_id);

/*
 * The live tickets + the held lines of this
 * station (a line the feed already has wins).
 */
export function withHeld(rows: readonly Ticket[], held: readonly Ticket[], stationId: string): Ticket[] {
  const known = new Set(rows.map((row) => row.line_id));
  const extra = held.filter((row) => !known.has(row.line_id) && (!stationId || !row.station_id || row.station_id === stationId));

  return [...rows, ...extra];
}

export type HoldView = { kind: "manual" } | { kind: "timed"; secondsLeft: number; at: string } | { kind: "due" } | { kind: "error"; message: string };

export function holdView(line: Pick<Ticket, "fire_at" | "fire_error">, now = Date.now()): HoldView {
  if (line.fire_error) return { kind: "error", message: line.fire_error };
  if (!line.fire_at) return { kind: "manual" };

  const at = new Date(line.fire_at).getTime();

  if (Number.isNaN(at)) return { kind: "manual" };

  const secondsLeft = Math.ceil((at - now) / 1000);

  return secondsLeft > 0 ? { kind: "timed", secondsLeft, at: line.fire_at } : { kind: "due" };
}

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
