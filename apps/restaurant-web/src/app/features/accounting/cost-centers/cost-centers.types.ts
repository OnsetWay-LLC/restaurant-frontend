/*
 * ==========================================
 * COST CENTERS — TYPES (N7 §4)
 * ==========================================
 */
export type CostCenterStatus = "active" | "inactive";

export interface CostCenter {
  id: string;
  branch_id?: string | null;
  parent_id?: string | null;
  code: string;
  name_ar: string;
  name_en?: string | null;
  level?: number;
  status: CostCenterStatus;
  children?: CostCenter[];
}

export interface CostCenterReportRow {
  cost_center_id: string | null;
  code?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  parent_id?: string | null;
  level?: number;
  status?: CostCenterStatus;
  account_id?: string | null;
  account_code?: string | null;
  account_name?: string | null;
  direct_revenue?: string;
  direct_expense?: string;
  direct_net?: string;
  total_revenue?: string;
  total_expense?: string;
  total_net?: string;
  accounts?: CostCenterReportAccount[];
}

export interface CostCenterReportAccount {
  account_id?: string | null;
  account_code?: string | null;
  account_name?: string | null;
  revenue?: string;
  expense?: string;
  net?: string;
}

export interface CostCenterReport {
  items: CostCenterReportRow[];
  untagged?: { revenue?: string; expense?: string; net?: string } | null;
  totals?: { revenue?: string; expense?: string; net?: string } | null;
}

export interface TaggedLine {
  entry_id: string;
  entry_number?: string | null;
  entry_date?: string | null;
  line_no: number;
  account_id?: string | null;
  account_code?: string | null;
  account_name?: string | null;
  description?: string | null;
  debit?: string | null;
  credit?: string | null;
  cost_center_id?: string | null;
  dimension_1?: string | null;
  dimension_2?: string | null;
  project_code?: string | null;
}

export interface CostCenterDefault {
  id: string;
  account_id: string;
  account_code?: string | null;
  account_name?: string | null;
  branch_id?: string | null;
  cost_center_id: string;
}

export interface EntryTag {
  line_no: number;
  cost_center_id: string | null;
  dimension_1?: string | null;
  dimension_2?: string | null;
  project_code?: string | null;
}
