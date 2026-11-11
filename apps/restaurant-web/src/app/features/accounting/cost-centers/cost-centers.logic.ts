import {
  isDay,
  type Problems,
} from "../n7-common";

import type {
  CostCenter,
  EntryTag,
} from "./cost-centers.types";

/*
 * ==========================================
 * COST CENTERS — PURE LOGIC (N7 §4)
 * ==========================================
 */
export interface CenterRow {
  center: CostCenter;
  depth: number;
  hasChildren: boolean;
}

/*
 * The reply is a tree (`view=tree`, children
 * inside) or a flat list with parent_id:
 * either becomes rows in tree order with
 * their depth. A parent we can't see makes
 * its children roots. Loops are cut.
 */
export function flattenCenters(input: readonly CostCenter[]): CenterRow[] {
  const nested = input.some((row) => Array.isArray(row.children) && row.children.length > 0);
  const all: CostCenter[] = [];

  const collect = (rows: readonly CostCenter[], parent: string | null) => {
    for (const row of rows) {
      all.push({ ...row, parent_id: row.parent_id ?? parent });
      if (row.children?.length) collect(row.children, row.id);
    }
  };

  if (nested) collect(input, null);
  else all.push(...input);

  const byId = new Map(all.map((row) => [row.id, row]));
  const kids = new Map<string | null, CostCenter[]>();

  for (const row of all) {
    const parent = row.parent_id && byId.has(row.parent_id) && row.parent_id !== row.id ? row.parent_id : null;
    const list = kids.get(parent) ?? [];

    list.push(row);
    kids.set(parent, list);
  }

  for (const list of kids.values()) list.sort((a, b) => a.code.localeCompare(b.code));

  const out: CenterRow[] = [];
  const seen = new Set<string>();

  const walk = (parent: string | null, depth: number) => {
    for (const row of kids.get(parent) ?? []) {
      if (seen.has(row.id)) continue;

      seen.add(row.id);
      out.push({ center: row, depth, hasChildren: (kids.get(row.id) ?? []).length > 0 });
      walk(row.id, depth + 1);
    }
  };

  walk(null, 0);

  return out;
}

/*
 * A center and everything under it — it can't
 * become its own parent.
 */
export function descendantIds(rows: readonly CenterRow[], id: string): Set<string> {
  const out = new Set<string>([id]);
  let grew = true;

  while (grew) {
    grew = false;

    for (const row of rows) {
      if (row.center.parent_id && out.has(row.center.parent_id) && !out.has(row.center.id)) {
        out.add(row.center.id);
        grew = true;
      }
    }
  }

  return out;
}

export function centerName(center: Pick<CostCenter, "name_ar" | "name_en"> | null | undefined, language: string): string {
  if (!center) return "—";

  return language.startsWith("ar") ? center.name_ar : center.name_en || center.name_ar;
}

// ---------- the form ----------
export interface CenterValues {
  branch_id: string;
  parent_id: string;
  code: string;
  name_ar: string;
  name_en: string;
}

const CODE = /^[A-Za-z0-9._-]{1,30}$/;

export function centerProblems(values: CenterValues, isNew: boolean): Problems<keyof CenterValues> {
  const out: Problems<keyof CenterValues> = {};

  if (isNew && !CODE.test(values.code.trim())) out.code = values.code.trim() ? "costCenters.errors.code" : "n7.errors.required";
  if (!values.name_ar.trim()) out.name_ar = "n7.errors.required";
  else if (values.name_ar.trim().length > 150) out.name_ar = "n7.errors.tooLong";
  if (values.name_en.trim().length > 150) out.name_en = "n7.errors.tooLong";

  return out;
}

export function centerBody(values: CenterValues, before?: CostCenter | null): Record<string, unknown> {
  if (!before) {
    return {
      code: values.code.trim(),
      name_ar: values.name_ar.trim(),
      ...(values.name_en.trim() ? { name_en: values.name_en.trim() } : {}),
      ...(values.branch_id ? { branch_id: values.branch_id } : {}),
      ...(values.parent_id ? { parent_id: values.parent_id } : {}),
    };
  }

  const out: Record<string, unknown> = {};

  if (values.name_ar.trim() !== before.name_ar) out.name_ar = values.name_ar.trim();
  if (values.name_en.trim() !== (before.name_en ?? "")) out.name_en = values.name_en.trim() || null;

  return out;
}

// ---------- report ----------
export function rangeProblem(from: string, to: string): string | null {
  if (!isDay(from) || !isDay(to)) return "n7.errors.required";

  return from > to ? "n7.errors.range" : null;
}

/*
 * A line's new tag. The server takes the
 * whole list for the entry; lines not sent
 * keep theirs.
 */
export function tagBody(entryId: string, tags: readonly EntryTag[]): { entry_id: string; tags: EntryTag[] } {
  return {
    entry_id: entryId,
    tags: tags.map((tag) => ({
      line_no: tag.line_no,
      cost_center_id: tag.cost_center_id || null,
      ...(tag.dimension_1?.trim() ? { dimension_1: tag.dimension_1.trim() } : {}),
      ...(tag.dimension_2?.trim() ? { dimension_2: tag.dimension_2.trim() } : {}),
      ...(tag.project_code?.trim() ? { project_code: tag.project_code.trim() } : {}),
    })),
  };
}

/*
 * The whole entry's lines for the tags sheet
 * (from the entry page): one row per line,
 * named by its account and note, never by an
 * id.
 */
export function entryTagLines(lines: readonly { lineNo: number; accountName?: string | null; description?: string | null }[]): { line_no: number; label: string }[] {
  return lines.map((line) => ({
    line_no: line.lineNo,
    label: [line.accountName, line.description].filter((part) => part && part.trim()).join(" — ") || "—",
  }));
}
