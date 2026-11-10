/*
 * ==========================================
 * FINANCIAL REPORTS HUB (R2 §2–3) — PURE LOGIC
 * ==========================================
 */
export const HUB_TABS = ["levels", "yoy", "postClosing", "salesTax", "declaration"] as const;

export type HubTab = (typeof HUB_TABS)[number];

/*
 * Which dates a tab asks: post-closing → one
 * "as of" (default: last day of the previous
 * fiscal year); YoY and the tax screens need
 * from + to (422 PERIOD_REQUIRED); levels may
 * run without.
 */
export function hubDates(tab: HubTab): "asOf" | "required" | "optional" {
  if (tab === "postClosing") return "asOf";
  if (tab === "levels") return "optional";

  return "required";
}

export interface HubInputs {
  bookId: string | null;
  branch: string;
  from: string;
  to: string;
  asOf: string;
  depth: number;
  hideZero: boolean;
  form: string;
}

const BASE = "/accounting/report-hub";

const PATHS: Record<HubTab, string> = {
  levels: `${BASE}/trial-balance-by-level`,
  yoy: `${BASE}/year-over-year`,
  postClosing: `${BASE}/post-closing-trial-balance`,
  salesTax: `${BASE}/tax/sales-tax`,
  declaration: `${BASE}/tax/declaration-summary`,
};

export function hubRequest(tab: HubTab, inputs: HubInputs): { path: string; exportPath: string; params: Record<string, string | number | boolean>; ready: boolean } {
  const params: Record<string, string | number | boolean> = {};
  const dates = hubDates(tab);

  if (inputs.bookId) params.book_branch_id = inputs.bookId;
  if (inputs.branch) params.branch_id = inputs.branch;

  if (dates === "asOf") {
    if (inputs.asOf) params.as_of = inputs.asOf;
  } else {
    if (inputs.from) params.from = inputs.from;
    if (inputs.to) params.to = inputs.to;
  }

  if (tab === "levels" || tab === "yoy") params.depth = Math.min(4, Math.max(1, Math.trunc(inputs.depth)));
  if (tab !== "salesTax" && tab !== "declaration") params.hide_zero = inputs.hideZero;
  if (tab === "declaration") params.form = inputs.form;

  const ready = dates !== "required" || Boolean(inputs.from && inputs.to && inputs.from <= inputs.to);

  return { path: PATHS[tab], exportPath: `${PATHS[tab]}/export`, params, ready };
}

/*
 * Indentation (rem) for an account row by its
 * level (1 = top).
 */
export function indentOf(level: unknown): number {
  const value = Number(level);

  if (!Number.isFinite(value) || value <= 1) return 0;

  return Math.min(6, value - 1) * 1.25;
}
