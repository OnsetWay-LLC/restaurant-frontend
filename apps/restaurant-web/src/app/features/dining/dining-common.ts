import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useState,
} from "react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

/*
 * ==========================================
 * DINING — TABLES AND QR (POS §3, QR v1.0 §2)
 * ==========================================
 *
 * The owner's side: sections and tables, a QR
 * per table, the menu-only public QR, the kiosk
 * link, and each branch's QR settings. Queries
 * live under ["dining", …].
 */
export const DIN = {
  tableView: "pos.table.view",
  tableManage: "pos.table.manage",
  qrManage: "pos.qr.manage",
  qrServe: "pos.qr.serve",
} as const;

export type TableStatus = "available" | "occupied" | "cleaning" | "blocked";

export interface DiningTable {
  id: string;
  branch_id: string;
  section_id: string;
  code: string;
  seats: number;
  status: TableStatus;
  is_active: boolean;
  merged_into: string | null;
  order: { id: string; daily_no: number; status: string } | null;

  /*
   * X1 §4: a booking soon on this table.
   */
  reservation_hold?: unknown;
}

/*
 * When a table's upcoming booking starts (X1
 * §4); the shape isn't fixed, so a few names are
 * tried. Booked with no time → "".
 */
export function holdStart(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === false) return null;
  if (raw === true) return "";
  if (typeof raw === "string") return raw;
  if (typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;
  const nested = (box.reservation && typeof box.reservation === "object" ? box.reservation : {}) as Record<string, unknown>;
  const found = ["reserved_from", "starts_at", "from"].map((key) => box[key] ?? nested[key]).find((value) => typeof value === "string" && value);

  return typeof found === "string" ? found : "";
}

export interface Section {
  id: string;
  branch_id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  tables: DiningTable[];
}

export interface Floor {
  branch_id: string;
  sections: Section[];
}

/*
 * One table's QR on the print sheet (Q1 §2).
 * `bound` = the printed QR works; a table with
 * no token is not bound.
 */
export interface SheetRow {
  table_id: string;
  code: string;
  section_name: string | null;
  seats?: number;
  token: string | null;
  qr_path: string | null;
  qr_url: string | null;
  bound?: boolean;
}

export type OrderMode = "assisted" | "direct";

/*
 * menu_and_call: waiter calls + the menu to
 * look at, no ordering. order: the same plus
 * ordering from the menu.
 */
export type TableQrMode = "menu_and_call" | "order";

/*
 * When a guest may order: right away (an empty
 * table too), or once the waiter opens the
 * table.
 */
export type OrderStart = "after_waiter_opens" | "anytime";

export const TABLE_QR_MODES = ["menu_and_call", "order"] as const satisfies readonly TableQrMode[];

export const ORDER_STARTS = ["anytime", "after_waiter_opens"] as const satisfies readonly OrderStart[];

export const TABLE_QR_FIELDS = ["table_qr_mode", "order_start"] as const;

export const tableQrModeOf = (data: Pick<QrSettings, "table_qr_mode">): TableQrMode => (data.table_qr_mode === "menu_and_call" ? "menu_and_call" : "order");

export const orderStartOf = (data: Pick<QrSettings, "order_start">): OrderStart => (data.order_start === "anytime" ? "anytime" : "after_waiter_opens");

export interface QrSettings {
  branch_id: string;
  qr_enabled: boolean;
  hall_screen_only: boolean;
  order_mode: OrderMode;
  escalation_minutes: number;
  allow_phone_entry: boolean;
  direct_user_id: string | null;
  qr_same_price?: boolean;

  /*
   * What the table QR allows (proposed:
   * docs/backend-requests/table-qr-mode-2026-11-19.md).
   * Missing = today's behaviour: ordering, after
   * the waiter opens the table.
   */
  table_qr_mode?: TableQrMode;
  order_start?: OrderStart | null;
  connectivity_checked?: boolean;
  connectivity_note?: string | null;

  /*
   * Kiosk (Q1 §4.4).
   */
  kiosk_payments?: ("card" | "counter")[];
  kiosk_idle_seconds?: number;
  kiosk_user_id?: string | null;
  kiosk_pos_terminal_id?: string | null;
  kiosk_card_provider?: KioskCardProvider;
  kiosk_card_connector_code?: string | null;

  /*
   * Not in Q1 yet (asked for in
   * pos-requests.md): the start screen's
   * welcome line and button, per menu language.
   * Sent only behind a guard.
   */
  kiosk_welcome_text?: Record<string, string> | null;
  kiosk_start_label?: Record<string, string> | null;
}

/*
 * The settings are saved with PUT, which can
 * reset what a body leaves out: each card sends
 * the other card's current values too, so saving
 * the kiosk never turns table ordering off (and
 * the other way round).
 */
export function qrTableBody(data: QrSettings): Partial<QrSettings> {
  return {
    qr_enabled: data.qr_enabled,
    hall_screen_only: data.hall_screen_only,
    allow_phone_entry: data.allow_phone_entry,
    order_mode: data.order_mode,
    escalation_minutes: data.escalation_minutes,
    ...(data.order_mode === "direct" ? { direct_user_id: data.direct_user_id } : {}),
    table_qr_mode: tableQrModeOf(data),
    order_start: orderStartOf(data),
  };
}

/*
 * Save, and when the server refuses a group of
 * fields it doesn't know yet (e.g. the table QR
 * mode before the backend has it), save again
 * without that group. Returns the fields left
 * out; anything else is thrown.
 */
export async function saveDroppingUnknown(save: (body: Partial<QrSettings>) => Promise<unknown>, body: Partial<QrSettings>, groups: readonly (readonly string[])[]): Promise<string[]> {
  let current: Record<string, unknown> = { ...body };
  const dropped: string[] = [];

  for (;;) {
    try {
      await save(current as Partial<QrSettings>);

      return dropped;
    } catch (error) {
      const group = groups.find((fields) => fields.some((field) => field in current) && rejectsUnknownFields(error, fields));

      if (!group) throw error;

      dropped.push(...group.filter((field) => field in current));
      current = Object.fromEntries(Object.entries(current).filter(([key]) => !group.includes(key)));
    }
  }
}

export const withoutFields = <T extends object>(body: T, fields: readonly string[]): Partial<T> => Object.fromEntries(Object.entries(body).filter(([key]) => !fields.includes(key))) as Partial<T>;

export function qrKioskBody(data: QrSettings): Partial<QrSettings> {
  return {
    ...(data.kiosk_payments ? { kiosk_payments: data.kiosk_payments } : {}),
    ...(data.kiosk_idle_seconds !== undefined ? { kiosk_idle_seconds: data.kiosk_idle_seconds } : {}),
    ...(data.kiosk_user_id !== undefined ? { kiosk_user_id: data.kiosk_user_id } : {}),
    ...(data.kiosk_pos_terminal_id !== undefined ? { kiosk_pos_terminal_id: data.kiosk_pos_terminal_id } : {}),
    ...(data.kiosk_card_provider !== undefined ? { kiosk_card_provider: data.kiosk_card_provider } : {}),
    ...(data.kiosk_card_provider === "connector" && data.kiosk_card_connector_code ? { kiosk_card_connector_code: data.kiosk_card_connector_code } : {}),
  };
}

export const KIOSK_TEXT_FIELDS = ["kiosk_welcome_text", "kiosk_start_label"] as const;

export const KIOSK_WELCOME_MAX = 80;

export const KIOSK_START_MAX = 30;

/*
 * Per-language texts → only filled languages
 * of the menu, trimmed and cut to `max`.
 */
export function kioskTexts(values: Record<string, string> | null | undefined, languages: readonly string[], max: number): Record<string, string> {
  const out: Record<string, string> = {};

  for (const language of languages) {
    const text = (values?.[language] ?? "").trim().slice(0, max);

    if (text) out[language] = text;
  }

  return out;
}

/*
 * The server refused fields it doesn't know
 * (forbidNonWhitelisted: "property x should not
 * exist") — those fields aren't connected yet.
 */
export function rejectsUnknownFields(error: unknown, fields: readonly string[]): boolean {
  const apiError = toApiError(error);

  if (apiError.status !== 400 && apiError.status !== 422) return false;

  const data = apiError.data as { message?: unknown; details?: unknown; errors?: unknown };
  const raw = data.message ?? apiError.message ?? "";
  const text = `${Array.isArray(raw) ? raw.join(" ") : String(raw)} ${JSON.stringify(data.details ?? data.errors ?? "")}`;

  return fields.some((field) => text.includes(field)) && /should not exist|not allowed|unknown|whitelist|unexpected|not permitted/i.test(text);
}

export type KioskCardProvider = "disabled" | "mock" | "connector";

/*
 * What a kiosk settings form may send: idle
 * time 30–600 s, at least one payment, and a
 * connector code when the card goes through a
 * connector.
 */
export function kioskProblems(values: { payments: readonly string[]; idle: string; provider: KioskCardProvider; connector: string }): Partial<Record<"payments" | "idle" | "connector", string>> {
  const out: Partial<Record<"payments" | "idle" | "connector", string>> = {};
  const idle = Number(values.idle);

  if (values.payments.length === 0) out.payments = "kiosk.errors.payments";
  if (!/^\d+$/.test(values.idle) || idle < 30 || idle > 600) out.idle = "kiosk.errors.idle";
  if (values.provider === "connector" && !values.connector.trim()) out.connector = "kiosk.errors.connector";

  return out;
}

/*
 * Visits to the printed menu QRs (Q1 §3).
 */
export interface MenuVisits {
  branch_id: string;
  from: string;
  to: string;
  by_source: { src: string; visits: number }[];
  by_day: { day: string; src: string; visits: number }[];
}

export function visitsOf(data: unknown): MenuVisits {
  const box = (data && typeof data === "object" ? data : {}) as Partial<MenuVisits>;

  return {
    branch_id: String(box.branch_id ?? ""),
    from: String(box.from ?? ""),
    to: String(box.to ?? ""),
    by_source: (Array.isArray(box.by_source) ? box.by_source : []).map((row) => ({ src: String(row.src), visits: Number(row.visits) || 0 })).sort((a, b) => b.visits - a.visits),
    by_day: Array.isArray(box.by_day) ? box.by_day : [],
  };
}

/*
 * Where guests land. The customer app lives at
 * /apps/customer/ beside this one.
 */
/*
 * The address guests' phones open. A phone
 * can't open "localhost", so the dev setup sets
 * the machine's LAN address (.env.local
 * ONSETWAY_DEV_PUBLIC_ORIGIN); otherwise the
 * page's own address.
 */
export function publicOrigin(configured: string | undefined = import.meta.env.VITE_PUBLIC_ORIGIN as string | undefined): string {
  const value = (configured ?? "").trim().replace(/\/+$/, "");

  return value || (globalThis.location?.origin ?? "");
}

export function guestUrl(path: string, origin = publicOrigin()): string {
  return `${origin}/apps/customer${path.startsWith("/") ? path : `/${path}`}`;
}

/*
 * The table's QR link is built HERE, on the
 * address guests actually open (this site's
 * /apps/customer/…). The server's own `qr_url`
 * uses the backend host (e.g. localhost:3000),
 * which isn't the guest app — only used when
 * there's no path to build from.
 */
export function tableQrUrl(row: Pick<SheetRow, "qr_url" | "qr_path">): string | null {
  const path = row.qr_path ?? (row.qr_url ? qrPathOf(row.qr_url) : null);

  return path ? guestUrl(path) : row.qr_url;
}

/* "/qr/t/<token>" out of any full link the server sends. */
function qrPathOf(url: string): string | null {
  const match = /\/qr\/t\/[^/?#]+/.exec(url);

  return match ? match[0] : null;
}

export const publicMenuUrl = (branchCode: string) => guestUrl(`/m/${encodeURIComponent(branchCode)}`);

/*
 * Printed menu QR with where it hangs (Q1 §3
 * `src`), for the visits report.
 */
export const MENU_QR_SOURCES = ["door", "window", "social", "flyer", "other"] as const;

export type MenuQrSource = (typeof MENU_QR_SOURCES)[number];

export const publicMenuSourceUrl = (branchCode: string, src: MenuQrSource) => `${publicMenuUrl(branchCode)}?src=${src}`;

/*
 * The online store (C1 DRC §3–§5): browse and
 * order for delivery, pickup or dine-in; `src`
 * counts the visit like the menu QR.
 */
export const onlineOrderUrl = (branchCode: string, src?: MenuQrSource) => `${guestUrl(`/order/${encodeURIComponent(branchCode)}`)}${src ? `?src=${src}` : ""}`;

/*
 * What a public QR opens: the store (ordering)
 * or the menu to read only.
 */
export type PublicQrTarget = "order" | "menu";

export const publicQrUrl = (target: PublicQrTarget, branchCode: string, src: MenuQrSource) => (target === "order" ? onlineOrderUrl(branchCode, src) : publicMenuSourceUrl(branchCode, src));

/*
 * The guest's table booking page (C1 §9).
 */
export const bookingUrl = (branchCode: string) => guestUrl(`/r/${encodeURIComponent(branchCode)}`);

export const TABLE_CODE = /^[\p{L}\p{N} _.-]{1,20}$/u;

export function tableProblems(values: { code: string; seats: string; sectionId: string }): Partial<Record<"code" | "seats" | "section", string>> {
  const out: Partial<Record<"code" | "seats" | "section", string>> = {};

  if (!TABLE_CODE.test(values.code.trim())) out.code = "errors.code";
  if (!/^\d+$/.test(values.seats) || Number(values.seats) < 1 || Number(values.seats) > 100) out.seats = "errors.seats";
  if (!values.sectionId) out.section = "errors.section";

  return out;
}

// ---------- plumbing ----------
function useDiningQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["dining", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useDiningMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["dining"] });
    },
  });
}

/*
 * Sections and their tables, each always a list
 * (an odd reply shows as empty, not a crash).
 */
export function floorOf(data: unknown, branchId: string): Floor {
  const box = (data && typeof data === "object" ? data : {}) as Partial<Floor>;
  const sections = Array.isArray(box.sections) ? box.sections : [];

  return { branch_id: box.branch_id ?? branchId, sections: sections.map((section) => ({ ...section, tables: Array.isArray(section.tables) ? section.tables : [] })) };
}

export const useFloor = (branchId: string) => useDiningQuery(["floor", branchId], async () => floorOf(await menuGet<unknown>("/pos/tables/floor", { branch_id: branchId, include_inactive: true }), branchId), Boolean(branchId));
/*
 * Q1 §2 (BREAKING): the print sheet is a plain
 * list. Older shapes (a list inside { tables },
 * { items }…, or grouped by section) still read
 * the same, so the page never breaks.
 */
export function sheetRows(data: unknown): SheetRow[] {
  const list = (value: unknown): unknown[] => {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== "object") return [];

    const box = value as Record<string, unknown>;
    const inner = ["items", "tables", "rows", "data", "sheet"].map((key) => box[key]).find(Array.isArray);

    if (inner) return inner as unknown[];

    return Array.isArray(box.sections) ? (box.sections as Record<string, unknown>[]).flatMap((section) => list(section.tables).map((row) => ({ section_name: section.name, ...(row as object) }))) : [];
  };

  return list(data).flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];

    const row = raw as Record<string, unknown>;
    const id = String(row.table_id ?? row.id ?? "");

    if (!id) return [];

    const text = (value: unknown) => (typeof value === "string" && value ? value : null);

    return [{
      table_id: id,
      code: String(row.code ?? row.table_code ?? ""),
      section_name: text(row.section_name) ?? text((row.section as Record<string, unknown> | undefined)?.name),
      token: text(row.token) ?? text(row.qr_token),
      qr_path: text(row.qr_path),
      qr_url: text(row.qr_url),
      ...(typeof row.seats === "number" ? { seats: row.seats } : {}),
      ...(typeof row.bound === "boolean" ? { bound: row.bound } : {}),
    }];
  });
}

export const useSheet = (branchId: string, enabled = true) => useDiningQuery(["sheet", branchId], async () => sheetRows(await menuGet<unknown>("/pos/qr/sheet", { branch_id: branchId })), Boolean(branchId) && enabled);

export const useSaveSection = () =>
  useDiningMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<Section>("patch", `/pos/tables/sections/${id}`, body) : menuSend<Section>("post", "/pos/tables/sections", body)));

export const useSaveTable = () =>
  useDiningMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? menuSend<DiningTable>("patch", `/pos/tables/${id}`, body) : menuSend<DiningTable>("post", "/pos/tables", body)));

export type TokenAction = "create" | "regenerate" | "unbind" | "bind";

export const useTableToken = () =>
  useDiningMutation(({ tableId, action }: { tableId: string; action: TokenAction }) => menuSend<SheetRow>("post", `/pos/qr/tables/${tableId}/token${action === "create" ? "" : `/${action}`}`));

export const useGenerateAll = () => useDiningMutation((branchId: string) => menuSend<{ created?: number }>("post", "/pos/qr/tokens/generate-all", { branch_id: branchId }));

export const useMenuVisits = (branchId: string, from: string, to: string, enabled = true) =>
  useDiningQuery(["visits", branchId, from, to], async () => visitsOf(await menuGet<unknown>("/pos/qr/reports/menu-visits", { branch_id: branchId, from, to })), Boolean(branchId) && enabled);

export const useQrSettings = (branchId: string, enabled = true) => useDiningQuery(["settings", branchId], () => menuGet<QrSettings>("/pos/qr/settings", { branch_id: branchId }), Boolean(branchId) && enabled);

export const useSaveQrSettings = () =>
  useDiningMutation(({ branchId, body }: { branchId: string; body: Partial<QrSettings> }) => menuSend<QrSettings>("put", `/pos/qr/settings?branch_id=${branchId}`, body));

export const useSectionWaiters = (sectionId: string) => useDiningQuery(["waiters", sectionId], () => menuGet<{ user_ids: string[] }>(`/pos/qr/sections/${sectionId}/waiters`), Boolean(sectionId));

export const useSaveSectionWaiters = () => useDiningMutation(({ sectionId, userIds }: { sectionId: string; userIds: string[] }) => menuSend("put", `/pos/qr/sections/${sectionId}/waiters`, { user_ids: userIds }));

/*
 * The branch the page works on: the one picked
 * in the top bar, else the first.
 */
export function usePageBranch(): [string, (id: string) => void] {
  const { branches, selectedBranchId } = useBranchContext();
  const fallback = selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : (branches[0]?.id ?? "");
  const [picked, setPicked] = useState("");

  return [picked || fallback, setPicked];
}
