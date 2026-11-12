import {
  fromUnits,
  toUnits,
} from "../../../lib/money";

import {
  codeFromName,
} from "../../../lib/random-code";

import type {
  AccountRequestStatus,
  ContractLinkRule,
  ModuleCode,
  NameRow,
  OrgSettings,
  PolicyType,
} from "./governance-types";

/*
 * ==========================================
 * ORGANISATION GOVERNANCE — PURE LOGIC (N6)
 * ==========================================
 *
 * Validation returns i18n keys relative to
 * restaurant/organization → governance.
 * Bodies send only what the contract takes.
 */
export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";
export type Problems<K extends string> = Partial<Record<K, string>>;

// ---------- reading replies ----------
export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (!data || typeof data !== "object") return [];

  const box = data as Record<string, unknown>;
  const inner = ["items", "data", "rows", "results", "rules", "entries", "versions", "timeline"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export function pageOf<T>(data: unknown, page = 1, limit = 50): { items: T[]; total: number } {
  const items = listOf<T>(data);
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const total = typeof box.total === "number" && Number.isFinite(box.total) ? box.total : (page - 1) * limit + items.length;

  return { items, total };
}

export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

/*
 * name_ar for Arabic readers, else the English
 * name (falls back on whichever exists).
 */
export function localName(row: NameRow | null | undefined, language: string): string {
  if (!row) return "—";

  const ar = row.name_ar?.trim();
  const en = row.name_en?.trim();
  const plain = row.name?.trim();

  return (language.startsWith("ar") ? ar || en : en || ar) || plain || "—";
}

export function moduleLabel(modules: readonly ModuleCode[], code: string | null | undefined, language: string): string {
  if (!code) return "—";

  const found = modules.find((row) => row.code === code);

  return found ? localName({ name_ar: found.name_ar, name_en: found.name_en }, language) : code;
}

// ---------- small checks ----------
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isDay = (value: string | null | undefined): value is string => Boolean(value && DAY.test(value));

/*
 * A timestamp → its day part (for display).
 */
export const dayOf = (value: string | null | undefined): string => (value ? value.slice(0, 10) : "");

export function reasonProblem(reason: string, min = 3, max = 500): string | null {
  const length = reason.trim().length;

  if (length < min) return "errors.reasonShort";

  return length > max ? "errors.reasonLong" : null;
}

export function amountProblem(value: string): string | null {
  if (!value.trim()) return "errors.amountRequired";

  const units = toUnits(value);

  return units === null || units <= 0n ? "errors.amount" : null;
}

export const normalAmount = (value: string): string => fromUnits(toUnits(value) ?? 0n);

export function rangeProblem(from: string, to: string, toOptional = false): string | null {
  if (!isDay(from)) return "errors.dayRequired";
  if (!to) return toOptional ? null : "errors.dayRequired";
  if (!isDay(to)) return "errors.dayRequired";

  return to < from ? "errors.rangeOrder" : null;
}

const text = (value: string): string | undefined => value.trim() || undefined;

// ---------- status tones ----------
export const ACCOUNT_REQUEST_TONE: Record<string, Tone> = {
  pending_approval: "warning",
  approving: "info",
  approved: "success",
  rejected: "danger",
  cancelled: "neutral",
};

export const OVERRIDE_TONE: Record<string, Tone> = {
  pending: "warning",
  approved: "success",
  active: "success",
  rejected: "danger",
  ended: "neutral",
  expired: "neutral",
};

export const IC_TONE: Record<string, Tone> = {
  pending: "warning",
  posted: "success",
  failed: "danger",
  reversed: "neutral",
};

export const RECON_TONE: Record<string, Tone> = {
  matched: "success",
  variance: "warning",
  resolved: "info",
};

export const RUN_TONE: Record<string, Tone> = {
  draft: "neutral",
  posted: "success",
  superseded: "neutral",
  failed: "danger",
};

export const ACTIVATION_TONE: Record<string, Tone> = {
  active: "success",
  scheduled: "info",
  expired: "neutral",
  revoked: "danger",
};

export const HISTORY_TONE: Record<string, Tone> = {
  scheduled: "info",
  applied: "success",
  cancelled: "neutral",
};

export const toneOf = (map: Record<string, Tone>, status: string | null | undefined): Tone => (status && map[status]) || "neutral";

// ---------- §1 account requests ----------
export function accountRequestActions(status: AccountRequestStatus | string): { approve: boolean; reject: boolean; cancel: boolean } {
  const open = status === "pending_approval";

  return { approve: open, reject: open, cancel: open };
}

export interface AccountRequestValues {
  requesting_branch_id: string;
  proposed_parent_account_id: string;
  proposed_name_ar: string;
  proposed_name_en: string;
  proposed_normal_balance: string;
  proposed_statement: string;
  purpose: string;
}

export const emptyAccountRequest = (branchId = ""): AccountRequestValues => ({
  requesting_branch_id: branchId,
  proposed_parent_account_id: "",
  proposed_name_ar: "",
  proposed_name_en: "",
  proposed_normal_balance: "",
  proposed_statement: "",
  purpose: "",
});

export type AccountRequestField = "requesting_branch_id" | "proposed_parent_account_id" | "proposed_name_ar" | "proposed_name_en" | "purpose";

export function accountRequestProblems(values: AccountRequestValues): Problems<AccountRequestField> {
  const out: Problems<AccountRequestField> = {};

  if (!values.requesting_branch_id) out.requesting_branch_id = "errors.branchRequired";
  if (!values.proposed_parent_account_id) out.proposed_parent_account_id = "errors.parentAccountRequired";
  if (!values.proposed_name_ar.trim()) out.proposed_name_ar = "errors.nameRequired";
  else if (values.proposed_name_ar.trim().length > 200) out.proposed_name_ar = "errors.tooLong";
  if (values.proposed_name_en.trim().length > 200) out.proposed_name_en = "errors.tooLong";
  if (values.purpose.trim().length < 3) out.purpose = "errors.purposeRequired";
  else if (values.purpose.trim().length > 1000) out.purpose = "errors.tooLong";

  return out;
}

export function accountRequestBody(values: AccountRequestValues): Record<string, unknown> {
  return {
    requesting_branch_id: values.requesting_branch_id,
    proposed_parent_account_id: values.proposed_parent_account_id,
    proposed_name_ar: values.proposed_name_ar.trim(),
    proposed_name_en: text(values.proposed_name_en),
    proposed_normal_balance: values.proposed_normal_balance || undefined,
    proposed_statement: values.proposed_statement || undefined,
    purpose: values.purpose.trim(),
  };
}

/*
 * A 409 SIMILAR_ACCOUNT_EXISTS may list the
 * look-alike accounts: names only.
 */
export function similarAccountsOf(data: Record<string, unknown> | null | undefined, language: string): string[] {
  if (!data) return [];

  const lists = ["similar_accounts", "similar", "accounts", "matches"].map((key) => data[key]).filter(Array.isArray) as unknown[][];
  const single = data.similar_account ?? data.account;
  const rows = [...(lists[0] ?? []), ...(single && typeof single === "object" ? [single] : [])];

  return rows
    .map((row) => {
      if (!row || typeof row !== "object") return "";

      const box = row as Record<string, unknown>;
      const str = (key: string) => (typeof box[key] === "string" ? (box[key] as string) : null);
      const name = localName({ name: str("name") ?? str("account_name"), name_ar: str("name_ar"), name_en: str("name_en") }, language);
      const code = str("code") ?? str("account_code");

      return name === "—" ? "" : code ? `${code} · ${name}` : name;
    })
    .filter(Boolean);
}

// ---------- §2 policies ----------
const NUMBER = /^-?\d+(\.\d+)?$/;

/*
 * The typed value a policy_type takes, from
 * what the user wrote.
 */
export function parsePolicyValue(type: PolicyType, raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const value = raw.trim();

  switch (type) {
    case "boolean":
      if (value === "true") return { ok: true, value: true };
      if (value === "false") return { ok: true, value: false };

      return { ok: false, error: "errors.valueBoolean" };
    case "number":
      return NUMBER.test(value) ? { ok: true, value: Number(value) } : { ok: false, error: "errors.valueNumber" };
    case "percent": {
      if (!NUMBER.test(value)) return { ok: false, error: "errors.valueNumber" };

      const number = Number(value);

      return number < 0 || number > 100 ? { ok: false, error: "errors.valuePercent" } : { ok: true, value: number };
    }
    case "money":
      return toUnits(value) === null ? { ok: false, error: "errors.valueMoney" } : { ok: true, value: normalAmount(value) };
    case "json":
      if (!value) return { ok: false, error: "errors.valueJson" };

      try {
        return { ok: true, value: JSON.parse(value) as unknown };
      } catch {
        return { ok: false, error: "errors.valueJson" };
      }
    default:
      return value ? { ok: true, value: raw } : { ok: false, error: "errors.valueRequired" };
  }
}

/*
 * A stored value → the text an input shows.
 */
export function policyValueText(type: PolicyType | string | undefined, value: unknown): string {
  if (value === null || value === undefined) return "";
  if (type === "json" || (typeof value === "object" && value !== null)) {
    try {
      return JSON.stringify(value, null, type === "json" ? 2 : undefined);
    } catch {
      return "";
    }
  }

  return String(value);
}

export const POLICY_KEY = /^[a-z][a-z0-9_.]{1,99}$/;

export interface PolicyValues {
  policy_key: string;
  policy_type: PolicyType;
  value: string;
  description: string;
  effective_from: string;
  reason: string;
}

export const emptyPolicy = (): PolicyValues => ({ policy_key: "", policy_type: "number", value: "", description: "", effective_from: "", reason: "" });

export type PolicyField = "policy_key" | "value" | "effective_from" | "description";

export function policyProblems(values: PolicyValues, isNew: boolean): Problems<PolicyField> {
  const out: Problems<PolicyField> = {};

  if (isNew && !POLICY_KEY.test(values.policy_key.trim())) out.policy_key = "errors.policyKey";

  const parsed = parsePolicyValue(values.policy_type, values.value);

  if (!parsed.ok) out.value = parsed.error;
  if (values.effective_from && !isDay(values.effective_from)) out.effective_from = "errors.dayRequired";
  if (values.description.trim().length > 500) out.description = "errors.tooLong";

  return out;
}

export function policyBody(values: PolicyValues, isNew: boolean): Record<string, unknown> {
  const parsed = parsePolicyValue(values.policy_type, values.value);
  const value = parsed.ok ? parsed.value : null;

  if (isNew) {
    return {
      policy_key: values.policy_key.trim(),
      policy_type: values.policy_type,
      value,
      description: text(values.description),
      effective_from: values.effective_from || undefined,
    };
  }

  return {
    value,
    effective_from: values.effective_from || undefined,
    description: text(values.description),
    reason: text(values.reason),
  };
}

export function overrideActions(status: string): { approve: boolean; reject: boolean; end: boolean; extend: boolean } {
  const pending = status === "pending";
  const live = status === "approved" || status === "active";

  return { approve: pending, reject: pending, end: live, extend: live };
}

export interface OverrideValues {
  branch_id: string;
  override_value: string;
  reason: string;
  effective_from: string;
  expires_at: string;
  include_descendants: boolean;
}

export type OverrideField = "branch_id" | "override_value" | "reason" | "effective_from" | "expires_at";

export function overrideProblems(values: OverrideValues, type: PolicyType): Problems<OverrideField> {
  const out: Problems<OverrideField> = {};

  if (!values.branch_id) out.branch_id = "errors.branchRequired";

  const parsed = parsePolicyValue(type, values.override_value);

  if (!parsed.ok) out.override_value = parsed.error;

  const reason = reasonProblem(values.reason);

  if (reason) out.reason = reason;

  const range = rangeProblem(values.effective_from, values.expires_at, true);

  if (range === "errors.rangeOrder") out.expires_at = range;
  else if (range) out.effective_from = range;

  return out;
}

export function overrideBody(values: OverrideValues, type: PolicyType): Record<string, unknown> {
  const parsed = parsePolicyValue(type, values.override_value);

  return {
    branch_id: values.branch_id,
    override_value: parsed.ok ? parsed.value : null,
    reason: values.reason.trim(),
    effective_from: values.effective_from,
    expires_at: values.expires_at || undefined,
    include_descendants: values.include_descendants,
  };
}

// ---------- trees (cost centers, dimension values, hierarchy) ----------
/*
 * A reply may come nested (`children`) or flat:
 * always hand back a flat list with the parent
 * link read from `parentKey`.
 */
export function flattenTree<T extends { id: string; children?: T[] }>(rows: readonly T[], parentKey: keyof T): T[] {
  const out: T[] = [];
  const walk = (list: readonly T[], parent: string | null) => {
    for (const row of list) {
      const { children, ...rest } = row;
      const ownParent = rest[parentKey as keyof typeof rest] as unknown;

      out.push({ ...(rest as unknown as T), [parentKey]: (typeof ownParent === "string" && ownParent) || parent });
      if (Array.isArray(children) && children.length) walk(children, row.id);
    }
  };

  walk(rows, null);

  return out;
}

/*
 * Rows whose parent isn't in the list become
 * roots (so nothing disappears).
 */
export function parentWithin<T extends { id: string }>(rows: readonly T[], parentOf: (row: T) => string | null | undefined): Map<string, string | null> {
  const ids = new Set(rows.map((row) => row.id));
  const out = new Map<string, string | null>();

  for (const row of rows) {
    const parent = parentOf(row) ?? null;

    out.set(row.id, parent && ids.has(parent) && parent !== row.id ? parent : null);
  }

  return out;
}

export function depthOf(parents: Map<string, string | null>, id: string): number {
  let depth = 1;
  let current = parents.get(id) ?? null;
  const seen = new Set([id]);

  while (current && !seen.has(current)) {
    seen.add(current);
    depth += 1;
    current = parents.get(current) ?? null;
  }

  return depth;
}

/*
 * The row and everything under it — never a
 * valid new parent (it would make a loop).
 */
export function subtreeOf(parents: Map<string, string | null>, id: string): Set<string> {
  const out = new Set([id]);
  let grew = true;

  while (grew) {
    grew = false;

    for (const [child, parent] of parents) {
      if (parent && out.has(parent) && !out.has(child)) {
        out.add(child);
        grew = true;
      }
    }
  }

  return out;
}

/*
 * How deep the subtree under `id` goes (1 =
 * just itself).
 */
export function heightOf(parents: Map<string, string | null>, id: string): number {
  const subtree = subtreeOf(parents, id);
  let max = 1;

  for (const node of subtree) {
    let depth = 1;
    let current = node;

    while (current !== id) {
      current = parents.get(current) ?? id;
      depth += 1;
    }

    max = Math.max(max, depth);
  }

  return max;
}

/*
 * Parents a row may move under: not itself or
 * its subtree, and the result stays within
 * `maxDepth` levels.
 */
export function allowedParents<T extends { id: string }>(rows: readonly T[], parents: Map<string, string | null>, movingId: string | null, maxDepth: number): T[] {
  const blocked = movingId ? subtreeOf(parents, movingId) : new Set<string>();
  const height = movingId ? heightOf(parents, movingId) : 1;

  return rows.filter((row) => !blocked.has(row.id) && depthOf(parents, row.id) + height <= maxDepth);
}

export const COST_CENTER_MAX_DEPTH = 8;

/*
 * Hidden business code made from the name
 * (never typed, never shown).
 */
export const hiddenCode = (name: string, prefix: string, attempt = 0): string => codeFromName(name, { prefix, attempt, max: 30 });

// ---------- §3 cost centers ----------
export interface CostCenterValues {
  branch_id: string;
  parent_cost_center_id: string;
  name_ar: string;
  name_en: string;
  description: string;
}

export type CostCenterField = "branch_id" | "name_ar" | "name_en" | "description";

export function costCenterProblems(values: CostCenterValues): Problems<CostCenterField> {
  const out: Problems<CostCenterField> = {};

  if (!values.branch_id) out.branch_id = "errors.branchRequired";
  if (!values.name_ar.trim()) out.name_ar = "errors.nameRequired";
  else if (values.name_ar.trim().length > 150) out.name_ar = "errors.tooLong";
  if (values.name_en.trim().length > 150) out.name_en = "errors.tooLong";
  if (values.description.trim().length > 500) out.description = "errors.tooLong";

  return out;
}

export function costCenterBody(values: CostCenterValues, before: { parent_cost_center_id?: string | null; name_ar?: string | null; name_en?: string | null; description?: string | null } | null, code: string): Record<string, unknown> {
  if (!before) {
    return {
      branch_id: values.branch_id,
      parent_cost_center_id: values.parent_cost_center_id || undefined,
      code,
      name_ar: values.name_ar.trim(),
      name_en: text(values.name_en),
      description: text(values.description),
    };
  }

  const out: Record<string, unknown> = {};

  if (values.name_ar.trim() !== (before.name_ar ?? "")) out.name_ar = values.name_ar.trim();
  if (values.name_en.trim() !== (before.name_en ?? "")) out.name_en = values.name_en.trim() || null;
  if (values.description.trim() !== (before.description ?? "")) out.description = values.description.trim() || null;
  if ((values.parent_cost_center_id || null) !== (before.parent_cost_center_id ?? null)) out.parent_cost_center_id = values.parent_cost_center_id || null;

  return out;
}

// ---------- §4 dimensions ----------
export interface NamedValues {
  name_ar: string;
  name_en: string;
  description: string;
}

export type NamedField = "name_ar" | "name_en" | "description";

export function namedProblems(values: NamedValues): Problems<NamedField> {
  const out: Problems<NamedField> = {};

  if (!values.name_ar.trim()) out.name_ar = "errors.nameRequired";
  else if (values.name_ar.trim().length > 150) out.name_ar = "errors.tooLong";
  if (values.name_en.trim().length > 150) out.name_en = "errors.tooLong";
  if (values.description.trim().length > 500) out.description = "errors.tooLong";

  return out;
}

// ---------- §4 dimension tags ----------
/*
 * What can carry dimension values. The
 * contract leaves entity_type open; these
 * are the organisation's own records that
 * have a picker here.
 */
export const DIMENSION_TAG_ENTITIES = ["branch", "cost_center"] as const;

export type DimensionTagEntity = (typeof DIMENSION_TAG_ENTITIES)[number];

/*
 * GET /dimension-tags: the reply's shape isn't
 * fixed — `value_ids[]`, a list of tags with
 * `value_id`, or the values themselves.
 */
export function tagValueIds(data: unknown): string[] {
  const box = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const direct = box?.value_ids;

  if (Array.isArray(direct)) return [...new Set(direct.filter((id): id is string => typeof id === "string" && id !== ""))];

  const rows = listOf<unknown>(box?.tags ?? data);
  const ids = rows.map((row) => {
    if (typeof row === "string") return row;
    if (!row || typeof row !== "object") return "";

    const item = row as Record<string, unknown>;
    const id = item.value_id ?? item.dimension_value_id ?? item.id;

    return typeof id === "string" ? id : "";
  });

  return [...new Set(ids.filter(Boolean))];
}

export function sameIdSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;

  const set = new Set(a);

  return b.every((id) => set.has(id));
}

/*
 * One dimension's ticks replace only that
 * dimension's part of the picked values.
 */
export function replaceDimensionPick(picked: readonly string[], dimensionValueIds: readonly string[], next: readonly string[]): string[] {
  const own = new Set(dimensionValueIds);

  return [...picked.filter((id) => !own.has(id)), ...next.filter((id) => own.has(id))];
}

// ---------- §5 intercompany ----------
export interface IcValues {
  from_branch_id: string;
  to_branch_id: string;
  amount: string;
  transaction_type: string;
  from_account_id: string;
  to_account_id: string;
  entry_date: string;
  description: string;
}

export type IcField = "from_branch_id" | "to_branch_id" | "amount" | "transaction_type" | "from_account_id" | "to_account_id" | "entry_date" | "description";

export function icProblems(values: IcValues): Problems<IcField> {
  const out: Problems<IcField> = {};

  if (!values.from_branch_id) out.from_branch_id = "errors.branchRequired";
  if (!values.to_branch_id) out.to_branch_id = "errors.branchRequired";
  else if (values.to_branch_id === values.from_branch_id) out.to_branch_id = "errors.sameBranch";

  const amount = amountProblem(values.amount);

  if (amount) out.amount = amount;
  if (!values.transaction_type) out.transaction_type = "errors.typeRequired";
  if (!values.from_account_id) out.from_account_id = "errors.accountRequired";
  if (!values.to_account_id) out.to_account_id = "errors.accountRequired";
  if (values.entry_date && !isDay(values.entry_date)) out.entry_date = "errors.dayRequired";
  if (values.description.trim().length > 500) out.description = "errors.tooLong";

  return out;
}

export function icBody(values: IcValues, currency: string | null | undefined): Record<string, unknown> {
  return {
    from_branch_id: values.from_branch_id,
    to_branch_id: values.to_branch_id,
    amount: normalAmount(values.amount),
    currency_code: currency || undefined,
    transaction_type: values.transaction_type,
    from_account_id: values.from_account_id,
    to_account_id: values.to_account_id,
    entry_date: values.entry_date || undefined,
    description: text(values.description),
  };
}

export function icActions(status: string): { reverse: boolean; retry: boolean } {
  return { reverse: status === "posted", retry: status === "failed" };
}

/*
 * Same branch currency on both sides
 * (currency conversion is deferred in N6).
 */
export function icCurrencyOf(from: { currencyCode?: string } | undefined, to: { currencyCode?: string } | undefined): { currency: string | null; mismatch: boolean } {
  const a = from?.currencyCode ?? null;
  const b = to?.currencyCode ?? null;

  return { currency: a ?? b, mismatch: Boolean(a && b && a !== b) };
}

// ---------- §6 consolidation ----------
export interface StatementRow {
  key: string;
  label: string;
  amount: string | null;
  memo: boolean;
  depth: number;
  total: boolean;
}

export interface StatementSection {
  key: string;
  rows: StatementRow[];
}

function rowOf(raw: unknown, index: number, language: string): StatementRow | null {
  if (!raw || typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;
  const str = (key: string) => (typeof box[key] === "string" && (box[key] as string).trim() ? (box[key] as string) : null);
  const amount = ["amount", "balance", "total", "value", "net"].map((key) => box[key]).find((value) => typeof value === "string" || typeof value === "number");
  const kind = str("row_type") ?? str("kind") ?? str("type") ?? "";
  const name = localName({ name: str("account_name") ?? str("label") ?? str("name") ?? str("line"), name_ar: str("account_name_ar") ?? str("name_ar"), name_en: str("account_name_en") ?? str("name_en") }, language);
  const code = str("account_code") ?? str("code");

  return {
    key: String(box.id ?? box.account_id ?? `${index}`),
    label: code && name !== "—" ? `${code} · ${name}` : name !== "—" ? name : code ?? "—",
    amount: amount === undefined ? null : String(amount),
    memo: kind === "balance_memo" || box.is_memo === true || box.balance_memo === true,
    depth: typeof box.level === "number" ? Math.max(0, box.level - 1) : typeof box.depth === "number" ? box.depth : 0,
    total: kind === "total" || kind === "subtotal" || box.is_total === true,
  };
}

/*
 * Statements come as { section: rows[] } or a
 * flat list with a `section`/`statement` field:
 * group them either way.
 */
export function statementSections(data: unknown, language: string): StatementSection[] {
  if (Array.isArray(data)) {
    const groups = new Map<string, StatementRow[]>();

    data.forEach((raw, index) => {
      const box = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const section = String(box.section ?? box.statement ?? box.statement_type ?? "lines");
      const row = rowOf(raw, index, language);

      if (!row) return;
      if (!groups.has(section)) groups.set(section, []);
      groups.get(section)?.push(row);
    });

    return [...groups].map(([key, rows]) => ({ key, rows }));
  }

  if (!data || typeof data !== "object") return [];

  const box = data as Record<string, unknown>;
  const inner = box.statements && typeof box.statements === "object" ? box.statements : null;

  if (inner) return statementSections(inner, language);

  return Object.entries(box)
    .filter(([, value]) => Array.isArray(value) || (value && typeof value === "object" && Array.isArray((value as Record<string, unknown>).lines)))
    .map(([key, value]) => {
      const list = (Array.isArray(value) ? value : (value as Record<string, unknown>).lines) as unknown[];

      return { key, rows: list.map((raw, index) => rowOf(raw, index, language)).filter((row): row is StatementRow => row !== null) };
    });
}

export interface RunValues {
  period_start: string;
  period_end: string;
  mode: "draft" | "posted";
  branch_ids: string[];
  root_branch_id: string;
  notes: string;

  /*
   * O1 §3: owned (owned + managed, the
   * default) / all / franchise. The server
   * ignores it when branch_ids are sent, so
   * it's only sent without them. Optional so
   * older callers keep working.
   */
  ownership_scope?: RunOwnershipScope;
}

export const RUN_OWNERSHIP_SCOPES = ["owned", "all", "franchise"] as const;

export type RunOwnershipScope = (typeof RUN_OWNERSHIP_SCOPES)[number];

export type RunField = "period_start" | "period_end" | "notes";

export function runProblems(values: RunValues): Problems<RunField> {
  const out: Problems<RunField> = {};
  const range = rangeProblem(values.period_start, values.period_end);

  if (range === "errors.rangeOrder") out.period_end = range;
  else if (range) out[isDay(values.period_start) ? "period_end" : "period_start"] = range;
  if (values.notes.trim().length > 500) out.notes = "errors.tooLong";

  return out;
}

export function runBody(values: RunValues, confirmNewVersion = false): Record<string, unknown> {
  return {
    period_start: values.period_start,
    period_end: values.period_end,
    mode: values.mode,
    branch_ids: values.branch_ids.length ? values.branch_ids : undefined,
    root_branch_id: values.root_branch_id || undefined,
    confirm_new_version: confirmNewVersion || undefined,
    ownership_scope: values.branch_ids.length ? undefined : (values.ownership_scope ?? "owned"),
    notes: text(values.notes),
  };
}

// ---------- §7 activations ----------
export interface ActivationValues {
  branch_ids: string[];
  module_codes: string[];
  activated_from: string;
  activated_to: string;
  notes: string;
}

export type ActivationField = "branch_ids" | "module_codes" | "activated_from" | "activated_to" | "notes";

export function activationProblems(values: ActivationValues): Problems<ActivationField> {
  const out: Problems<ActivationField> = {};

  if (!values.branch_ids.length) out.branch_ids = "errors.branchRequired";
  if (!values.module_codes.length) out.module_codes = "errors.moduleRequired";

  const range = rangeProblem(values.activated_from, values.activated_to, true);

  if (range === "errors.rangeOrder") out.activated_to = range;
  else if (range) out.activated_from = range;
  if (values.notes.trim().length > 500) out.notes = "errors.tooLong";

  return out;
}

/*
 * One branch × one module → POST /activations;
 * anything more → POST /activations/bulk (which
 * takes no notes).
 */
export function activationRequest(values: ActivationValues): { bulk: boolean; body: Record<string, unknown> } {
  const single = values.branch_ids.length === 1 && values.module_codes.length === 1;

  if (single) {
    return {
      bulk: false,
      body: {
        branch_id: values.branch_ids[0],
        module_code: values.module_codes[0],
        activated_from: values.activated_from,
        activated_to: values.activated_to || undefined,
        notes: text(values.notes),
      },
    };
  }

  return {
    bulk: true,
    body: {
      branch_ids: values.branch_ids,
      module_codes: values.module_codes,
      activated_from: values.activated_from,
      activated_to: values.activated_to || undefined,
    },
  };
}

export const activationRevocable = (status: string | null | undefined): boolean => status !== "revoked" && status !== "expired";

// ---------- §8 hierarchy ----------
export interface RestructureValues {
  new_parent_branch_id: string;
  effective_date: string;
  reason: string;
}

export function restructureProblems(values: RestructureValues, today: string): Problems<"new_parent_branch_id" | "effective_date" | "reason"> {
  const out: Problems<"new_parent_branch_id" | "effective_date" | "reason"> = {};

  if (!values.new_parent_branch_id) out.new_parent_branch_id = "errors.parentBranchRequired";
  if (!isDay(values.effective_date)) out.effective_date = "errors.dayRequired";
  else if (values.effective_date < today) out.effective_date = "errors.pastDay";
  if (values.reason.trim().length > 500) out.reason = "errors.tooLong";

  return out;
}

/*
 * today = applies now; later = scheduled.
 */
export const restructureMode = (effectiveDate: string, today: string): "now" | "scheduled" => (effectiveDate > today ? "scheduled" : "now");

export function ruleAllowed(rules: readonly ContractLinkRule[], parent: string, child: string): boolean {
  return rules.find((rule) => rule.parent_contract_type === parent && rule.child_contract_type === child)?.is_allowed ?? false;
}

/*
 * Every parent × child pair, so the PUT sends
 * the whole matrix.
 */
export function ruleMatrix(rules: readonly ContractLinkRule[], types: readonly string[]): ContractLinkRule[] {
  return types.flatMap((parent) => types.map((child) => ({ parent_contract_type: parent, child_contract_type: child, is_allowed: ruleAllowed(rules, parent, child) })));
}

export function toggleRule(rules: readonly ContractLinkRule[], parent: string, child: string): ContractLinkRule[] {
  return rules.map((rule) => (rule.parent_contract_type === parent && rule.child_contract_type === child ? { ...rule, is_allowed: !rule.is_allowed } : rule));
}

// ---------- §9 tax identities ----------
export interface TaxIdentityValues {
  legal_name: string;
  tax_registration_no: string;
  commercial_registration_no: string;
  country_code: string;
  valid_from: string;
  valid_to: string;
}

export type TaxIdentityField = keyof TaxIdentityValues;

/*
 * Number formats are assumptions the server
 * may change (§9): only length is checked.
 */
export function taxIdentityProblems(values: TaxIdentityValues, isNew: boolean): Problems<TaxIdentityField> {
  const out: Problems<TaxIdentityField> = {};

  if (!values.legal_name.trim()) out.legal_name = "errors.nameRequired";
  else if (values.legal_name.trim().length > 200) out.legal_name = "errors.tooLong";

  if (isNew) {
    if (!values.tax_registration_no.trim()) out.tax_registration_no = "errors.taxNoRequired";
    else if (values.tax_registration_no.trim().length > 50) out.tax_registration_no = "errors.tooLong";
    if (values.commercial_registration_no.trim().length > 50) out.commercial_registration_no = "errors.tooLong";
    if (!/^[A-Z]{2}$/.test(values.country_code.trim().toUpperCase())) out.country_code = "errors.countryRequired";
  }

  const range = rangeProblem(values.valid_from, values.valid_to, true);

  if (range === "errors.rangeOrder") out.valid_to = range;
  else if (range && isNew) out.valid_from = range;

  return out;
}

export function taxIdentityBody(values: TaxIdentityValues, before: { legal_name: string; valid_to?: string | null } | null): Record<string, unknown> {
  if (!before) {
    return {
      legal_name: values.legal_name.trim(),
      tax_registration_no: values.tax_registration_no.trim(),
      commercial_registration_no: text(values.commercial_registration_no),
      country_code: values.country_code.trim().toUpperCase(),
      valid_from: values.valid_from,
      valid_to: values.valid_to || undefined,
    };
  }

  const out: Record<string, unknown> = {};

  if (values.legal_name.trim() !== before.legal_name) out.legal_name = values.legal_name.trim();
  if ((values.valid_to || null) !== (before.valid_to ?? null)) out.valid_to = values.valid_to || null;

  return out;
}

// ---------- §10 settings ----------
export interface SettingsValues {
  account_request_sla_hours: string;
  activation_notice_days: string;
  enforce_activation: boolean;
  ic_auto_reconcile: boolean;
  ic_reconcile_day: string;
  ic_variance_tolerance: string;
  tax_identity_notice_days: string;
  max_dimensions: string;
}

const numText = (value: number | null | undefined) => (typeof value === "number" ? String(value) : "");

export function settingsValues(settings: OrgSettings | null | undefined): SettingsValues {
  return {
    account_request_sla_hours: numText(settings?.account_request_sla_hours),
    activation_notice_days: numText(settings?.activation_notice_days),
    enforce_activation: settings?.enforce_activation ?? false,
    ic_auto_reconcile: settings?.ic_auto_reconcile ?? false,
    ic_reconcile_day: numText(settings?.ic_reconcile_day),
    ic_variance_tolerance: settings?.ic_variance_tolerance ?? "",
    tax_identity_notice_days: numText(settings?.tax_identity_notice_days),
    max_dimensions: numText(settings?.max_dimensions),
  };
}

export type SettingsField = "account_request_sla_hours" | "activation_notice_days" | "ic_reconcile_day" | "ic_variance_tolerance" | "tax_identity_notice_days" | "max_dimensions";

const WHOLE = /^\d{1,6}$/;

export function settingsProblems(values: SettingsValues): Problems<SettingsField> {
  const out: Problems<SettingsField> = {};
  const whole: SettingsField[] = ["account_request_sla_hours", "activation_notice_days", "tax_identity_notice_days", "max_dimensions"];

  for (const field of whole) {
    if (values[field] && !WHOLE.test(values[field])) out[field] = "errors.wholeNumber";
  }

  if (values.ic_reconcile_day && (!WHOLE.test(values.ic_reconcile_day) || Number(values.ic_reconcile_day) < 1 || Number(values.ic_reconcile_day) > 28)) out.ic_reconcile_day = "errors.reconcileDay";
  if (values.ic_variance_tolerance) {
    const units = toUnits(values.ic_variance_tolerance);

    if (units === null || units < 0n) out.ic_variance_tolerance = "errors.valueMoney";
  }

  return out;
}

/*
 * Only the fields that changed.
 */
export function settingsBody(values: SettingsValues, before: SettingsValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const numbers: SettingsField[] = ["account_request_sla_hours", "activation_notice_days", "ic_reconcile_day", "tax_identity_notice_days", "max_dimensions"];

  for (const field of numbers) {
    if (values[field] !== before[field] && values[field] !== "") out[field] = Number(values[field]);
  }

  if (values.ic_variance_tolerance !== before.ic_variance_tolerance && values.ic_variance_tolerance !== "") out.ic_variance_tolerance = normalAmount(values.ic_variance_tolerance);
  if (values.enforce_activation !== before.enforce_activation) out.enforce_activation = values.enforce_activation;
  if (values.ic_auto_reconcile !== before.ic_auto_reconcile) out.ic_auto_reconcile = values.ic_auto_reconcile;

  return out;
}

export interface HierarchyRow {
  id: string;
  parentId: string | null;
  name: string | null;
  isHeadOffice: boolean;
  contractType: string | null;
}

/*
 * GET /hierarchy may be nested or flat, keyed
 * by id or branch_id.
 */
export function hierarchyRows(nodes: readonly { id?: string; branch_id?: string; name?: string | null; parent_branch_id?: string | null; is_head_office?: boolean; contract_type?: string | null; children?: unknown[] }[]): HierarchyRow[] {
  const out: HierarchyRow[] = [];
  const walk = (list: readonly (typeof nodes)[number][], parent: string | null) => {
    for (const node of list) {
      const id = node.branch_id ?? node.id;

      if (!id) continue;

      out.push({ id, parentId: node.parent_branch_id ?? parent, name: node.name ?? null, isHeadOffice: Boolean(node.is_head_office), contractType: node.contract_type ?? null });
      if (Array.isArray(node.children)) walk(node.children as (typeof nodes)[number][], id);
    }
  };

  walk(nodes, null);

  return out;
}

/*
 * ==========================================
 * OWNERSHIP LINKING RULES (N6, O1)
 * ==========================================
 *
 * Rows = the parent's ownership type, columns =
 * the child's. A pair the rules don't list is
 * allowed (the server stays the judge); a pair
 * listed with is_allowed=false is not.
 */
export function linkAllowed(rules: readonly ContractLinkRule[], parentType: string | null | undefined, childType: string | null | undefined): boolean {
  if (!parentType || !childType) return true;

  const rule = rules.find((row) => row.parent_contract_type === parentType && row.child_contract_type === childType);

  return rule ? rule.is_allowed : true;
}

/*
 * The first broken pair when a branch of type
 * `type` sits under `parentType` and has
 * children of `childTypes` (edit / create /
 * move), or null.
 */
export function linkRuleProblem(
  rules: readonly ContractLinkRule[],
  type: string | null | undefined,
  parentType: string | null | undefined,
  childTypes: readonly (string | null | undefined)[] = [],
): { parent: string; child: string } | null {
  if (parentType && type && !linkAllowed(rules, parentType, type)) return { parent: parentType, child: type };

  for (const childType of childTypes) {
    if (type && childType && !linkAllowed(rules, type, childType)) return { parent: type, child: childType };
  }

  return null;
}
