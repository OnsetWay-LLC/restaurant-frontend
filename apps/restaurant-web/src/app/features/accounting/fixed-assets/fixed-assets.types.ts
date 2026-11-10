/*
 * ==========================================
 * FIXED ASSETS — TYPES (N7 §2)
 * ==========================================
 *
 * Amounts are strings with 4 decimals, days
 * YYYY-MM-DD, months YYYY-MM. Fields the
 * contract doesn't spell out are optional.
 */
export type AssetStatus = "active" | "fully_depreciated" | "disposal_pending" | "disposed";
export type DepreciationMethod = "straight_line" | "declining_balance";
export type DisposalStatus = "pending" | "approved" | "rejected" | "cancelled";
export type DetailPolicy = "per_branch" | "per_asset";

export interface AssetCategory {
  id: string;
  book_branch_id?: string | null;
  code: string;
  name_ar: string;
  name_en?: string | null;
  default_method?: DepreciationMethod | null;
  default_life_months?: number | null;
  asset_account_id: string;
  accumulated_account_id: string;
  expense_account_id: string;
  gain_loss_account_id?: string | null;

  /*
   * After the first posted depreciation the
   * accounts can't change.
   */
  accounts_locked?: boolean;
}

export interface ScheduleRow {
  id?: string;
  period_month: string;
  amount: string;
  accumulated?: string | null;
  book_value?: string | null;
  status: "planned" | "posted" | string;
  journal_entry_id?: string | null;
  entry_number?: string | null;
}

export interface AssetEvent {
  id?: string;
  event_type?: string;
  event?: string;
  amount?: string | null;
  note?: string | null;
  reason?: string | null;
  created_at?: string;
  occurred_at?: string;
  created_by?: string | null;
  actor?: string | null;
  journal_entry_id?: string | null;
}

export interface Disposal {
  id: string;
  asset_id: string;
  asset_name?: string | null;
  asset_no?: string | null;
  branch_id?: string | null;
  disposal_date: string;
  proceeds?: string | null;
  proceeds_account_id?: string | null;
  reason?: string | null;
  status: DisposalStatus;
  book_value?: string | null;
  gain_loss?: string | null;
  requested_by?: string | null;
  requested_at?: string | null;
  decided_by?: string | null;
  decided_at?: string | null;
  decision_note?: string | null;
  journal_entry_id?: string | null;
}

export interface FixedAsset {
  id: string;
  asset_no?: string | null;
  branch_id: string;
  category_id: string;
  category_name?: string | null;
  name: string;
  acquisition_date: string;
  in_service_date?: string | null;
  acquisition_cost: string;
  salvage_value?: string | null;
  useful_life_months?: number | null;
  depreciation_method?: DepreciationMethod | null;
  declining_factor?: string | number | null;
  cost_center_id?: string | null;
  serial_no?: string | null;
  reference?: string | null;
  description?: string | null;
  status: AssetStatus;
  accumulated_depreciation?: string | null;
  book_value?: string | null;

  /*
   * Cost, method, life and dates lock after
   * the first depreciation or purchase entry.
   */
  financial_locked?: boolean;
  acquisition_entry_id?: string | null;
  schedule?: ScheduleRow[];
  events?: AssetEvent[];
  disposals?: Disposal[];
}

export interface AssetSettings {
  depreciation_job_enabled: boolean;
  detail_policy: DetailPolicy;
  job_day: number;
}

export interface RunPreviewRow {
  asset_id?: string;
  asset_name?: string | null;
  asset_no?: string | null;
  branch_id?: string | null;
  amount: string;
}

export interface DepreciationRun {
  id?: string;
  period_month: string;
  branch_id?: string | null;
  dry_run?: boolean;
  status?: string | null;
  assets_count?: number;
  total_amount?: string | null;
  created_at?: string | null;
  created_by?: string | null;
  preview?: RunPreviewRow[];
  entries?: { id?: string; journal_entry_id?: string; entry_number?: string | null; branch_id?: string | null; amount?: string | null }[];
}

export interface RegisterRow {
  asset_id?: string;
  id?: string;
  asset_no?: string | null;
  name: string;
  branch_id?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  cost: string;
  accumulated: string;
  book_value: string;
  status?: AssetStatus;
}

export interface RegisterReport {
  as_of?: string;
  items: RegisterRow[];
  totals?: { cost?: string; accumulated?: string; book_value?: string };
}

export interface ForecastRow {
  period_month: string;
  branch_id?: string | null;
  amount: string;
}
