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

  /*
   * false = the field isn't in the catalog
   * (old rule or a typo): it hides nothing.
   */
  field_known?: boolean;
}

export const FIELD_TYPES = ["string", "number", "money", "date", "boolean"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_GROUPS = ["financial", "personal", "contact", "employment", "account", "customer", "stock", "marketing", "compliance", "general"] as const;

export interface CatalogField {
  name: string;
  labelAr: string | null;
  labelEn: string | null;
  group: string;
  type: FieldType;
  sensitive: boolean;
  maskable: boolean;
}

export interface FieldResource {
  key: string;
  labelAr: string | null;
  labelEn: string | null;
  fields: CatalogField[];
}

const fieldText = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

function toCatalogField(raw: unknown): CatalogField | null {
  if (typeof raw === "string") return { name: raw, labelAr: null, labelEn: null, group: "general", type: "string", sensitive: false, maskable: true };
  if (!raw || typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;
  const name = fieldText(box.field_name) ?? fieldText(box.name);

  if (!name) return null;

  const type = (FIELD_TYPES as readonly string[]).includes(String(box.type)) ? (box.type as FieldType) : "string";

  return {
    name,
    labelAr: fieldText(box.label_ar),
    labelEn: fieldText(box.label_en),
    group: fieldText(box.group) ?? "general",
    type,
    sensitive: box.sensitive === true,
    maskable: typeof box.maskable === "boolean" ? box.maskable : type === "string",
  };
}

/*
 * GET /security/field-permissions/resources
 * (catalog, 2026-11-15): each resource with
 * its protectable fields. Plain keys still
 * read (older servers).
 */
export function toFieldResources(data: unknown): FieldResource[] {
  const list = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : [];

  return list
    .map((entry): FieldResource | null => {
      if (typeof entry === "string") return { key: entry, labelAr: null, labelEn: null, fields: [] };
      if (!entry || typeof entry !== "object") return null;

      const box = entry as Record<string, unknown>;
      const key = fieldText(box.resource) ?? fieldText(box.key) ?? fieldText(box.code);
      const fields = Array.isArray(box.fields) ? box.fields.map(toCatalogField).filter((field): field is CatalogField => field !== null) : [];

      return key ? { key, labelAr: fieldText(box.label_ar), labelEn: fieldText(box.label_en), fields } : null;
    })
    .filter((entry): entry is FieldResource => entry !== null);
}

export const labelIn = (row: { labelAr: string | null; labelEn: string | null }, language: string): string | null =>
  language.startsWith("ar") ? row.labelAr ?? row.labelEn : row.labelEn ?? row.labelAr;

export function findField(resources: readonly FieldResource[], resource: string, field: string): CatalogField | null {
  return resources.find((entry) => entry.key === resource)?.fields.find((item) => item.name === field) ?? null;
}

/*
 * Masked works on text fields only
 * (FIELD_NOT_MASKABLE otherwise).
 */
export function accessAllowed(access: FieldAccess, fields: readonly (CatalogField | null)[]): boolean {
  return access !== "masked" || fields.every((field) => !field || field.maskable);
}

/*
 * Fields grouped (catalog order of groups),
 * sensitive ones first in each group.
 */
export function groupFields(fields: readonly CatalogField[]): { group: string; fields: CatalogField[] }[] {
  const order = (group: string) => {
    const at = (FIELD_GROUPS as readonly string[]).indexOf(group);

    return at === -1 ? FIELD_GROUPS.length : at;
  };
  const groups = new Map<string, CatalogField[]>();

  for (const field of fields) groups.set(field.group, [...(groups.get(field.group) ?? []), field]);

  return [...groups.entries()]
    .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
    .map(([group, list]) => ({ group, fields: [...list].sort((a, b) => Number(b.sensitive) - Number(a.sensitive)) }));
}

/*
 * One rule per field × role; pairs that
 * already have a rule are skipped (409
 * FIELD_PERMISSION_EXISTS otherwise).
 */
export function ruleRequests(resource: string, fields: readonly string[], roleIds: readonly string[], access: FieldAccess, note: string, existing: readonly FieldRule[]) {
  const taken = new Set(existing.filter((rule) => rule.resource === resource).map((rule) => `${rule.field_name}|${rule.role_id}`));
  const bodies = [];
  let skipped = 0;

  for (const field of fields) {
    for (const roleId of roleIds) {
      if (taken.has(`${field}|${roleId}`)) {
        skipped += 1;
        continue;
      }

      bodies.push({ resource, field_name: field, role_id: roleId, access, ...(note.trim() ? { note: note.trim() } : {}) });
    }
  }

  return { bodies, skipped };
}

/*
 * What the role will see (for the preview).
 */
export function maskPreview(type: FieldType): string {
  return type === "string" ? "••••••34" : "—";
}

/*
 * i18n keys can't hold dots: "hr.employee" →
 * "hr_employee".
 */
export function resourceKey(resource: string): string {
  return resource.replace(/\./g, "_");
}

/*
 * A field the catalog doesn't name (old rule):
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


// ---------- §3.2 separation of duties ----------
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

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

  /*
   * 2026-11-15: names in both languages
   * (preset rules; null on rules made by
   * users → show `name`), and whether the
   * steps / permissions are known (false =
   * the rule does nothing).
   */
  name_ar?: string | null;
  name_en?: string | null;
  description_ar?: string | null;
  description_en?: string | null;
  actions_known?: boolean | null;
  permissions_known?: boolean | null;
}

export const SOD_STAGES = ["create", "submit", "approve", "post", "pay", "void", "reverse", "other"] as const;

export interface SodAction {
  action: string;
  stage: string;
  labelAr: string | null;
  labelEn: string | null;
}

export interface SodDocument {
  key: string;
  labelAr: string | null;
  labelEn: string | null;
  actions: SodAction[];
}

const stageOrder = (stage: string) => {
  const at = (SOD_STAGES as readonly string[]).indexOf(stage);

  return at === -1 ? SOD_STAGES.length : at;
};

export const sortActions = (actions: readonly SodAction[]) => [...actions].sort((a, b) => stageOrder(a.stage) - stageOrder(b.stage));

/*
 * GET /security/sod-actions: documents and
 * the steps a same-document rule can use.
 */
export function toSodDocuments(data: unknown): SodDocument[] {
  const list = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : [];

  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry) && typeof entry === "object")
    .map((box) => ({
      key: text(box.document) ?? "",
      labelAr: text(box.label_ar),
      labelEn: text(box.label_en),
      actions: sortActions(
        (Array.isArray(box.actions) ? box.actions : [])
          .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
          .map((item) => ({ action: text(item.action) ?? "", stage: text(item.stage) ?? "other", labelAr: text(item.label_ar), labelEn: text(item.label_en) }))
          .filter((item) => item.action),
      ),
    }))
    .filter((doc) => doc.key && doc.actions.length > 0);
}

export function documentOfAction(documents: readonly SodDocument[], action: string | null | undefined): { document: SodDocument; action: SodAction } | null {
  if (!action) return null;

  for (const document of documents) {
    const found = document.actions.find((item) => item.action === action);

    if (found) return { document, action: found };
  }

  return null;
}

const pick = (ar: string | null | undefined, en: string | null | undefined, language: string) => (language.startsWith("ar") ? ar || en : en || ar) || null;

export const sodRuleName = (rule: SodRule, language: string) => pick(rule.name_ar, rule.name_en, language) ?? rule.name;

export const sodRuleDescription = (rule: SodRule, language: string) => pick(rule.description_ar, rule.description_en, language) ?? rule.description;

/*
 * Why a rule does nothing (or null when it
 * works).
 */
export function sodRuleBroken(rule: SodRule): "actions" | "permissions" | null {
  if (rule.actions_known === false) return "actions";
  if (rule.permissions_known === false) return "permissions";

  return null;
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

export function sodProblems(values: SodValues): Partial<Record<keyof SodValues, string>> {
  const problems: Partial<Record<keyof SodValues, string>> = {};

  if (values.name.trim().length < 3) problems.name = "sod.errors.name";

  if (values.ruleType === "permission_pair") {
    if (!values.permissionA) problems.permissionA = "sod.errors.permission";
    if (!values.permissionB) problems.permissionB = "sod.errors.permission";
    if (values.permissionA && values.permissionA === values.permissionB) problems.permissionB = "sod.errors.samePermission";
  } else {
    if (!values.actionA) problems.actionA = "sod.errors.actionRequired";
    if (!values.actionB) problems.actionB = "sod.errors.actionRequired";
    if (values.actionA && values.actionA === values.actionB) problems.actionB = "sod.errors.sameAction";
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
