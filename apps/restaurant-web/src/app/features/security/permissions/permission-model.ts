import type {
  PermissionMatrixCell,
  PermissionMatrixGroup,
  PermissionMatrixState,
} from "@onsetway/ui";

import {
  APP_ACCESS_PERMISSION,
  APP_CODES,
  type AppCode,
} from "../users/role-apps";

import type {
  EffectivePermission,
  PermissionCatalogItem,
} from "../users/users.types";

/*
 * ==========================================
 * PERMISSION MODEL (matrix)
 * ==========================================
 *
 * Every code reads "area.thing.action"
 * (org.branch.create, inv.movement.view…).
 * We turn the catalog into:
 *   area   → a section  (Organization…)
 *   thing  → a row      (Branches…)
 *   action → a column   (View / Add / Edit)
 *            or a chip  (Freeze, Approve…)
 *
 * App access (app.*.access) is shown apart
 * as big cards, not in the matrix.
 *
 * Labels come from i18n
 * (restaurant/permissions) with fallbacks to
 * the Backend's English name, so a brand-new
 * permission still shows up readably.
 */
export const MATRIX_COLUMNS = ["view", "create", "update"] as const;

export type MatrixColumn = (typeof MATRIX_COLUMNS)[number];

/*
 * Sections order: the ones an owner uses most
 * first; unknown areas follow A→Z.
 */
const MODULE_ORDER = ["ORG", "SEC", "INV", "UOM", "POS", "KDS"];

export interface ParsedCode {
  module: string;
  resource: string;
  action: string;
}

export function parsePermissionCode(code: string): ParsedCode {
  const parts = code.split(".");

  if (parts.length < 3) {
    return {
      module: (parts[0] ?? code).toUpperCase(),
      resource: parts[0] ?? code,
      action: parts[1] ?? "access",
    };
  }

  return {
    module: parts[0].toUpperCase(),
    resource: parts.slice(0, -1).join("."),
    action: parts[parts.length - 1],
  };
}

export function isAppAccessCode(code: string): boolean {
  return (Object.values(APP_ACCESS_PERMISSION) as string[]).includes(code);
}

/*
 * "warehouse_supply_link" → "Warehouse supply link"
 */
export function humanize(value: string): string {
  const text = value.replace(/[._-]+/g, " ").trim();

  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type Translate = (key: string, options?: { defaultValue?: string }) => string;

export interface MatrixLabels {
  module: (module: string) => string;
  resource: (resource: string, fallback: string) => string;
  resourceHint: (resource: string) => string | undefined;
  action: (action: string) => string;
}

/*
 * Labels from the restaurant/permissions
 * namespace, with readable fallbacks.
 */
export function matrixLabels(t: Translate): MatrixLabels {
  return {
    module: (module) => t(`modules.${module}`, { defaultValue: module }),
    resource: (resource, fallback) =>
      t(`resources.${resource}`, { defaultValue: fallback }),
    resourceHint: (resource) => {
      const hint = t(`resourceHints.${resource}`, { defaultValue: "" });

      return hint || undefined;
    },
    action: (action) => t(`actions.${action}`, { defaultValue: humanize(action) }),
  };
}

export type PermissionValues = ReadonlyMap<string, "allow" | "deny">;

export function toValues(permissions: readonly EffectivePermission[]): Map<string, "allow" | "deny"> {
  return new Map(permissions.map((permission) => [permission.code, permission.effect]));
}

export interface BuildMatrixOptions {
  catalog: readonly PermissionCatalogItem[];

  values: PermissionValues;

  /*
   * From a parent role (role editor).
   */
  inherited?: PermissionValues;

  labels: MatrixLabels;

  search?: string;

  /*
   * View mode: hide rows where nothing is
   * given (allowed, denied or inherited).
   */
  onlyGranted?: boolean;
}

interface RowDraft {
  resource: string;
  module: string;
  fallback: string;
  cells: Partial<Record<string, PermissionMatrixCell>>;
  extra: PermissionMatrixCell[];
}

/*
 * The catalog (+ any code we hold that the
 * catalog doesn't list) → matrix sections.
 */
export function buildPermissionMatrix({
  catalog,
  values,
  inherited = new Map(),
  labels,
  search = "",
  onlyGranted = false,
}: BuildMatrixOptions): PermissionMatrixGroup[] {
  const byCode = new Map(catalog.map((item) => [item.code, item]));

  const codes = new Set<string>([
    ...catalog.map((item) => item.code),
    ...values.keys(),
    ...inherited.keys(),
  ]);

  const needle = search.trim().toLowerCase();

  const rows = new Map<string, RowDraft>();

  for (const code of codes) {
    if (isAppAccessCode(code)) {
      continue;
    }

    const parsed = parsePermissionCode(code);
    const entry = byCode.get(code);

    const row =
      rows.get(parsed.resource) ??
      ({
        resource: parsed.resource,
        module: entry?.module?.toUpperCase() ?? parsed.module,
        fallback: humanize(parsed.resource.split(".").slice(1).join(" ") || parsed.resource),
        cells: {},
        extra: [],
      } satisfies RowDraft);

    rows.set(parsed.resource, row);

    const state: PermissionMatrixState = values.get(code) ?? "none";

    const cell: PermissionMatrixCell = {
      id: code,
      label: labels.action(parsed.action),
      state,
      inherited: inherited.get(code) ?? null,
      hint: entry ? `${entry.name} · ${code}` : code,
    };

    if ((MATRIX_COLUMNS as readonly string[]).includes(parsed.action)) {
      row.cells[parsed.action] = cell;
    } else {
      row.extra.push(cell);
    }
  }

  const groups = new Map<string, PermissionMatrixGroup["rows"]>();

  for (const row of rows.values()) {
    const label = labels.resource(row.resource, row.fallback);

    const allCells = [
      ...Object.values(row.cells).filter((cell): cell is PermissionMatrixCell => Boolean(cell)),
      ...row.extra,
    ];

    if (
      onlyGranted &&
      !allCells.some((cell) => cell.state !== "none" || cell.inherited)
    ) {
      continue;
    }

    if (needle) {
      const haystack = [
        label,
        row.resource,
        labels.module(row.module),
        ...allCells.flatMap((cell) => [cell.id, cell.label, cell.hint ?? ""]),
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(needle)) {
        continue;
      }
    }

    row.extra.sort((a, b) => a.label.localeCompare(b.label));

    groups.set(row.module, [
      ...(groups.get(row.module) ?? []),
      {
        key: row.resource,
        label,
        description: labels.resourceHint(row.resource),
        cells: row.cells,
        extra: row.extra,
      },
    ]);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => moduleRank(a) - moduleRank(b) || a.localeCompare(b))
    .map(([module, moduleRows]) => ({
      key: module,
      label: labels.module(module),
      rows: moduleRows.sort((a, b) => String(a.label).localeCompare(String(b.label))),
    }));
}

function moduleRank(module: string): number {
  const index = MODULE_ORDER.indexOf(module);

  return index === -1 ? MODULE_ORDER.length : index;
}

/*
 * App access state for the big cards.
 */
export function appAccessState(
  app: AppCode,
  values: PermissionValues,
  inherited: PermissionValues = new Map(),
): "allow" | "deny" | "none" | "inherited" {
  const code = APP_ACCESS_PERMISSION[app];
  const own = values.get(code);

  if (own) {
    return own;
  }

  return inherited.get(code) === "allow" ? "inherited" : "none";
}

export { APP_ACCESS_PERMISSION, APP_CODES };
export type { AppCode };
