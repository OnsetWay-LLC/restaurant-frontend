/*
 * ==========================================
 * FRANCHISE FEES (FRN) — types (2026-11-12)
 * ==========================================
 *
 * Each franchise branch pays the parent a %
 * of its net sales before tax. Amounts are
 * strings with 4 decimals ("90.0000").
 */

export const FRN_RUN_STATUSES = ["draft", "posted", "reversed"] as const;
export type FrnRunStatus = (typeof FRN_RUN_STATUSES)[number];

export const FRN = {
  view: "frn.view",
  settings: "frn.settings.manage",
  runManage: "frn.run.manage",
  runPost: "frn.run.post",
} as const;

export interface FrnAccountRef {
  id: string;
  code?: string | null;
  name?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
}

export interface FrnSettings {
  royalty_revenue_account_id?: string | null;
  receivable_account_id?: string | null;
  royalty_revenue_account?: FrnAccountRef | null;
  receivable_account?: FrnAccountRef | null;
}

export interface FrnRate {
  id?: string;
  branch_id?: string;
  rate_percent: string | number;
  effective_from: string;
  reason?: string | null;
  created_at?: string | null;
  created_by_name?: string | null;
}

export interface FrnRun {
  id: string;
  run_no?: string | null;
  branch_id: string;
  branch_name?: string | null;
  branch_code?: string | null;
  period_month: string;
  currency_code?: string | null;
  rate_percent?: string | null;
  pos_net?: string | null;
  sales_net?: string | null;
  net_sales?: string | null;
  fee_amount?: string | null;
  status: FrnRunStatus;
  journal_entry_id?: string | null;
  reversal_entry_id?: string | null;
  reverse_reason?: string | null;
}
