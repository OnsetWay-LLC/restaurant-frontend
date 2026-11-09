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
 * One table's QR on the print sheet. `bound`
 * (printed QR on or off) is asked of the
 * backend; until then it reads as on.
 */
export interface SheetRow {
  table_id: string;
  code: string;
  section_name: string | null;
  token: string | null;
  qr_path: string | null;
  qr_url: string | null;
  bound?: boolean;
}

export type OrderMode = "assisted" | "direct";

export interface QrSettings {
  branch_id: string;
  qr_enabled: boolean;
  hall_screen_only: boolean;
  order_mode: OrderMode;
  escalation_minutes: number;
  allow_phone_entry: boolean;
  direct_user_id: string | null;
  qr_same_price?: boolean;
  connectivity_checked?: boolean;
  connectivity_note?: string | null;
}

/*
 * Where guests land. The customer app lives at
 * /apps/customer/ beside this one.
 */
export function guestUrl(path: string, origin = globalThis.location?.origin ?? ""): string {
  return `${origin}/apps/customer${path.startsWith("/") ? path : `/${path}`}`;
}

export function tableQrUrl(row: Pick<SheetRow, "qr_url" | "qr_path">): string | null {
  return row.qr_url ?? (row.qr_path ? guestUrl(row.qr_path) : null);
}

export const publicMenuUrl = (branchCode: string) => guestUrl(`/m/${encodeURIComponent(branchCode)}`);

export const kioskUrl = (branchCode: string) => guestUrl(`/kiosk/${encodeURIComponent(branchCode)}`);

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
 * The contract names the print sheet's fields but
 * not its outer shape: a plain list, or a list
 * inside an object ({ items }, { tables }…), or
 * grouped by section. Every shape becomes one
 * list of tables here, so the page never breaks.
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
