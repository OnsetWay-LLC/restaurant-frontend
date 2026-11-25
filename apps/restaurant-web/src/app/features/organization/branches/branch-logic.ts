import {
  z,
} from "zod";

import {
  randomCode,
} from "../../../lib/random-code";

import {
  CONTRACT_TYPES,
  type Branch,
  type ContractType,
  type BranchDto,
  type BranchStatus,
  type UpdateBranchRequestDto,
} from "./branches.types";

function toCoordinate(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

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
    archivedAt: dto.archived_at ?? null,
    latitude: toCoordinate(dto.latitude),
    longitude: toCoordinate(dto.longitude),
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
  { search, status, contractType }: { search: string; status?: BranchStatus; contractType?: ContractType },
): BranchRow[] {
  const needle = search.trim().toLocaleLowerCase();

  if (!needle && !status && !contractType) {
    return [...rows];
  }

  return rows
    .filter((row) => !status || row.branch.status === status)
    .filter((row) => !contractType || row.branch.contractType === contractType)
    .filter((row) => !needle || row.branch.name.toLocaleLowerCase().includes(needle))
    .map((row) => ({ ...row, depth: 0 }));
}

/*
 * ==========================================
 * BRANCH POSITION (DLV §1)
 * ==========================================
 *
 * Latitude −90…90 and longitude −180…180, up
 * to 6 decimals, typed as text. Both or
 * neither: one alone is refused by the
 * server (BRANCH_COORDINATES_PAIR).
 */
export const COORDINATE_DECIMALS = 6;

const DECIMALS = new RegExp(`^-?\\d+(\\.\\d{1,${COORDINATE_DECIMALS}})?$`);

export function parseCoordinate(text: string): number | null {
  const value = text.trim();

  return value && DECIMALS.test(value) ? Number(value) : null;
}

export function coordinateText(value: number | null): string {
  return value === null ? "" : String(value);
}

/*
 * ==========================================
 * BRANCH FORM
 * ==========================================
 *
 * Limits from §21. Messages are keys in
 * restaurant/organization.
 *
 * A new branch also needs its tax number and
 * commercial registration (weekly edits v2
 * §5); changing them later belongs to the
 * branch's tax settings, so the edit form
 * doesn't show them.
 */
export const REGISTRATION_MAX = 50;

const branchFields = z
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
    taxRegistrationNumber: z
      .string()
      .trim()
      .max(REGISTRATION_MAX, "form.errors.tooLong"),
    commercialRegistrationNumber: z
      .string()
      .trim()
      .max(REGISTRATION_MAX, "form.errors.tooLong"),
    latitude: z.string(),
    longitude: z.string(),
  });

export type BranchFormValues = z.infer<typeof branchFields>;

function checkCoordinate(
  context: z.RefinementCtx,
  text: string,
  path: "latitude" | "longitude",
  limit: number,
) {
  const value = text.trim();

  if (!value) {
    return;
  }

  const number = parseCoordinate(value);

  if (number === null) {
    context.addIssue({ code: "custom", path: [path], message: "form.errors.coordinateFormat" });
  } else if (Math.abs(number) > limit) {
    context.addIssue({ code: "custom", path: [path], message: path === "latitude" ? "form.errors.latitudeRange" : "form.errors.longitudeRange" });
  }
}

export function branchFormSchema(isNew: boolean) {
  return branchFields.superRefine((values, context) => {
    if (values.isHeadOffice && values.parentBranchId) {
      context.addIssue({ code: "custom", path: ["parentBranchId"], message: "form.errors.headOfficeParent" });
    }

    if (isNew && !values.taxRegistrationNumber.trim()) {
      context.addIssue({ code: "custom", path: ["taxRegistrationNumber"], message: "form.errors.taxNumberRequired" });
    }

    if (isNew && !values.commercialRegistrationNumber.trim()) {
      context.addIssue({ code: "custom", path: ["commercialRegistrationNumber"], message: "form.errors.commercialNumberRequired" });
    }

    checkCoordinate(context, values.latitude, "latitude", 90);
    checkCoordinate(context, values.longitude, "longitude", 180);

    if (Boolean(values.latitude.trim()) !== Boolean(values.longitude.trim())) {
      context.addIssue({
        code: "custom",
        path: [values.latitude.trim() ? "longitude" : "latitude"],
        message: "form.errors.coordinatesPair",
      });
    }
  });
}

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
    taxRegistrationNumber: "",
    commercialRegistrationNumber: "",
    latitude: "",
    longitude: "",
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
    taxRegistrationNumber: "",
    commercialRegistrationNumber: "",
    latitude: coordinateText(branch.latitude),
    longitude: coordinateText(branch.longitude),
  };
}

/*
 * The position to send: both numbers, or
 * nothing (an empty pair).
 */
export function coordinatesOf(values: Pick<BranchFormValues, "latitude" | "longitude">): { latitude: number; longitude: number } | null {
  const latitude = parseCoordinate(values.latitude);
  const longitude = parseCoordinate(values.longitude);

  return latitude === null || longitude === null ? null : { latitude, longitude };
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

  // the position always goes as a pair; clearing both sends null + null
  const position = coordinatesOf(values);

  if ((position?.latitude ?? null) !== branch.latitude || (position?.longitude ?? null) !== branch.longitude) {
    patch.latitude = position?.latitude ?? null;
    patch.longitude = position?.longitude ?? null;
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

/*
 * ==========================================
 * CONTRACT TYPE (O1 §1–§2)
 * ==========================================
 *
 * The list filter lives in the URL: only a
 * known type is used (anything else would
 * be 422 INVALID_CONTRACT_TYPE).
 */
export function parseContractType(value: string | null | undefined): ContractType | undefined {
  return CONTRACT_TYPES.includes(value as ContractType) ? (value as ContractType) : undefined;
}

/*
 * 409 CONTRACT_TYPE_CHANGE_NEEDS_CONFIRMATION
 * { from, to }: the branch has posted
 * entries, so the change needs a reason.
 * null for any other error.
 */
export interface ContractTypeChange {
  from: ContractType | null;
  to: ContractType | null;
}

export function contractTypeChangeOf(error: { code: string | null; data?: unknown }): ContractTypeChange | null {
  if (error.code !== "CONTRACT_TYPE_CHANGE_NEEDS_CONFIRMATION") {
    return null;
  }

  const data = (error.data && typeof error.data === "object" ? error.data : {}) as Record<string, unknown>;
  const details = (data.details && typeof data.details === "object" ? data.details : {}) as Record<string, unknown>;

  return {
    from: parseContractType(String(data.from ?? details.from ?? "")) ?? null,
    to: parseContractType(String(data.to ?? details.to ?? "")) ?? null,
  };
}

export const CONTRACT_CHANGE_REASON_MAX = 500;

/*
 * The same patch, resent with the
 * confirmation and the reason.
 */
export function confirmContractTypeChange(
  patch: UpdateBranchRequestDto,
  reason: string,
): UpdateBranchRequestDto {
  return {
    ...patch,
    confirm_contract_type_change: true,
    contract_type_change_reason: reason.trim(),
  };
}

/*
 * What "?status=archived" answered, checked:
 * only branches really archived (archived_at,
 * or inactive) and not already in the live
 * list. A server that ignores the filter
 * sends the live list back — then nothing
 * passes and `ignored` says so.
 */
export function archivedFrom(
  answer: readonly Branch[] | undefined,
  live: readonly Branch[],
): { branches: Branch[]; ignored: boolean } {
  if (!answer || answer.length === 0) return { branches: [], ignored: false };

  const liveIds = new Set(live.map((branch) => branch.id));
  const branches = answer.filter(
    (branch) => !liveIds.has(branch.id) && !branch.isHeadOffice && (Boolean(branch.archivedAt) || branch.status !== "active"),
  );

  return {
    branches: branches.map((branch) => ({ ...branch, archivedAt: branch.archivedAt ?? branch.updatedAt ?? "archived" })),
    ignored: branches.length === 0,
  };
}
