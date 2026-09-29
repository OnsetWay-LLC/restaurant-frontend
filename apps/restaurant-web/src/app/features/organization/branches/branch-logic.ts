import {
  z,
} from "zod";

import {
  randomCode,
} from "../../../lib/random-code";

import {
  CONTRACT_TYPES,
  type Branch,
  type BranchDto,
  type BranchStatus,
  type UpdateBranchRequestDto,
} from "./branches.types";

export function mapBranch(dto: BranchDto): Branch {
  return {
    id: dto.id,
    parentBranchId: dto.parent_branch_id ?? null,
    levelNo: dto.level_no ?? 0,
    code: dto.code,
    name: dto.name,
    contractType: dto.contract_type ?? null,
    isHeadOffice: Boolean(dto.is_head_office),
    currencyCode: dto.currency_code,
    timezoneCode: dto.timezone_code,
    countryCode: dto.country_code,
    status: dto.status,
    createdAt: dto.created_at ?? null,
    updatedAt: dto.updated_at ?? null,
  };
}

/*
 * ==========================================
 * HIDDEN BRANCH CODE
 * ==========================================
 *
 * The contract needs a unique code (2–30,
 * the server upper-cases it). People only
 * name the branch; the code is made here
 * and never shown (same as role codes):
 *   "Amman Branch"  → AMMAN_BRANCH
 *   "فرع عبدون"     → BR_7K2M9Q (random)
 * attempt > 0 (the code was taken) adds a
 * random tail: AMMAN_BRANCH_4F7K.
 */
export const BRANCH_CODE_MAX = 30;

export function suggestBranchCode(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, BRANCH_CODE_MAX)
    .replace(/_+$/g, "");
}

export function generateBranchCode(name: string, attempt = 0): string {
  const base = suggestBranchCode(name);

  if (base.length < 2) {
    return `BR_${randomCode(6)}`;
  }

  return attempt === 0
    ? base
    : `${base.slice(0, BRANCH_CODE_MAX - 5).replace(/_+$/g, "")}_${randomCode(4)}`;
}

/*
 * ==========================================
 * TREE ORDER (indented table)
 * ==========================================
 *
 * Each branch right under its parent, head
 * office first, then by name. `depth` drives
 * the indentation. A branch whose parent
 * isn't in the list (or a loop) starts at
 * the top, so nothing is ever lost.
 */
export interface BranchRow {
  branch: Branch;
  depth: number;
  parentName: string | null;
  childCount: number;
}

function byHeadOfficeThenName(locale: string) {
  return (a: Branch, b: Branch) =>
    Number(b.isHeadOffice) - Number(a.isHeadOffice) ||
    a.name.localeCompare(b.name, locale);
}

export function orderBranchTree(branches: readonly Branch[], locale = "en"): BranchRow[] {
  const byId = new Map(branches.map((branch) => [branch.id, branch]));
  const children = new Map<string | null, Branch[]>();

  for (const branch of branches) {
    const parent =
      branch.parentBranchId && byId.has(branch.parentBranchId)
        ? branch.parentBranchId
        : null;

    children.set(parent, [...(children.get(parent) ?? []), branch]);
  }

  const sort = byHeadOfficeThenName(locale);
  const rows: BranchRow[] = [];
  const seen = new Set<string>();

  function visit(branch: Branch, depth: number) {
    if (seen.has(branch.id)) {
      return;
    }

    seen.add(branch.id);

    const kids = [...(children.get(branch.id) ?? [])].sort(sort);

    rows.push({
      branch,
      depth,
      parentName: branch.parentBranchId
        ? (byId.get(branch.parentBranchId)?.name ?? null)
        : null,
      childCount: kids.length,
    });

    kids.forEach((kid) => visit(kid, depth + 1));
  }

  [...(children.get(null) ?? [])].sort(sort).forEach((branch) => visit(branch, 0));

  /*
   * Only a parent loop gets here.
   */
  branches
    .filter((branch) => !seen.has(branch.id))
    .sort(sort)
    .forEach((branch) => visit(branch, 0));

  return rows;
}

/*
 * Search (name) + status. A filtered list is
 * shown flat (depth 0) with "under X".
 */
export function filterBranchRows(
  rows: readonly BranchRow[],
  { search, status }: { search: string; status?: BranchStatus },
): BranchRow[] {
  const needle = search.trim().toLocaleLowerCase();

  if (!needle && !status) {
    return [...rows];
  }

  return rows
    .filter((row) => !status || row.branch.status === status)
    .filter((row) => !needle || row.branch.name.toLocaleLowerCase().includes(needle))
    .map((row) => ({ ...row, depth: 0 }));
}

/*
 * ==========================================
 * BRANCH FORM
 * ==========================================
 *
 * Limits from §21. Messages are keys in
 * restaurant/organization.
 */
export const branchFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "form.errors.nameRequired")
      .max(150, "form.errors.tooLong"),
    contractType: z.enum(CONTRACT_TYPES),
    isHeadOffice: z.boolean(),
    parentBranchId: z.string(),
    countryCode: z.string().length(2, "form.errors.countryRequired"),
    currencyCode: z.string().length(3, "form.errors.currencyRequired"),
    timezoneCode: z
      .string()
      .min(1, "form.errors.timezoneRequired")
      .max(50, "form.errors.tooLong"),
  })
  .refine((values) => !(values.isHeadOffice && values.parentBranchId), {
    path: ["parentBranchId"],
    message: "form.errors.headOfficeParent",
  });

export type BranchFormValues = z.infer<typeof branchFormSchema>;

export function newBranchValues(defaults: {
  countryCode?: string;
  currencyCode?: string;
  timezone?: string;
}): BranchFormValues {
  return {
    name: "",
    contractType: "company_owned",
    isHeadOffice: false,
    parentBranchId: "",
    countryCode: defaults.countryCode ?? "",
    currencyCode: defaults.currencyCode ?? "",
    timezoneCode: defaults.timezone ?? "",
  };
}

export function branchFormValues(branch: Branch): BranchFormValues {
  return {
    name: branch.name,
    contractType: branch.contractType ?? "company_owned",
    isHeadOffice: branch.isHeadOffice,
    parentBranchId: branch.parentBranchId ?? "",
    countryCode: branch.countryCode,
    currencyCode: branch.currencyCode,
    timezoneCode: branch.timezoneCode,
  };
}

/*
 * Only what changed. Parent / head office
 * aren't in the PATCH contract, and the
 * hidden code is never sent.
 */
export function buildBranchPatch(
  branch: Branch,
  values: BranchFormValues,
): UpdateBranchRequestDto {
  const patch: UpdateBranchRequestDto = {};
  const name = values.name.trim();

  if (name !== branch.name) {
    patch.name = name;
  }

  if (values.contractType !== branch.contractType) {
    patch.contract_type = values.contractType;
  }

  if (values.countryCode !== branch.countryCode) {
    patch.country_code = values.countryCode;
  }

  if (values.currencyCode !== branch.currencyCode) {
    patch.currency_code = values.currencyCode;
  }

  if (values.timezoneCode !== branch.timezoneCode) {
    patch.timezone_code = values.timezoneCode;
  }

  return patch;
}

/*
 * Two branches can't share a name (the
 * server only checks codes; people tell
 * branches apart by name).
 */
export function isBranchNameTaken(
  branches: readonly Branch[],
  name: string,
  exceptId?: string,
): boolean {
  const wanted = name.trim().toLocaleLowerCase();

  return branches.some(
    (branch) => branch.id !== exceptId && branch.name.trim().toLocaleLowerCase() === wanted,
  );
}

/*
 * Parent options: active branches only, and
 * never the branch itself.
 */
export function parentCandidates(branches: readonly Branch[]): Branch[] {
  return branches.filter((branch) => branch.status === "active");
}
