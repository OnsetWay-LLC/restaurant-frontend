import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../lib/idempotency";

import {
  cleanParams,
} from "../purchasing/pur-api";

/*
 * ==========================================
 * MENU — SHARED (MNU v1.1 + Menu v2.0)
 * ==========================================
 *
 * Names come per menu language (v2.0 §1.3): one
 * or two languages, the first is the main one
 * and is required. Every write refreshes the
 * menu's queries.
 */
export const MNU = {
  view: "mnu.item.view",
  categoryCreate: "mnu.category.create",
  categoryUpdate: "mnu.category.update",
  modifierCreate: "mnu.modifier.create",
  modifierUpdate: "mnu.modifier.update",
  itemCreate: "mnu.item.create",
  itemUpdate: "mnu.item.update",
  itemModifiers: "mnu.item_modifier.configure",
  optionBranch: "mnu.item_modifier.override_branch",
  price: "mnu.price.configure",
  availability: "mnu.item.configure_availability",
  suspend: "mnu.item.suspend",
  tax: "mnu.item.configure_tax",
} as const;

export type Names = Record<string, string>;

export const NAME_MAX = 150;
export const SHORT_NAME_MAX = 120;

export interface MenuSettings {
  menu_languages: string[];
  primary_language: string;
  base_currency: string;
  currencies: string[];
  extra_currencies: string[];
  missing_primary_names: Record<string, number>;
}

/*
 * What to show: the reader's language, then the
 * main one, then whatever the row has.
 */
export function pickName(row: { name?: string | null; names?: Names | null }, language: string, primary?: string): string {
  const names = row.names ?? {};

  return names[language] || (primary ? names[primary] : "") || row.name || Object.values(names).find(Boolean) || "";
}

export function namesError(names: Names, languages: readonly string[], max: number): string | null {
  const primary = languages[0];

  if (primary && !(names[primary] ?? "").trim()) return "shared.errors.primaryName";

  return Object.values(names).some((value) => value.trim().length > max) ? "shared.errors.tooLong" : null;
}

/*
 * New: only filled languages. Edit: only what
 * changed, and an emptied one as "" (it clears).
 */
export function namesBody(names: Names, before?: Names | null): Names {
  const out: Names = {};

  for (const [code, value] of Object.entries(names)) {
    const text = value.trim();

    if (before ? text !== (before[code] ?? "") : Boolean(text)) out[code] = text;
  }

  return out;
}

// ---------- requests ----------
export async function menuGet<T>(path: string, params: Record<string, unknown> = {}): Promise<T> {
  const { data } = await getApiClient().get<T>(path, { params: cleanParams(params) });

  return data;
}

/*
 * PATCH and DELETE carry an Idempotency-Key
 * (MNU v1.1 and RCP rules); a caller may pass its
 * own key to keep it across retries.
 */
export async function menuSend<T>(method: "post" | "put" | "patch" | "delete", path: string, body?: unknown, key?: string): Promise<T> {
  const client = getApiClient();
  const idempotent = key ?? (method === "patch" || method === "delete" ? createIdempotencyKey() : undefined);
  const config = idempotent ? { headers: { [IDEMPOTENCY_HEADER]: idempotent } } : undefined;
  const { data } = method === "delete" ? await client.delete<T>(path, config) : await client[method]<T>(path, body ?? {}, config);

  return data;
}

export async function menuUpload<T>(path: string, file: File): Promise<T> {
  const form = new FormData();

  form.append("file", file, file.name);

  const { data } = await getApiClient().post<T>(path, form, { headers: { "Content-Type": "multipart/form-data" } });

  return data;
}

export function useMenuQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["menu", ...key], queryFn: fn, enabled });
}

export function useMenuMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["menu"] });
    },
  });
}

export function useMenuSettings(enabled = true) {
  return useMenuQuery(["settings"], () => menuGet<MenuSettings>("/menu/settings"), enabled);
}

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export function imageProblem(file: Pick<File, "type" | "size">): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "shared.errors.imageType";

  return file.size > IMAGE_MAX_BYTES ? "shared.errors.imageSize" : null;
}

// ---------- when something is on sale (§8, v2.0 §2.5) ----------
export interface ScheduleWindow {
  day_of_week: number;
  start_time: string;
  end_time: string;
  crosses_midnight?: boolean;
}

/*
 * One row on screen: several days, one time.
 */
export interface ScheduleRow {
  key: string;
  days: number[];
  start: string;
  end: string;
}

let rowSeq = 0;

export function newScheduleRow(): ScheduleRow {
  rowSeq += 1;

  return { key: `row-${rowSeq}`, days: [], start: "10:00", end: "22:00" };
}

export function rowsFromWindows(windows: readonly ScheduleWindow[]): ScheduleRow[] {
  const groups = new Map<string, ScheduleRow>();

  for (const window of windows) {
    const id = `${window.start_time}|${window.end_time}`;
    const row = groups.get(id);

    if (row) row.days.push(window.day_of_week);
    else {
      rowSeq += 1;
      groups.set(id, { key: `row-${rowSeq}`, days: [window.day_of_week], start: window.start_time, end: window.end_time });
    }
  }

  return [...groups.values()].map((row) => ({ ...row, days: [...row.days].sort((a, b) => a - b) }));
}

/*
 * An end at or before the start runs past
 * midnight into the next day.
 */
export function windowsFromRows(rows: readonly ScheduleRow[]): ScheduleWindow[] {
  return rows.flatMap((row) =>
    row.days.map((day) => ({
      day_of_week: day,
      start_time: row.start,
      end_time: row.end,
      ...(row.end <= row.start ? { crosses_midnight: true } : {}),
    })),
  );
}

export function scheduleProblem(rows: readonly ScheduleRow[]): string | null {
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;

  for (const row of rows) {
    if (!row.days.length) return "shared.errors.noDays";
    if (!time.test(row.start) || !time.test(row.end)) return "shared.errors.time";
  }

  return null;
}
