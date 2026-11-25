import {
  getApiClient,
} from "@onsetway/api-client";

import {
  asList,
  type AllergyWarning,
} from "./kds-api";

/*
 * ==========================================
 * KITCHEN DISPLAY — K1 (/api/v1/kds/*)
 * ==========================================
 *
 * A ticket = one order × one station × one
 * send. Each item moves on its own:
 * queued → cooking → ready → bumped (or
 * void_requested → voided). Later courses stay
 * held (only counted) until fired.
 *
 * Every action carries a client_generated_id:
 * a repeat is accepted quietly (200).
 */
export type ItemStatus = "queued" | "cooking" | "ready" | "bumped" | "void_requested" | "voided";

export type TimerLevel = "green" | "yellow" | "red";

export type Priority = 0 | 1 | 2;

export interface KdsItem {
  id: string;
  line_id: string;
  name: string;
  quantity: number | string;
  course: number | null;
  status: ItemStatus;
  fire_status: string | null;
  notes: string | null;
  modifiers: string[];
  started_at: string | null;
  ready_at: string | null;
  bumped_at: string | null;
  recall_count: number;
  void_origin: string | null;
  void_reason: string | null;
  recallable_until: string | null;

  /*
   * Asked from the backend (2026-11-17): the
   * menu item and its recipe, to open the
   * recipe from the ticket. Missing = found
   * by name.
   */
  menu_item_id?: string | null;
  recipe_id?: string | null;
}

export interface KdsTicket {
  id: string;
  order_id: string;
  daily_no: number | string | null;
  order_type: string | null;
  table_code: string | null;
  station_id: string | null;
  station_name: string | null;
  priority: Priority;
  is_rush_ticket: boolean;
  status: string;
  fired_at: string | null;
  target_prep_seconds: number;
  elapsed_seconds: number;
  percent: number;
  timer_level: TimerLevel;
  station_rush_mode: boolean;
  held_items: number;
  has_allergy_warning: boolean;
  allergy_warnings: AllergyWarning[];
  items: KdsItem[];
}

export interface TicketSnapshot {
  items: KdsTicket[];

  /*
   * Server clock minus this device's, in ms —
   * keeps the local timers honest.
   */
  offsetMs: number;
}

const ITEM_STATUSES: readonly ItemStatus[] = ["queued", "cooking", "ready", "bumped", "void_requested", "voided"];

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

const number = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : fallback;
};

function modifierNames(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (typeof entry === "string") return entry.trim() ? [entry] : [];

    const box = (entry ?? {}) as Record<string, unknown>;
    const name = text(box.name) ?? text(box.option_name) ?? text(box.label);

    return name ? [name] : [];
  });
}

function allergyList(value: unknown): AllergyWarning[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((entry) => {
    if (typeof entry === "string") return entry.trim() ? [{ value: entry.trim(), severity: null }] : [];

    const box = (entry ?? {}) as Record<string, unknown>;
    const value = text(box.value) ?? text(box.name);

    return value ? [{ value: value.trim(), severity: text(box.severity) }] : [];
  });
}

export function normalizeItem(raw: Record<string, unknown>): KdsItem {
  const status = text(raw.status) as ItemStatus | null;
  const course = raw.course === null || raw.course === undefined || raw.course === "" ? null : number(raw.course, NaN);

  return {
    id: String(raw.id ?? ""),
    line_id: String(raw.line_id ?? ""),
    name: text(raw.name) ?? "",
    quantity: typeof raw.quantity === "number" || typeof raw.quantity === "string" ? raw.quantity : 1,
    course: course === null || Number.isNaN(course) ? null : course,
    status: status && ITEM_STATUSES.includes(status) ? status : "queued",
    fire_status: text(raw.fire_status),
    notes: text(raw.notes),
    modifiers: modifierNames(raw.modifiers),
    started_at: text(raw.started_at),
    ready_at: text(raw.ready_at),
    bumped_at: text(raw.bumped_at),
    recall_count: number(raw.recall_count),
    void_origin: text(raw.void_origin),
    void_reason: text(raw.void_reason),
    recallable_until: text(raw.recallable_until),
    menu_item_id: text(raw.menu_item_id),
    recipe_id: text(raw.recipe_id),
  };
}

export function normalizeTicket(raw: Record<string, unknown>): KdsTicket {
  const level = text(raw.timer_level);
  const priority = number(raw.priority);

  return {
    id: String(raw.id ?? ""),
    order_id: String(raw.order_id ?? ""),
    daily_no: typeof raw.daily_no === "number" || typeof raw.daily_no === "string" ? raw.daily_no : null,
    order_type: text(raw.order_type),
    table_code: text(raw.table_code),
    station_id: text(raw.station_id),
    station_name: text(raw.station_name),
    priority: priority >= 2 ? 2 : priority >= 1 ? 1 : 0,
    is_rush_ticket: raw.is_rush_ticket === true,
    status: text(raw.status) ?? "open",
    fired_at: text(raw.fired_at),
    target_prep_seconds: number(raw.target_prep_seconds),
    elapsed_seconds: number(raw.elapsed_seconds),
    percent: number(raw.percent),
    timer_level: level === "yellow" || level === "red" ? level : "green",
    station_rush_mode: raw.station_rush_mode === true,
    held_items: number(raw.held_items),
    has_allergy_warning: raw.has_allergy_warning === true,
    allergy_warnings: allergyList(raw.allergy_warnings),
    items: Array.isArray(raw.items) ? (raw.items as Record<string, unknown>[]).map(normalizeItem).filter((item) => item.id) : [],
  };
}

export function snapshotFrom(data: unknown, now = Date.now()): TicketSnapshot {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const serverTime = typeof box.server_time === "string" ? Date.parse(box.server_time) : NaN;

  return {
    items: asList<Record<string, unknown>>(data).map(normalizeTicket).filter((row) => row.id),
    offsetMs: Number.isNaN(serverTime) ? 0 : serverTime - now,
  };
}

/*
 * ------------------------------------------
 * Timers — counted here every second from
 * fired_at (no call to the server).
 * ------------------------------------------
 */
export interface Thresholds {
  warnPct: number;
  criticalPct: number;
}

export const DEFAULT_THRESHOLDS: Thresholds = { warnPct: 70, criticalPct: 100 };

export function elapsedOf(ticket: Pick<KdsTicket, "fired_at" | "elapsed_seconds">, now: number, offsetMs = 0): number {
  if (!ticket.fired_at) return Math.max(0, Math.floor(ticket.elapsed_seconds));

  const fired = Date.parse(ticket.fired_at);

  return Number.isNaN(fired) ? Math.max(0, Math.floor(ticket.elapsed_seconds)) : Math.max(0, Math.floor((now + offsetMs - fired) / 1000));
}

export function levelOf(elapsed: number, target: number, thresholds: Thresholds = DEFAULT_THRESHOLDS): { percent: number; level: TimerLevel } {
  if (target <= 0) return { percent: 0, level: "green" };

  const percent = Math.floor((elapsed / target) * 100);
  const level: TimerLevel = percent >= thresholds.criticalPct ? "red" : percent >= thresholds.warnPct ? "yellow" : "green";

  return { percent, level };
}

/*
 * Rush first, then the oldest (as the server
 * sends them; kept after local changes).
 */
export function sortTickets(rows: readonly KdsTicket[]): KdsTicket[] {
  return [...rows].sort((a, b) => b.priority - a.priority || (a.fired_at ?? "").localeCompare(b.fired_at ?? ""));
}

/*
 * The live board shows open work only: a
 * ticket whose items are all bumped or voided
 * is done.
 */
export const isOpenItem = (item: Pick<KdsItem, "status">) => item.status !== "bumped" && item.status !== "voided";

export const isDoneTicket = (ticket: Pick<KdsTicket, "items" | "status">) => ticket.status === "closed" || !ticket.items.some(isOpenItem);

export type BoardFilter = "active" | "sent" | "ready";

export function filterTickets(rows: readonly KdsTicket[], filter: BoardFilter): KdsTicket[] {
  const open = rows.filter((row) => !isDoneTicket(row));

  if (filter === "sent") return open.filter((row) => row.items.some((item) => item.status === "queued" || item.status === "cooking"));
  if (filter === "ready") return open.filter((row) => row.items.some((item) => item.status === "ready"));

  return open;
}

/*
 * What one item can do now. Recall is offered
 * on a bumped / ready item; after the window it
 * needs the head chef (kds.ticket.recall).
 */
export type ItemAction = "start" | "ready" | "bump" | "recall" | "void-request" | "void-confirm" | "void-reject";

export function itemActions(item: Pick<KdsItem, "status" | "recallable_until">, now: number, can: { recallLate: boolean; voidConfirm: boolean }): ItemAction[] {
  switch (item.status) {
    case "queued":
      return ["start"];
    case "cooking":
      return ["ready", "void-request"];
    case "ready":
      return ["bump"];
    case "bumped":
      return withinRecall(item, now) || can.recallLate ? ["recall"] : [];
    case "void_requested":
      return can.voidConfirm ? ["void-confirm", "void-reject"] : [];
    default:
      return [];
  }
}

export function withinRecall(item: Pick<KdsItem, "recallable_until">, now: number): boolean {
  if (!item.recallable_until) return false;

  const until = Date.parse(item.recallable_until);

  return !Number.isNaN(until) && until > now;
}

/*
 * Stations that just went into rush (for the
 * alert sound). The first look rings nothing.
 */
export function newRushStations(previous: ReadonlySet<string> | null, rows: readonly KdsTicket[]): string[] {
  const now = new Set(rows.filter((row) => row.station_rush_mode && row.station_id).map((row) => row.station_id!));

  if (!previous) return [];

  return [...now].filter((id) => !previous.has(id));
}

export const rushStations = (rows: readonly KdsTicket[]) => new Set(rows.filter((row) => row.station_rush_mode && row.station_id).map((row) => row.station_id!));

/*
 * Put one item's new state into the snapshot
 * right away (the stream confirms it).
 */
export function patchItem(rows: readonly KdsTicket[], ticketId: string, item: KdsItem, ticketClosed: boolean): KdsTicket[] {
  return rows.flatMap((row) => {
    if (row.id !== ticketId) return [row];
    if (ticketClosed) return [];

    return [{ ...row, items: row.items.map((current) => (current.id === item.id ? item : current)) }];
  });
}

export function replaceTicket(rows: readonly KdsTicket[], ticket: KdsTicket): KdsTicket[] {
  return sortTickets(rows.map((row) => (row.id === ticket.id ? ticket : row)));
}

/*
 * 8–64 characters (contract): a UUID.
 */
export function actionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();

  return `kds-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/*
 * ------------------------------------------
 * Settings
 * ------------------------------------------
 */
export interface KdsSettings {
  default_target_prep_seconds: number;
  warn_pct: number;
  critical_pct: number;
  rush_threshold: number;
  rush_exit_pct: number;
  recall_window_seconds: number;
  course_auto_hold: boolean;
  auto_fire_delay_seconds: number;
}

export const DEFAULT_SETTINGS: KdsSettings = {
  default_target_prep_seconds: 600,
  warn_pct: 70,
  critical_pct: 100,
  rush_threshold: 12,
  rush_exit_pct: 70,
  recall_window_seconds: 60,
  course_auto_hold: true,
  auto_fire_delay_seconds: 0,
};

export function settingsFrom(data: unknown): KdsSettings {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const pick = (key: keyof KdsSettings) => number(box[key], DEFAULT_SETTINGS[key] as number);

  return {
    default_target_prep_seconds: pick("default_target_prep_seconds"),
    warn_pct: pick("warn_pct"),
    critical_pct: pick("critical_pct"),
    rush_threshold: pick("rush_threshold"),
    rush_exit_pct: pick("rush_exit_pct"),
    recall_window_seconds: pick("recall_window_seconds"),
    course_auto_hold: typeof box.course_auto_hold === "boolean" ? box.course_auto_hold : DEFAULT_SETTINGS.course_auto_hold,
    auto_fire_delay_seconds: pick("auto_fire_delay_seconds"),
  };
}

/*
 * The thresholds must climb: warn below
 * critical (KDS_THRESHOLDS_INVALID otherwise).
 */
export function settingsProblems(values: KdsSettings): Partial<Record<keyof KdsSettings, "range" | "order">> {
  const problems: Partial<Record<keyof KdsSettings, "range" | "order">> = {};
  const whole = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

  if (!whole(values.default_target_prep_seconds, 30, 14_400)) problems.default_target_prep_seconds = "range";
  if (!whole(values.warn_pct, 1, 500)) problems.warn_pct = "range";
  if (!whole(values.critical_pct, 1, 1000)) problems.critical_pct = "range";
  if (!problems.warn_pct && !problems.critical_pct && values.warn_pct >= values.critical_pct) problems.critical_pct = "order";
  if (!whole(values.rush_threshold, 1, 500)) problems.rush_threshold = "range";
  if (!whole(values.rush_exit_pct, 1, 100)) problems.rush_exit_pct = "range";
  if (!whole(values.recall_window_seconds, 0, 3600)) problems.recall_window_seconds = "range";
  if (!whole(values.auto_fire_delay_seconds, 0, 3600)) problems.auto_fire_delay_seconds = "range";

  return problems;
}

export interface StationSettings {
  station_id: string;
  name: string;
  target_prep_seconds: number | null;
  warn_pct: number | null;
  critical_pct: number | null;
  rush_threshold: number | null;
  printer_id: string | null;
  fallback_printer_id: string | null;
  rush_mode: boolean;
  effective: { target_prep_seconds: number; warn_pct: number; critical_pct: number; rush_threshold: number };
}

const nullableNumber = (value: unknown): number | null => (value === null || value === undefined || value === "" ? null : Number.isFinite(Number(value)) ? Number(value) : null);

export function stationSettingsFrom(data: unknown, defaults: KdsSettings = DEFAULT_SETTINGS): StationSettings[] {
  return asList<Record<string, unknown>>(data).flatMap((raw) => {
    const station = (raw.station && typeof raw.station === "object" ? raw.station : {}) as Record<string, unknown>;
    const own = (raw.settings && typeof raw.settings === "object" ? raw.settings : raw) as Record<string, unknown>;
    const eff = (raw.effective && typeof raw.effective === "object" ? raw.effective : {}) as Record<string, unknown>;
    const id = text(raw.station_id) ?? text(raw.id) ?? text(station.id);

    if (!id) return [];

    return [
      {
        station_id: id,
        name: text(raw.station_name) ?? text(raw.name) ?? text(station.name) ?? "",
        target_prep_seconds: nullableNumber(own.target_prep_seconds),
        warn_pct: nullableNumber(own.warn_pct),
        critical_pct: nullableNumber(own.critical_pct),
        rush_threshold: nullableNumber(own.rush_threshold),
        printer_id: text(own.printer_id),
        fallback_printer_id: text(own.fallback_printer_id),
        rush_mode: raw.rush_mode === true || raw.station_rush_mode === true || raw.manual_rush === true,
        effective: {
          target_prep_seconds: number(eff.target_prep_seconds ?? raw.effective_target_prep_seconds, defaults.default_target_prep_seconds),
          warn_pct: number(eff.warn_pct ?? raw.effective_warn_pct, defaults.warn_pct),
          critical_pct: number(eff.critical_pct ?? raw.effective_critical_pct, defaults.critical_pct),
          rush_threshold: number(eff.rush_threshold ?? raw.effective_rush_threshold, defaults.rush_threshold),
        },
      },
    ];
  });
}

/*
 * The thresholds a station's timers use.
 */
export function thresholdsFor(stationId: string | null, stations: readonly StationSettings[] | null, settings: KdsSettings | null): Thresholds {
  const row = stationId ? stations?.find((station) => station.station_id === stationId) : undefined;

  if (row) return { warnPct: row.effective.warn_pct, criticalPct: row.effective.critical_pct };
  if (settings) return { warnPct: settings.warn_pct, criticalPct: settings.critical_pct };

  return DEFAULT_THRESHOLDS;
}

/*
 * ------------------------------------------
 * Overview, printers, print jobs, courses
 * ------------------------------------------
 */
export interface StationLoad {
  station_id: string;
  name: string;
  active_tickets: number;
  overdue_tickets: number;
  load_ratio: number;
  rush_mode: boolean;
}

export interface Suggestion {
  key: string;
  from: string | null;
  to: string | null;
  message: string | null;
  count: number | null;
}

export function overviewFrom(data: unknown): { stations: StationLoad[]; suggestions: Suggestion[] } {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const stations = asList<Record<string, unknown>>(box.stations ?? data).flatMap((raw) => {
    const id = text(raw.station_id) ?? text(raw.id);

    return id
      ? [
          {
            station_id: id,
            name: text(raw.station_name) ?? text(raw.name) ?? "",
            active_tickets: number(raw.active_tickets),
            overdue_tickets: number(raw.overdue_tickets),
            load_ratio: number(raw.load_ratio),
            rush_mode: raw.rush_mode === true || raw.station_rush_mode === true,
          },
        ]
      : [];
  });
  const suggestions = (Array.isArray(box.suggestions) ? box.suggestions : []).map((entry, index) => {
    if (typeof entry === "string") return { key: `s${index}`, from: null, to: null, message: entry, count: null };

    const raw = (entry ?? {}) as Record<string, unknown>;

    return {
      key: `s${index}`,
      from: text(raw.from_station_name) ?? text(raw.from_station) ?? text(raw.from),
      to: text(raw.to_station_name) ?? text(raw.to_station) ?? text(raw.to),
      message: text(raw.message) ?? text(raw.text),
      count: raw.tickets === undefined && raw.count === undefined ? null : number(raw.tickets ?? raw.count),
    };
  });

  return { stations, suggestions };
}

export interface Printer {
  id: string;
  name: string;
  provider_key: string;
  address: string | null;
  device_id: string | null;
  is_active: boolean;
}

export const printersFrom = (data: unknown): Printer[] =>
  asList<Record<string, unknown>>(data).flatMap((raw) => {
    const id = text(raw.id);

    return id
      ? [{ id, name: text(raw.name) ?? "", provider_key: text(raw.provider_key) ?? "mock", address: text(raw.address), device_id: text(raw.device_id), is_active: raw.is_active !== false }]
      : [];
  });

export type PrintStatus = "queued" | "printed" | "failed" | "rerouted";

export interface PrintJob {
  id: string;
  ticket_id: string | null;
  daily_no: number | string | null;
  station_name: string | null;
  printer_id: string | null;
  status: PrintStatus | string;
  attempts: number;
  created_at: string | null;
  is_reprint: boolean;
}

export const printJobsFrom = (data: unknown): PrintJob[] =>
  asList<Record<string, unknown>>(data).flatMap((raw) => {
    const id = text(raw.id);

    return id
      ? [
          {
            id,
            ticket_id: text(raw.ticket_id),
            daily_no: typeof raw.daily_no === "number" || typeof raw.daily_no === "string" ? raw.daily_no : null,
            station_name: text(raw.station_name),
            printer_id: text(raw.printer_id),
            status: text(raw.status) ?? "queued",
            attempts: number(raw.attempts ?? raw.attempt_count),
            created_at: text(raw.created_at),
            is_reprint: Boolean(raw.parent_job_id),
          },
        ]
      : [];
  });

export interface CourseState {
  course: number;
  status: string;
  items: number;
}

export function coursesFrom(data: unknown): CourseState[] {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

  return asList<Record<string, unknown>>(Array.isArray(box.courses) ? box.courses : data)
    .flatMap((raw) => {
      const course = Number(raw.course ?? raw.course_no);

      if (!Number.isFinite(course)) return [];

      const status = text(raw.status) ?? text(raw.fire_status) ?? (raw.fired === true || raw.fired_at ? "fired" : "held");

      return [{ course, status, items: number(raw.items_count ?? raw.item_count ?? (Array.isArray(raw.items) ? raw.items.length : 0)) }];
    })
    .sort((a, b) => a.course - b.course);
}

export interface KdsEvent {
  id: string;
  action: string;
  item_name: string | null;
  actor_name: string | null;
  at: string | null;
}

export const eventsFrom = (data: unknown): KdsEvent[] =>
  asList<Record<string, unknown>>(data).map((raw, index) => ({
    id: text(raw.id) ?? `e${index}`,
    action: text(raw.action) ?? text(raw.event_type) ?? text(raw.event) ?? "other",
    item_name: text(raw.item_name) ?? text(raw.name),
    actor_name: text(raw.actor_name) ?? text(raw.user_name),
    at: text(raw.created_at) ?? text(raw.at),
  }));

/*
 * ------------------------------------------
 * Requests
 * ------------------------------------------
 */
const client = () => getApiClient();

export interface KdsQuery {
  branchId: string;
  stationId: string;
}

export function kdsParams(query: KdsQuery): Record<string, string> {
  const params: Record<string, string> = { branch_id: query.branchId };

  if (query.stationId) params.station_id = query.stationId;

  return params;
}

export const listKdsTickets = async (query: KdsQuery) => snapshotFrom((await client().get<unknown>("/kds/tickets", { params: kdsParams(query) })).data);

export interface ItemResult {
  item: KdsItem;
  ticketId: string;
  ticketClosed: boolean;
  posActionRequired: boolean;
}

function itemResult(data: unknown, fallbackTicket: string): ItemResult {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

  return {
    item: normalizeItem((box.item ?? {}) as Record<string, unknown>),
    ticketId: text(box.ticket_id) ?? fallbackTicket,
    ticketClosed: box.ticket_closed === true,
    posActionRequired: box.pos_action_required === true,
  };
}

export async function itemAction(ticketId: string, itemId: string, action: ItemAction, body: Record<string, unknown> = {}): Promise<ItemResult> {
  const { data } = await client().post<unknown>(`/kds/items/${itemId}/${action}`, { ...body, client_generated_id: actionId() });

  return itemResult(data, ticketId);
}

export const setPriority = async (ticketId: string, priority: Priority) => normalizeTicket((await client().post<Record<string, unknown>>(`/kds/tickets/${ticketId}/priority`, { priority })).data);

export const moveTicket = async (ticketId: string, stationId: string) => normalizeTicket((await client().post<Record<string, unknown>>(`/kds/tickets/${ticketId}/move`, { station_id: stationId })).data);

export const reprintTicket = async (ticketId: string, printerId?: string) => (await client().post<unknown>(`/kds/tickets/${ticketId}/reprint`, printerId ? { printer_id: printerId } : {})).data;

export type Report86Reason = "out_of_stock" | "ingredient_missing" | "equipment_failure" | "quality_issue" | "other";

export const REPORT_86_REASONS: readonly Report86Reason[] = ["out_of_stock", "ingredient_missing", "equipment_failure", "quality_issue", "other"];

export type WasteReason = "spoiled" | "burnt" | "dropped" | "wrong_prep" | "customer_return" | "other";

export const WASTE_REASONS: readonly WasteReason[] = ["spoiled", "burnt", "dropped", "wrong_prep", "customer_return", "other"];

export const report86 = async (itemId: string, body: { reason_code: Report86Reason; note?: string }) =>
  (await client().post<{ menu_item_id: string; already_reported: boolean }>(`/kds/items/${itemId}/report-86`, body)).data;

export const reportWaste = async (itemId: string, body: { reason_code: WasteReason; qty?: number; note?: string }) =>
  (await client().post<{ action_id: string; after_prep: boolean; downstream_status: string }>(`/kds/items/${itemId}/report-waste`, body)).data;

export const listEvents = async (branchId: string, ticketId: string) => eventsFrom((await client().get<unknown>("/kds/events", { params: { branch_id: branchId, ticket_id: ticketId, limit: 100 } })).data);

export const listCourses = async (orderId: string) => coursesFrom((await client().get<unknown>(`/kds/orders/${orderId}/courses`)).data);

export const fireCourse = async (orderId: string, course: number) =>
  (await client().post<{ course: number; already_fired: boolean; early_fire?: boolean }>(`/kds/orders/${orderId}/courses/${course}/fire`, {})).data;

export const holdCourse = async (orderId: string, course: number) => (await client().post<unknown>(`/kds/orders/${orderId}/courses/${course}/hold`, {})).data;

export const getOverview = async (branchId: string) => overviewFrom((await client().get<unknown>("/kds/overview", { params: { branch_id: branchId } })).data);

export const setStationRush = async (stationId: string, active: boolean) => (await client().post<unknown>(`/kds/stations/${stationId}/rush`, { active })).data;

export const getSettings = async (branchId: string) => settingsFrom((await client().get<unknown>("/kds/settings", { params: { branch_id: branchId } })).data);

export const saveSettings = async (branchId: string, values: KdsSettings) => settingsFrom((await client().put<unknown>("/kds/settings", { branch_id: branchId, ...values })).data);

export const listStationSettings = async (branchId: string, defaults?: KdsSettings) =>
  stationSettingsFrom((await client().get<unknown>("/kds/station-settings", { params: { branch_id: branchId } })).data, defaults);

export interface StationSettingsBody {
  target_prep_seconds: number | null;
  warn_pct: number | null;
  critical_pct: number | null;
  rush_threshold: number | null;
  printer_id: string | null;
  fallback_printer_id: string | null;
}

export const saveStationSettings = async (stationId: string, body: StationSettingsBody) => (await client().put<unknown>(`/kds/stations/${stationId}/settings`, body)).data;

export const listPrinters = async (branchId: string) => printersFrom((await client().get<unknown>("/kds/printers", { params: { branch_id: branchId } })).data);

export interface PrinterBody {
  name: string;
  provider_key?: string;
  address?: string | null;
  device_id?: string | null;
  is_active?: boolean;
}

export const createPrinter = async (branchId: string, body: PrinterBody) => (await client().post<unknown>("/kds/printers", { branch_id: branchId, ...body })).data;

export const updatePrinter = async (id: string, body: Partial<PrinterBody>) => (await client().patch<unknown>(`/kds/printers/${id}`, body, { headers: { "Idempotency-Key": actionId() } })).data;

export const testPrinter = async (id: string) => (await client().post<unknown>(`/kds/printers/${id}/test`, {})).data;

export function printJobParams(branchId: string, status: string): Record<string, string> {
  const params: Record<string, string> = { branch_id: branchId };

  if (status && status !== "all") params.status = status;

  return params;
}

export const listPrintJobs = async (branchId: string, status: string) => printJobsFrom((await client().get<unknown>("/kds/print-jobs", { params: printJobParams(branchId, status) })).data);

export const reprintJob = async (id: string, printerId?: string) => (await client().post<unknown>(`/kds/print-jobs/${id}/reprint`, printerId ? { printer_id: printerId } : {})).data;

export const processPrintJobs = async () => (await client().post<unknown>("/kds/print-jobs/process", {})).data;
