/*
 * ==========================================
 * PRODUCTION / QUALITY — FORM RULES (no requests)
 * ==========================================
 *
 * The production and quality screens describe
 * their forms as a list of fields; these rules
 * check the typed values and build the request
 * body. Values are kept as strings on screen.
 */
export type FieldKind =
  | "text"
  | "textarea"
  | "number"
  | "int"
  | "date"
  | "select"
  | "switch"
  | "branch"
  | "warehouse"
  | "recipe"
  | "item"
  | "user"
  | "employee"
  | "batch"
  | "station";

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  hint?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  /*
   * A date field: no day before this one.
   */
  minDate?: string;
  /*
   * Required only in some cases (a note to
   * reject).
   */
  requiredWhen?: (values: FormValues) => boolean;
  /*
   * Shown only when this returns true (e.g. the
   * employee only for a staff meal).
   */
  when?: (values: FormValues) => boolean;
}

export type FormValues = Record<string, string>;

export type FieldProblem = "required" | "number" | "integer" | "min" | "max" | "minLength" | "past";

const NUMBER = /^-?\d+([.,]\d+)?$/;

export function toNumber(value: string): number {
  return Number(value.trim().replace(",", "."));
}

function visible(spec: FieldSpec, values: FormValues): boolean {
  return spec.when ? spec.when(values) : true;
}

export function fieldProblem(spec: FieldSpec, value: string | undefined): FieldProblem | null {
  const text = (value ?? "").trim();

  if (spec.kind === "switch") return null;
  if (!text) return spec.required ? "required" : null;

  if (spec.kind === "number" || spec.kind === "int") {
    if (!NUMBER.test(text)) return "number";

    const number = toNumber(text);

    if (spec.kind === "int" && !Number.isInteger(number)) return "integer";
    if (spec.min !== undefined && number < spec.min) return "min";
    if (spec.max !== undefined && number > spec.max) return "max";
  }

  if (spec.minLength !== undefined && text.length < spec.minLength) return "minLength";
  if (spec.kind === "date" && spec.minDate && text < spec.minDate) return "past";

  return null;
}

export function formProblems(specs: readonly FieldSpec[], values: FormValues): Record<string, FieldProblem> {
  const out: Record<string, FieldProblem> = {};

  for (const spec of specs) {
    if (!visible(spec, values)) continue;

    const problem = fieldProblem(spec.requiredWhen?.(values) ? { ...spec, required: true } : spec, values[spec.key]);

    if (problem) out[spec.key] = problem;
  }

  return out;
}

/*
 * The body: numbers as numbers, switches as
 * booleans. An empty optional field is left out
 * on create; on edit (initial given) a field that
 * had a value and was emptied goes out as null,
 * and an unchanged field is left out.
 */
export function formBody(specs: readonly FieldSpec[], values: FormValues, initial?: FormValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const spec of specs) {
    if (!visible(spec, values)) continue;

    const raw = (values[spec.key] ?? "").trim();
    const before = initial ? (initial[spec.key] ?? "").trim() : undefined;

    if (initial && raw === before) continue;

    if (!raw) {
      if (initial && before) out[spec.key] = null;

      continue;
    }

    if (spec.kind === "switch") out[spec.key] = raw === "true";
    else if (spec.kind === "number" || spec.kind === "int") out[spec.key] = toNumber(raw);
    else out[spec.key] = raw;
  }

  return out;
}

/*
 * Server values (numbers, booleans, null) as the
 * strings a form keeps.
 */
export function formValues(specs: readonly FieldSpec[], row: Record<string, unknown> | null | undefined): FormValues {
  const out: FormValues = {};

  for (const spec of specs) {
    const value = row?.[spec.key];

    if (value === null || value === undefined) out[spec.key] = spec.kind === "switch" ? "false" : "";
    else if (typeof value === "boolean") out[spec.key] = value ? "true" : "false";
    else if (spec.kind === "number" && typeof value === "string" && NUMBER.test(value)) out[spec.key] = String(Number(value));
    else out[spec.key] = String(value);
  }

  return out;
}

/*
 * A list the server may send as an array, as
 * { items }, { data } or { rows }.
 */
export function rowsOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  if (data && typeof data === "object") {
    const record = data as { items?: unknown; data?: unknown; rows?: unknown };

    if (Array.isArray(record.items)) return record.items as T[];
    if (Array.isArray(record.data)) return record.data as T[];
    if (Array.isArray(record.rows)) return record.rows as T[];
  }

  return [];
}

/*
 * "12.5000" → "12.5"; empty → "—".
 */
export function qty(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";

  const number = Number(value);

  if (!Number.isFinite(number)) return String(value);

  return String(Number(number.toFixed(4)));
}

export function pct(value: string | number | null | undefined): string {
  const text = qty(value);

  return text === "—" ? text : `${text}%`;
}

export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
