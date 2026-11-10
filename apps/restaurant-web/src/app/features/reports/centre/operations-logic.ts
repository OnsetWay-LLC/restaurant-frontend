/*
 * ==========================================
 * SALES (R2 §4) + INVENTORY (T1 §3) HUBS —
 * PURE LOGIC
 * ==========================================
 *
 * Only filters a person can set are offered;
 * id filters (customer_id, item_id,
 * warehouse_id…) stay out of these generic
 * screens.
 */
export const SALES_FILTERS: Record<string, readonly string[]> = {
  "customer-balances": ["branch_id"],
  aging: ["branch_id"],
  "open-invoices": ["date_from", "date_to", "branch_id", "min_days_overdue"],
  "receipt-vouchers": ["date_from", "date_to", "branch_id"],
  "customer-cards": [],
  "cheque-portfolio": ["date_from", "date_to", "branch_id"],
  "dormant-customers": ["min_days"],
};

export function salesParams(slug: string, values: Record<string, string>): Record<string, string> {
  const allowed = SALES_FILTERS[slug] ?? [];
  const out: Record<string, string> = {};

  for (const name of allowed) {
    const value = (values[name] ?? "").trim();

    if (value) out[name] = value;
  }

  return out;
}

export interface InventorySpec {
  fields: readonly string[];
  required: readonly string[];
  defaultDays?: number;
}

export const INVENTORY_HUB = {
  "stock-balances": { fields: ["as_of", "branch_id", "search", "hide_zero"], required: [] },
  "movement-summary": { fields: ["from", "to", "branch_id", "search", "hide_zero"], required: ["from", "to"] },
  expiry: { fields: ["days", "search"], required: [], defaultDays: 30 },
  batches: { fields: ["status", "search"], required: [] },
  "dead-stock": { fields: ["days", "search"], required: [], defaultDays: 90 },
  shortages: { fields: ["branch_id", "search"], required: [] },
  "manual-adjustments": { fields: ["from", "to"], required: [] },
  "count-variances": { fields: ["from", "to"], required: [] },
} as const satisfies Record<string, InventorySpec>;

export type InventorySlug = keyof typeof INVENTORY_HUB;

/*
 * File code: inv.hub_<slug with _ for ->.
 */
export function inventoryOutputCode(slug: string): string {
  return `inv.hub_${slug.replace(/-/g, "_")}`;
}

export function inventoryProblems(slug: InventorySlug, values: Record<string, string>): string[] {
  const spec: InventorySpec = INVENTORY_HUB[slug];
  const missing = spec.required.filter((field) => !(values[field] ?? "").trim());

  if (values.from && values.to && values.from > values.to) missing.push("range");

  return missing;
}
