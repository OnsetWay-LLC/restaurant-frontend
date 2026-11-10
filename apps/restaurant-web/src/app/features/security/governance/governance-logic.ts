/*
 * ==========================================
 * FIELD SECURITY, SEPARATION OF DUTIES AND
 * THE ROLE × PERMISSION MATRIX (W5 §3)
 * ==========================================
 */
export const GOV = {
  permissionView: "sec.permission.view",
  fieldConfigure: "sec.field_permission.configure",
  sodConfigure: "sec.sod_rule.configure",
  auditView: "sec.audit.view",
} as const;

// ---------- §3.1 field permissions ----------
export const FIELD_ACCESS = ["hidden", "masked", "read_only"] as const;

export type FieldAccess = (typeof FIELD_ACCESS)[number];

export const FIELD_RESOURCES = ["hr.employee", "hr.payroll", "crm.customer", "inv.item", "pur.supplier", "acc.account", "pos.order", "sec.user"] as const;

export interface FieldRule {
  id: string;
  resource: string;
  field_name: string;
  role_id: string;
  role_code: string | null;
  access: FieldAccess;
  note: string | null;
}

export interface FieldResource {
  key: string;
  fields: string[];
}

/*
 * The resources reply may be plain keys or
 * objects (`{ resource, fields }`): both work.
 */
export function toFieldResources(data: unknown): FieldResource[] {
  const list = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : [];

  return list
    .map((entry): FieldResource | null => {
      if (typeof entry === "string") return { key: entry, fields: [] };
      if (!entry || typeof entry !== "object") return null;

      const box = entry as Record<string, unknown>;
      const key = box.resource ?? box.key ?? box.code;
      const fields = Array.isArray(box.fields) ? box.fields.map((field) => (typeof field === "string" ? field : (field as { name?: unknown })?.name)).filter((field): field is string => typeof field === "string") : [];

      return typeof key === "string" ? { key, fields } : null;
    })
    .filter((entry): entry is FieldResource => entry !== null);
}

/*
 * i18n keys can't hold dots: "hr.employee" →
 * "hr_employee".
 */
export function resourceKey(resource: string): string {
  return resource.replace(/\./g, "_");
}

/*
 * "bank_account.iban" → "Bank account › Iban".
 */
export function humanizeField(name: string): string {
  return name
    .split(".")
    .map((part) => {
      const words = part.replace(/[_-]+/g, " ").trim();

      return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
    })
    .filter(Boolean)
    .join(" › ");
}

export function fieldNameProblem(name: string): string | null {
  const text = name.trim();

  if (!text) return "fields.errors.fieldRequired";
  if (!/^[a-zA-Z][a-zA-Z0-9_.]{0,99}$/.test(text)) return "fields.errors.fieldFormat";

  return null;
}

// ---------- §3.2 separation of duties ----------
export const SOD_MODES = ["block", "warn"] as const;

export type SodMode = (typeof SOD_MODES)[number];

export const SOD_TYPES = ["permission_pair", "same_document"] as const;

export type SodType = (typeof SOD_TYPES)[number];

export interface SodRule {
  id: string;
  code: string;
  name: string;
  description: string | null;
  rule_type: SodType;
  permission_a: string | null;
  permission_b: string | null;
  action_a: string | null;
  action_b: string | null;
  mode: SodMode;
  is_active: boolean;
}

export interface SodViolation {
  rule_code: string;
  outcome: "blocked" | "warned";
  actor_user_id: string | null;
  target_user_id: string | null;
  entity_key: string | null;
  action: string | null;
  details: unknown;
  occurred_at: string;
}

export interface SodConflict {
  userId: string | null;
  userName: string | null;
  ruleCode: string | null;
  ruleName: string | null;
  permissionA: string | null;
  permissionB: string | null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

/*
 * Shape not fixed by the contract (W5 §3.2
 * "users who hold both permissions now"):
 * read the usual names.
 */
export function toConflicts(data: unknown): SodConflict[] {
  const list = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : [];

  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    .map((box) => {
      const user = box.user && typeof box.user === "object" ? (box.user as Record<string, unknown>) : {};

      return {
        userId: text(box.user_id) ?? text(user.id),
        userName: text(box.user_name) ?? text(box.full_name) ?? text(box.username) ?? text(user.full_name) ?? text(user.username),
        ruleCode: text(box.rule_code),
        ruleName: text(box.rule_name),
        permissionA: text(box.permission_a),
        permissionB: text(box.permission_b),
      };
    });
}

/*
 * The rule's code is never typed or shown: it
 * is made from the name (upper snake case) +
 * a short random tail so two names never clash.
 */
export function sodCodeFromName(name: string, tail: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[^\w\s]/g, " ")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Za-z0-9_]/g, "")
    .toUpperCase()
    .slice(0, 40);

  return `${base || "SOD"}_${tail.toUpperCase()}`;
}

export interface SodValues {
  name: string;
  description: string;
  ruleType: SodType;
  permissionA: string;
  permissionB: string;
  actionA: string;
  actionB: string;
  mode: SodMode;
}

export const EMPTY_SOD: SodValues = {
  name: "",
  description: "",
  ruleType: "permission_pair",
  permissionA: "",
  permissionB: "",
  actionA: "",
  actionB: "",
  mode: "block",
};

const ACTION_PATTERN = /^(GET|POST|PUT|PATCH|DELETE) \/\S+$/;

export function sodProblems(values: SodValues): Partial<Record<keyof SodValues, string>> {
  const problems: Partial<Record<keyof SodValues, string>> = {};

  if (values.name.trim().length < 3) problems.name = "sod.errors.name";

  if (values.ruleType === "permission_pair") {
    if (!values.permissionA) problems.permissionA = "sod.errors.permission";
    if (!values.permissionB) problems.permissionB = "sod.errors.permission";
    if (values.permissionA && values.permissionA === values.permissionB) problems.permissionB = "sod.errors.samePermission";
  } else {
    if (!ACTION_PATTERN.test(values.actionA.trim())) problems.actionA = "sod.errors.action";
    if (!ACTION_PATTERN.test(values.actionB.trim())) problems.actionB = "sod.errors.action";
    if (!problems.actionB && values.actionA.trim() === values.actionB.trim()) problems.actionB = "sod.errors.sameAction";
  }

  return problems;
}

export function sodBody(values: SodValues, code: string) {
  const base = { code, name: values.name.trim(), rule_type: values.ruleType, mode: values.mode, ...(values.description.trim() ? { description: values.description.trim() } : {}) };

  return values.ruleType === "permission_pair"
    ? { ...base, permission_a: values.permissionA, permission_b: values.permissionB }
    : { ...base, action_a: values.actionA.trim(), action_b: values.actionB.trim() };
}

// ---------- §3.3 role × permission matrix ----------
export type Grant = "allow" | "deny";

export interface RoleMatrix {
  roles: { code: string; name: string }[];
  rows: { permission: string; name: string; module: string; grants: Record<string, Grant> }[];
}

export function filterMatrix(matrix: RoleMatrix, module: string | undefined, search: string): RoleMatrix["rows"] {
  const term = search.trim().toLowerCase();

  return matrix.rows.filter(
    (row) =>
      (!module || row.module === module) &&
      (!term || row.name.toLowerCase().includes(term) || row.permission.toLowerCase().includes(term)),
  );
}

export function matrixModules(matrix: RoleMatrix): string[] {
  return Array.from(new Set(matrix.rows.map((row) => row.module).filter(Boolean))).sort();
}

/*
 * How many permissions each role allows /
 * denies directly (for the column header).
 */
export function roleTotals(matrix: RoleMatrix): Record<string, { allow: number; deny: number }> {
  const totals: Record<string, { allow: number; deny: number }> = {};

  for (const role of matrix.roles) totals[role.code] = { allow: 0, deny: 0 };

  for (const row of matrix.rows) {
    for (const [code, grant] of Object.entries(row.grants)) {
      const entry = totals[code];

      if (entry) entry[grant] += 1;
    }
  }

  return totals;
}
