import {
  fromUnits,
  humanize,
  textOrUndefined,
  units,
  type Problems,
} from "../n7-common";

import type {
  ConditionJson,
  PostingEvent,
  PostingRule,
  PreviewLine,
  RuleLine,
  RulePreview,
} from "./posting-rules.types";

/*
 * ==========================================
 * POSTING RULES — PURE LOGIC (N7 §3)
 * ==========================================
 */
export const DEFAULT_AMOUNT_FIELD = "amount";
export const ORDER_TYPES = ["dine_in", "takeaway", "delivery"] as const;

// ---------- lines ----------
export interface LineValues {
  target: "mapping" | "account";
  mapping_key: string;
  account_id: string;
  weight_pct: string;
  amount_field: string;
  description: string;
}

export const newLine = (target: LineValues["target"] = "mapping"): LineValues => ({ target, mapping_key: "", account_id: "", weight_pct: "100", amount_field: DEFAULT_AMOUNT_FIELD, description: "" });

export function lineValues(line: RuleLine): LineValues {
  return {
    target: line.account_id ? "account" : "mapping",
    mapping_key: line.mapping_key ?? "",
    account_id: line.account_id ?? "",
    weight_pct: String(line.weight_pct ?? ""),
    amount_field: line.amount_field || DEFAULT_AMOUNT_FIELD,
    description: line.description ?? "",
  };
}

const WEIGHT = /^\d{1,3}(\.\d{1,4})?$/;

export function weightProblem(value: string): string | null {
  const text = value.trim();

  if (!text) return "n7.errors.required";
  if (!WEIGHT.test(text) || Number(text) <= 0 || Number(text) > 100) return "postingRules.errors.weight";

  return null;
}

/*
 * For every base amount the debit weights must
 * equal the credit weights (else the server
 * answers POSTING_RULE_UNBALANCED). Returns
 * the amount fields that don't balance with
 * both sums.
 */
export function unbalancedFields(debit: readonly Pick<LineValues, "weight_pct" | "amount_field">[], credit: readonly Pick<LineValues, "weight_pct" | "amount_field">[]): { field: string; debit: string; credit: string }[] {
  const sums = new Map<string, { debit: bigint; credit: bigint }>();
  const add = (line: Pick<LineValues, "weight_pct" | "amount_field">, side: "debit" | "credit") => {
    const field = line.amount_field.trim() || DEFAULT_AMOUNT_FIELD;
    const entry = sums.get(field) ?? { debit: 0n, credit: 0n };

    entry[side] += units(line.weight_pct) ?? 0n;
    sums.set(field, entry);
  };

  debit.forEach((line) => add(line, "debit"));
  credit.forEach((line) => add(line, "credit"));

  return [...sums.entries()].filter(([, entry]) => entry.debit !== entry.credit).map(([field, entry]) => ({ field, debit: trimZeros(fromUnits(entry.debit)), credit: trimZeros(fromUnits(entry.credit)) }));
}

/*
 * "100.0000" → "100", "33.5000" → "33.5".
 */
export function trimZeros(value: string): string {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}

// ---------- conditions ----------
export type ConditionKind = "none" | "has_tip" | "order_type" | "amount_gte" | "custom";

export interface ConditionValues {
  kind: ConditionKind;
  hasTip: boolean;
  orderTypes: string[];
  amount: string;

  /*
   * A condition we can't edit with the presets
   * is kept as it was.
   */
  raw: ConditionJson | null;
}

export function conditionValues(condition: ConditionJson | null | undefined): ConditionValues {
  const base: ConditionValues = { kind: "none", hasTip: true, orderTypes: [], amount: "", raw: null };

  if (!condition || !Object.keys(condition).length) return base;

  const keys = Object.keys(condition);

  if (keys.length === 1 && typeof condition.has_tip === "boolean") return { ...base, kind: "has_tip", hasTip: condition.has_tip };
  if (keys.length === 1 && Array.isArray(condition.order_type)) return { ...base, kind: "order_type", orderTypes: condition.order_type.map(String) };

  const amount = condition.amount as { gte?: unknown } | undefined;

  if (keys.length === 1 && amount && typeof amount === "object" && Object.keys(amount).length === 1 && amount.gte !== undefined) return { ...base, kind: "amount_gte", amount: String(amount.gte) };

  return { ...base, kind: "custom", raw: condition };
}

export function conditionJson(values: ConditionValues): ConditionJson | null {
  switch (values.kind) {
    case "has_tip":
      return { has_tip: values.hasTip };
    case "order_type":
      return { order_type: [...values.orderTypes] };
    case "amount_gte":
      return { amount: { gte: Number(values.amount) } };
    case "custom":
      return values.raw;
    default:
      return null;
  }
}

export function conditionProblem(values: ConditionValues): string | null {
  if (values.kind === "order_type" && !values.orderTypes.length) return "postingRules.errors.orderTypes";

  if (values.kind === "amount_gte") {
    const parsed = units(values.amount);

    if (parsed === null || parsed < 0n) return "n7.errors.amount";
  }

  return null;
}

// ---------- composite amounts ----------
export interface CompositeValues {
  name: string;
  fields: string[];
}

export function compositeValues(input: Record<string, string[]> | null | undefined): CompositeValues[] {
  return Object.entries(input ?? {}).map(([name, fields]) => ({ name, fields: [...fields] }));
}

const FIELD_NAME = /^[a-z][a-z0-9_]{0,39}$/;

export function compositeProblem(rows: readonly CompositeValues[]): string | null {
  const names = new Set<string>();

  for (const row of rows) {
    if (!FIELD_NAME.test(row.name.trim())) return "postingRules.errors.compositeName";
    if (names.has(row.name.trim())) return "postingRules.errors.compositeDuplicate";
    if (row.fields.length < 2) return "postingRules.errors.compositeFields";

    names.add(row.name.trim());
  }

  return null;
}

// ---------- the rule ----------
export interface RuleValues {
  event_key: string;
  name: string;
  description: string;
  condition: ConditionValues;
  composite: CompositeValues[];
  debit: LineValues[];
  credit: LineValues[];
  activate: boolean;
}

export function ruleValues(rule?: PostingRule | null): RuleValues {
  return {
    event_key: rule?.event_key ?? "",
    name: rule?.name ?? "",
    description: rule?.description ?? "",
    condition: conditionValues(rule?.condition_json),
    composite: compositeValues(rule?.composite_fields),
    debit: rule?.debit_lines?.length ? rule.debit_lines.map(lineValues) : [newLine()],
    credit: rule?.credit_lines?.length ? rule.credit_lines.map(lineValues) : [newLine()],
    activate: false,
  };
}

export type RuleField = "event_key" | "name" | "description" | "condition" | "composite" | "lines" | "balance";

/*
 * `bookless`: a rule for every book takes
 * system-account keys only, never an account.
 */
export function ruleProblems(values: RuleValues, bookless: boolean): Problems<RuleField> & { lineErrors?: Record<string, string> } {
  const out: Problems<RuleField> & { lineErrors?: Record<string, string> } = {};
  const lineErrors: Record<string, string> = {};

  if (!values.event_key) out.event_key = "n7.errors.required";
  if (!values.name.trim()) out.name = "n7.errors.required";
  else if (values.name.trim().length > 150) out.name = "n7.errors.tooLong";
  if (values.description.trim().length > 500) out.description = "n7.errors.tooLong";

  const condition = conditionProblem(values.condition);

  if (condition) out.condition = condition;

  const composite = compositeProblem(values.composite);

  if (composite) out.composite = composite;
  if (!values.debit.length || !values.credit.length) out.lines = "postingRules.errors.bothSides";

  const check = (side: "debit" | "credit", lines: readonly LineValues[]) =>
    lines.forEach((line, index) => {
      const key = `${side}.${index}`;

      if (line.target === "account" && bookless) lineErrors[key] = "postingRules.errors.mappingOnly";
      else if (line.target === "mapping" && !line.mapping_key) lineErrors[key] = "postingRules.errors.target";
      else if (line.target === "account" && !line.account_id) lineErrors[key] = "postingRules.errors.target";
      else {
        const weight = weightProblem(line.weight_pct);

        if (weight) lineErrors[key] = weight;
      }
    });

  check("debit", values.debit);
  check("credit", values.credit);

  if (Object.keys(lineErrors).length) out.lineErrors = lineErrors;
  if (!out.lines && !out.lineErrors && unbalancedFields(values.debit, values.credit).length) out.balance = "postingRules.errors.unbalanced";

  return out;
}

const lineBody = (line: LineValues) => ({
  ...(line.target === "account" ? { account_id: line.account_id } : { mapping_key: line.mapping_key }),
  weight_pct: Number(line.weight_pct),
  ...(line.amount_field.trim() && line.amount_field.trim() !== DEFAULT_AMOUNT_FIELD ? { amount_field: line.amount_field.trim() } : {}),
  ...(line.description.trim() ? { description: line.description.trim() } : {}),
});

export function ruleBody(values: RuleValues, bookId: string | null, isNew: boolean): Record<string, unknown> {
  const condition = conditionJson(values.condition);
  const composite = values.composite.length ? Object.fromEntries(values.composite.map((row) => [row.name.trim(), row.fields])) : null;
  const body: Record<string, unknown> = {
    name: values.name.trim(),
    description: textOrUndefined(values.description) ?? (isNew ? undefined : null),
    condition_json: condition ?? (isNew ? undefined : null),
    composite_fields: composite ?? (isNew ? undefined : null),
    debit_lines: values.debit.map(lineBody),
    credit_lines: values.credit.map(lineBody),
  };

  if (isNew) {
    body.event_key = values.event_key;
    if (bookId) body.book_branch_id = bookId;
    if (values.activate) body.activate = true;
  }

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

/*
 * The amounts a preview runs on: one sample
 * value per amount field the rule uses.
 */
export function sampleAmounts(values: RuleValues, sample = "100"): Record<string, string> {
  const fields = new Set<string>([DEFAULT_AMOUNT_FIELD]);

  for (const line of [...values.debit, ...values.credit]) fields.add(line.amount_field.trim() || DEFAULT_AMOUNT_FIELD);
  for (const row of values.composite) {
    fields.delete(row.name.trim());
    row.fields.forEach((field) => fields.add(field));
  }

  return Object.fromEntries([...fields].map((field) => [field, sample]));
}

export const isRuleActive = (rule: Pick<PostingRule, "is_active" | "active">) => Boolean(rule.is_active ?? rule.active);

/*
 * The preview reply: one list with sides, or
 * two lists.
 */
export function previewLines(preview: RulePreview | null | undefined): { debit: PreviewLine[]; credit: PreviewLine[] } {
  if (!preview) return { debit: [], credit: [] };

  if (preview.debit_lines || preview.credit_lines) return { debit: preview.debit_lines ?? [], credit: preview.credit_lines ?? [] };

  const lines = preview.lines ?? [];

  return { debit: lines.filter((line) => line.side === "debit"), credit: lines.filter((line) => line.side === "credit") };
}

/*
 * The event in the reader's language (the
 * server's label), never its key.
 */
export function eventLabel(event: PostingEvent | undefined, key: string, language: string): string {
  if (!event) return humanize(key);

  return (language.startsWith("ar") ? event.label_ar : event.label_en) || event.label || event.name || humanize(key);
}
