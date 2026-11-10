/*
 * ==========================================
 * ORGANISATION GOVERNANCE — REPLY SHAPES (N6)
 * ==========================================
 *
 * The contract lists request bodies only; the
 * reply fields below are the ones the screens
 * read. Everything is optional-tolerant and
 * read through governance.logic helpers.
 */
export type NameRow = {
  name?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
};

// ---------- §1 account requests ----------
export const ACCOUNT_REQUEST_STATUSES = ["pending_approval", "approving", "approved", "rejected", "cancelled"] as const;
export type AccountRequestStatus = (typeof ACCOUNT_REQUEST_STATUSES)[number];

export interface AccountRequest {
  id: string;
  request_no?: string | null;
  requesting_branch_id: string;
  proposed_parent_account_id: string;
  proposed_parent_account_name?: string | null;
  proposed_name_ar: string;
  proposed_name_en?: string | null;
  proposed_normal_balance?: string | null;
  proposed_statement?: string | null;
  purpose?: string | null;
  status: AccountRequestStatus;
  notes?: string | null;
  rejection_reason?: string | null;
  created_account_id?: string | null;
  created_account_name?: string | null;
  requested_by_name?: string | null;
  decided_by_name?: string | null;
  created_at?: string | null;
  decided_at?: string | null;
}

// ---------- §2 policies ----------
export const POLICY_TYPES = ["number", "percent", "money", "boolean", "string", "json"] as const;
export type PolicyType = (typeof POLICY_TYPES)[number];

export interface Policy {
  id: string;
  policy_key: string;
  policy_type: PolicyType;
  value: unknown;
  description?: string | null;
  effective_from?: string | null;
  version_no?: number | null;
  status?: string | null;
  updated_at?: string | null;
}

export interface PolicyVersion {
  id?: string;
  version_no?: number | null;
  value: unknown;
  effective_from?: string | null;
  effective_to?: string | null;
  reason?: string | null;
  description?: string | null;
  changed_by_name?: string | null;
  created_at?: string | null;
}

export interface PolicyResolution {
  policy_key?: string;
  value: unknown;
  policy_type?: PolicyType;
  source?: string | null;
  source_branch_id?: string | null;
  override_id?: string | null;
  effective_from?: string | null;
  expires_at?: string | null;
}

export interface PolicyTimelineEntry {
  from?: string | null;
  to?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
  value: unknown;
  source?: string | null;
  branch_id?: string | null;
}

export const OVERRIDE_STATUSES = ["pending", "approved", "rejected", "ended", "expired"] as const;
export type OverrideStatus = (typeof OVERRIDE_STATUSES)[number];

export interface PolicyOverride {
  id: string;
  policy_id?: string;
  branch_id: string;
  override_value: unknown;
  reason?: string | null;
  effective_from?: string | null;
  expires_at?: string | null;
  include_descendants?: boolean;
  status: OverrideStatus | string;
  requested_by_name?: string | null;
  decided_by_name?: string | null;
  rejection_reason?: string | null;
  created_at?: string | null;
}

export interface PolicyAuditRow {
  id?: string;
  policy_key?: string | null;
  action?: string | null;
  branch_id?: string | null;
  old_value?: unknown;
  new_value?: unknown;
  reason?: string | null;
  actor_name?: string | null;
  created_at?: string | null;
}

// ---------- §3 cost centers ----------
export interface OrgCostCenter extends NameRow {
  id: string;
  branch_id: string;
  parent_cost_center_id?: string | null;
  code?: string | null;
  description?: string | null;
  status?: string | null;
  level?: number | null;
  children?: OrgCostCenter[];
}

// ---------- §4 dimensions ----------
export interface DimensionValue extends NameRow {
  id: string;
  parent_value_id?: string | null;
  code?: string | null;
  is_active?: boolean | null;
  children?: DimensionValue[];
}

export interface Dimension extends NameRow {
  id: string;
  code?: string | null;
  description?: string | null;
  is_active?: boolean | null;
  values?: DimensionValue[];
}

// ---------- §5 intercompany ----------
export const IC_TYPES = ["inventory_transfer", "cash_transfer", "shared_service"] as const;
export type IcType = (typeof IC_TYPES)[number];
export const IC_STATUSES = ["pending", "posted", "failed", "reversed"] as const;

export interface IntercompanyTransaction {
  id: string;
  transaction_no?: string | null;
  from_branch_id: string;
  to_branch_id: string;
  amount: string;
  currency_code?: string | null;
  transaction_type: IcType | string;
  status: string;
  entry_date?: string | null;
  description?: string | null;
  failure_reason?: string | null;
  reversal_reason?: string | null;
  created_at?: string | null;
}

export const RECON_STATUSES = ["matched", "variance", "resolved"] as const;

export interface IntercompanyReconciliation {
  id: string;
  period_start: string;
  period_end: string;
  status: string;
  from_branch_id?: string | null;
  to_branch_id?: string | null;
  branch_a_id?: string | null;
  branch_b_id?: string | null;
  variance_amount?: string | null;
  variance?: string | null;
  resolution_reason?: string | null;
  created_at?: string | null;
}

// ---------- §6 consolidation ----------
export interface ConsolidationRun {
  id: string;
  run_no?: string | null;
  version_no?: number | null;
  period_start: string;
  period_end: string;
  mode: "draft" | "posted" | string;
  status?: string | null;
  root_branch_id?: string | null;
  branch_ids?: string[] | null;
  notes?: string | null;
  created_at?: string | null;
}

export interface EliminationEntry {
  id: string;
  consolidation_run_id?: string | null;
  description?: string | null;
  amount?: string | null;
  from_branch_id?: string | null;
  to_branch_id?: string | null;
  account_name?: string | null;
  created_at?: string | null;
}

// ---------- §7 activations ----------
export const ACTIVATION_STATUSES = ["active", "scheduled", "expired", "revoked"] as const;

export interface Activation {
  id: string;
  branch_id: string;
  module_code: string;
  activated_from: string;
  activated_to?: string | null;
  status?: string | null;
  notes?: string | null;
}

export interface ModuleCode {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
  protects?: string[] | string | null;
}

export interface PostingGuardResult {
  allowed: boolean;
  reason?: string | null;
  code?: string | null;
  enforce_activation?: boolean;
}

// ---------- §8 hierarchy ----------
export interface HierarchyNode {
  id?: string;
  branch_id?: string;
  name?: string | null;
  parent_branch_id?: string | null;
  is_head_office?: boolean;
  contract_type?: string | null;
  children?: HierarchyNode[];
}

export interface HierarchyHistoryRow {
  id: string;
  branch_id?: string;
  old_parent_branch_id?: string | null;
  new_parent_branch_id?: string | null;
  effective_date: string;
  status: string;
  reason?: string | null;
  created_at?: string | null;
}

export interface ContractLinkRule {
  parent_contract_type: string;
  child_contract_type: string;
  is_allowed: boolean;
}

// ---------- §9 tax identities ----------
export interface TaxIdentity {
  id: string;
  branch_id?: string;
  legal_name: string;
  tax_registration_no: string;
  commercial_registration_no?: string | null;
  country_code: string;
  valid_from: string;
  valid_to?: string | null;
  days_left?: number | null;
}

// ---------- §10 settings ----------
export interface OrgSettings {
  account_request_sla_hours?: number | null;
  activation_notice_days?: number | null;
  enforce_activation?: boolean;
  ic_auto_reconcile?: boolean;
  ic_reconcile_day?: number | null;
  ic_variance_tolerance?: string | null;
  tax_identity_notice_days?: number | null;
  max_dimensions?: number | null;
}
