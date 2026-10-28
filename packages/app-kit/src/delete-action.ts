import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * DELETE (contract "after test" §A)
 * ==========================================
 *
 * DELETE answers 200 with one of:
 * - { deleted: true }  — never used, gone
 * - { archived: true } — has history: hidden
 *   from lists, still in old records
 *
 * A 409/403 says why it can't go yet, with
 * counts — shown as a list in the dialog.
 */
export type DeleteOutcome = "deleted" | "archived";

export interface DeleteResultDto {
  deleted?: boolean;
  archived?: boolean;
}

export function deleteOutcomeOf(
  result: DeleteResultDto | null | undefined,
): DeleteOutcome {
  return result?.archived ? "archived" : "deleted";
}

/*
 * One reason it can't be deleted. `key` is an
 * i18n key under common:delete.blockers;
 * `count` drives its plural.
 */
export interface DeleteBlockerInfo {
  key: string;
  count?: number;
  values?: Record<string, unknown>;
}

function countOf(value: unknown): number {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
}

function formatQty(value: unknown): string {
  const number = Number(value);

  return Number.isFinite(number)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(number)
    : "—";
}

/*
 * Counted reasons: [field in the error body,
 * blocker key]. Only non-zero ones show.
 */
const COUNTED: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  ROLE_IN_USE: [
    ["active_assignments", "assignments"],
    ["child_roles", "childRoles"],
  ],
  BRANCH_IN_USE: [
    ["child_branches", "childBranches"],
    ["warehouses", "warehouses"],
    ["active_employees", "employees"],
  ],
  DEPARTMENT_IN_USE: [
    ["sub_departments", "subDepartments"],
    ["positions", "positions"],
  ],
  POSITION_IN_USE: [
    ["active_employees", "employees"],
    ["active_children", "childPositions"],
  ],
};

/*
 * Reasons without counts.
 */
const SIMPLE: Readonly<Record<string, string>> = {
  HEAD_OFFICE_CANNOT_BE_DELETED: "headOffice",
  SYSTEM_ROLE_READONLY: "systemRole",
  SYSTEM_WAREHOUSE_LOCKED: "systemWarehouse",
  WAREHOUSE_HAS_OPEN_TRANSFERS: "openTransfers",
  WAREHOUSE_HAS_OPEN_COUNT: "openCount",
  LAST_OWNER: "lastOwner",
  SEC_SELF_DELETE_DENIED: "self",
};

/*
 * Stock left — say how much (base unit).
 */
const STOCK = new Set([
  "WAREHOUSE_HAS_STOCK",
  "LOCATION_HAS_STOCK",
  "ITEM_HAS_STOCK",
]);

/*
 * null → not a "still in use" error (show it
 * as a normal error).
 */
export function deleteBlockersOf(error: unknown): DeleteBlockerInfo[] | null {
  const apiError = toApiError(error);
  const code = apiError.code;

  if (!code) {
    return null;
  }

  const counted = COUNTED[code];

  if (counted) {
    const found = counted
      .map(([field, key]) => ({ key, count: countOf(apiError.data[field]) }))
      .filter((blocker) => blocker.count > 0);

    /*
     * No counts sent: still say it's in use.
     */
    return found.length > 0 ? found : [{ key: "inUse" }];
  }

  if (STOCK.has(code)) {
    return apiError.data.qty_on_hand === undefined
      ? [{ key: "stock" }]
      : [{ key: "stockQty", values: { qty: formatQty(apiError.data.qty_on_hand) } }];
  }

  const simple = SIMPLE[code];

  return simple ? [{ key: simple }] : null;
}
