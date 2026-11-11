import type {
  Scale,
  WeightUnit,
} from "./payments-types";

/*
 * ==========================================
 * SCALES — WEIGH + CONSUME (N1_PAY §8.2) — PURE LOGIC
 * ==========================================
 *
 * GET /devices/scales/:id/weigh?unit=&max_age_seconds=
 *   → { reading_id, unit, net, gross, tare,
 *       original_unit, stable, source,
 *       recorded_at, age_seconds }
 * `net` is the quantity. After the line is
 * saved: POST /devices/scales/readings/:id/
 * actions/consume { purpose, ref_id? } — a
 * reading is used once.
 */
export interface WeighResult {
  reading_id: string;
  unit?: string | null;
  net?: string | number | null;
  gross?: string | number | null;
  tare?: string | number | null;
  original_unit?: string | null;
  stable?: boolean | null;
  source?: string | null;
  recorded_at?: string | null;
  age_seconds?: number | null;
}

export const CONSUME_PURPOSES = ["pos_line", "goods_receipt", "other"] as const;

export type ConsumePurpose = (typeof CONSUME_PURPOSES)[number];

const UNIT_ALIASES: Record<string, WeightUnit> = {
  kg: "kg",
  kgs: "kg",
  kilo: "kg",
  kilogram: "kg",
  kilograms: "kg",
  "كغ": "kg",
  "كجم": "kg",
  g: "g",
  gm: "g",
  gr: "g",
  gram: "g",
  grams: "g",
  "غ": "g",
  "جم": "g",
  lb: "lb",
  lbs: "lb",
  pound: "lb",
  oz: "oz",
  ounce: "oz",
};

/*
 * A unit code (KG, g, Gram…) as a weight unit
 * the scale can answer in, or null when the
 * unit is not a weight (piece, litre…).
 */
export function weightUnitOf(code: string | null | undefined): WeightUnit | null {
  const key = (code ?? "").trim().toLowerCase();

  return key ? (UNIT_ALIASES[key] ?? null) : null;
}

/*
 * Scales to pick from: active ones only, the
 * online ones first, then by name.
 */
export function scaleChoices(scales: readonly Scale[] | null | undefined, locale = "en"): Scale[] {
  return (scales ?? [])
    .filter((row) => row.is_active !== false)
    .sort((a, b) => Number(Boolean(b.online)) - Number(Boolean(a.online)) || a.name.localeCompare(b.name, locale));
}

/*
 * The scale to start with: the remembered one if
 * still offered, else the first online one,
 * else the first.
 */
export function defaultScaleId(choices: readonly Scale[], remembered?: string | null): string {
  if (remembered && choices.some((row) => row.id === remembered)) return remembered;

  return (choices.find((row) => row.online) ?? choices[0])?.id ?? "";
}

/*
 * The weigh query: the wanted unit (the server
 * converts) and the scale's own freshness rule.
 */
export function weighQuery(unit: WeightUnit | null, maxAgeSeconds?: number | null): Record<string, string | number> {
  const query: Record<string, string | number> = {};

  if (unit) query.unit = unit;
  if (typeof maxAgeSeconds === "number" && maxAgeSeconds > 0) query.max_age_seconds = maxAgeSeconds;

  return query;
}

/*
 * The net weight as a form quantity: up to 4
 * decimals, no trailing zeros, never negative
 * or empty (null = nothing usable).
 */
export function quantityText(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;

  const number = Number(value);

  if (!Number.isFinite(number) || number <= 0) return null;

  return String(Number(number.toFixed(4)));
}

/*
 * A refused weigh → its own message; anything
 * else falls back to the general error.
 */
export type WeighProblem = "noReading" | "stale" | "unstable" | "used" | "overload" | "empty" | "offline";

const WEIGH_CODES: Record<string, WeighProblem> = {
  SCL_NO_READING: "noReading",
  SCL_READING_STALE: "stale",
  SCL_WEIGHT_UNSTABLE: "unstable",
  SCL_READING_ALREADY_USED: "used",
  SCL_OVERLOAD: "overload",
  SCL_WEIGHT_NOT_POSITIVE: "empty",
  SCL_SCALE_INACTIVE: "offline",
};

export function weighProblem(code: string | null | undefined): WeighProblem | null {
  return code ? (WEIGH_CODES[code] ?? null) : null;
}

/*
 * A moving weight is worth one more try a
 * second later (§8.2).
 */
export const isRetryable = (problem: WeighProblem | null): boolean => problem === "unstable";

/*
 * The consume body; ref_id only when known.
 */
export function consumeBody(purpose: ConsumePurpose, refId?: string | null): { purpose: ConsumePurpose; ref_id?: string } {
  return refId ? { purpose, ref_id: refId } : { purpose };
}

/*
 * The reading is consumed only when the saved
 * quantity is still the weighed one (the user
 * may have typed over it).
 */
export function shouldConsume(reading: { readingId: string; qty: string } | null, savedQty: string): boolean {
  if (!reading?.readingId) return false;

  const saved = Number(savedQty.replace(",", "."));
  const weighed = Number(reading.qty);

  return Number.isFinite(saved) && Number.isFinite(weighed) && Math.abs(saved - weighed) < 0.00005;
}
