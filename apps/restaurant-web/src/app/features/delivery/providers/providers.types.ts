/*
 * ==========================================
 * DELIVERY COMPANIES (DLV v1 §4–§5)
 * ==========================================
 *
 * Part 5b: the companies, their branches,
 * terms (a timeline) and keys (never shown —
 * only the last 4), commission rules, who
 * pays which fee, and the simulator.
 */

// ---------- §4 providers ----------
export const PROVIDER_TYPES = ["marketplace", "fleet", "hybrid"] as const;

export type ProviderType = (typeof PROVIDER_TYPES)[number];

export const INTEGRATION_MODES = ["webhook", "polling", "manual"] as const;

export type IntegrationMode = (typeof INTEGRATION_MODES)[number];

export const SETTLEMENT_CYCLES = ["weekly", "biweekly", "monthly"] as const;

export type SettlementCycle = (typeof SETTLEMENT_CYCLES)[number];

export type CollectionMode = "provider_collects" | "restaurant_collects";

export interface TermsDto {
  id: string;
  settlement_cycle: SettlementCycle;
  settlement_grace_days: number;
  collection_mode: CollectionMode;
  commission_tax_treatment: "taxable" | "exempt";
  commission_tax_rate: string | number | null;
  price_tolerance: string | number | null;
  effective_from: string;
  effective_to: string | null;
  notes: string | null;
}

export interface Terms {
  id: string;
  cycle: SettlementCycle;
  graceDays: number;
  collection: CollectionMode;
  taxTreatment: "taxable" | "exempt";
  taxRate: number | null;
  priceTolerance: number | null;
  from: string;
  to: string | null;
  notes: string | null;
}

export interface ProviderBranchDto {
  branch_id: string;
  branch_name: string | null;
  currency_code: string | null;
  external_store_id: string | null;
  is_active: boolean;
}

export interface ProviderBranch {
  branchId: string;
  branchName: string | null;
  currency: string | null;
  storeId: string | null;
  isActive: boolean;
}

export interface ProviderDto {
  id: string;
  code: string;
  name: string;
  provider_type: ProviderType;
  integration_mode: IntegrationMode;
  tax_number: string | null;
  contact: { name?: string | null; phone?: string | null; email?: string | null } | null;
  receivable_account_id: string | null;
  commission_expense_account_id: string | null;
  credentials: { api_key: string | null; webhook_secret: string | null; rotated_at: string | null } | null;
  branches: ProviderBranchDto[];
  current_terms: TermsDto | null;
  notes: string | null;
  is_active: boolean;
  archived_at: string | null;
}

export interface Provider {
  id: string;
  code: string;
  name: string;
  type: ProviderType;
  integration: IntegrationMode;
  taxNumber: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  receivableAccountId: string | null;
  commissionAccountId: string | null;
  apiKeyMask: string | null;
  webhookSecretMask: string | null;
  rotatedAt: string | null;
  branches: ProviderBranch[];
  currentTerms: Terms | null;
  notes: string | null;
  isActive: boolean;
  archived: boolean;
}

export interface SaveProviderDto {
  code?: string;
  name: string;
  provider_type: ProviderType;
  integration_mode: IntegrationMode;
  tax_number?: string | null;
  contact?: { name: string | null; phone: string | null; email: string | null };
  receivable_account_id?: string | null;
  commission_expense_account_id?: string | null;
  notes?: string | null;
}

export interface SaveTermsDto {
  settlement_cycle: SettlementCycle;
  settlement_grace_days: number;
  collection_mode: CollectionMode;
  commission_tax_treatment: "taxable" | "exempt";
  commission_tax_rate?: number | null;
  price_tolerance?: number | null;
  effective_from: string;
  notes?: string | null;
}

// ---------- §5 commissions ----------
export const SCOPE_TYPES = ["provider", "branch", "category", "menu_item", "order_type"] as const;

export type ScopeType = (typeof SCOPE_TYPES)[number];

export const CALC_TYPES = ["percentage", "fixed_amount", "hybrid", "tiered"] as const;

export type CalcType = (typeof CALC_TYPES)[number];

export const COMMISSION_BASES = ["net_before_tax", "gross_after_tax", "after_promotions", "including_delivery_fee"] as const;

export type CommissionBase = (typeof COMMISSION_BASES)[number];

export type OrderType = "delivery" | "pickup";

export interface CommissionTierDto {
  up_to: string | number | null;
  type: "percent" | "fixed";
  value: string | number;
}

export interface CommissionRuleDto {
  id: string;
  name: string | null;
  scope_type: ScopeType;
  scope_id: string | null;
  scope_value: OrderType | null;
  scope_label: string | null;
  calc_type: CalcType;
  rate_percent: string | number | null;
  fixed_amount: string | number | null;
  tiers: CommissionTierDto[] | null;
  commission_base: CommissionBase;
  cap_amount: string | number | null;
  priority: number;
  effective_from: string;
  effective_to: string | null;
  notes: string | null;
  is_active: boolean;
}

export interface CommissionTier {
  upTo: number | null;
  type: "percent" | "fixed";
  value: number;
}

export interface CommissionRule {
  id: string;
  name: string | null;
  scopeType: ScopeType;
  scopeId: string | null;
  scopeValue: OrderType | null;
  scopeLabel: string | null;
  calcType: CalcType;
  ratePercent: number | null;
  fixedAmount: number | null;
  tiers: CommissionTier[];
  base: CommissionBase;
  cap: number | null;
  priority: number;
  from: string;
  to: string | null;
  notes: string | null;
  isActive: boolean;
}

export interface SaveRuleDto {
  name?: string | null;
  scope_type?: ScopeType;
  scope_id?: string | null;
  scope_value?: OrderType | null;
  calc_type: CalcType;
  rate_percent?: number | null;
  fixed_amount?: number | null;
  tiers?: { up_to: number | null; type: "percent" | "fixed"; value: number }[] | null;
  commission_base: CommissionBase;
  cap_amount?: number | null;
  priority: number;
  effective_from: string;
  effective_to?: string | null;
  notes?: string | null;
  is_active?: boolean;
}

export const FEE_TYPES = ["delivery_fee", "promo_discount", "service_fee", "packaging_fee", "small_order_fee", "driver_tip"] as const;

export type FeeType = (typeof FEE_TYPES)[number];

export const BEARERS = ["restaurant", "provider", "customer", "shared"] as const;

export type Bearer = (typeof BEARERS)[number];

export interface FeePolicyDto {
  id: string;
  fee_type: FeeType;
  bearer: Bearer;
  restaurant_share_percent: string | number | null;
  campaign_code: string | null;
  campaign_name: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
}

export interface FeePolicy {
  id: string;
  feeType: FeeType;
  bearer: Bearer;
  restaurantShare: number | null;
  campaignCode: string | null;
  campaignName: string | null;
  from: string;
  to: string | null;
  isActive: boolean;
}

export interface SaveFeePolicyDto {
  fee_type?: FeeType;
  bearer: Bearer;
  restaurant_share_percent?: number | null;
  campaign_code?: string | null;
  campaign_name?: string | null;
  effective_from: string;
  effective_to?: string | null;
  is_active?: boolean;
}

export interface SimulateRequestDto {
  branch_id?: string;
  order_type: OrderType;
  date?: string;
  lines: { menu_item_id?: string; category_id?: string; amount: number; tax_amount?: number; discount_amount?: number }[];
  delivery_fee?: number;
  fees?: { fee_type: FeeType; amount: number; campaign_code?: string }[];
}

export interface SimulateResultDto {
  items_total: string;
  currency_code: string | null;
  lines: { line_no: number; amount: string; base: string; rule: CommissionRuleDto | null; reason: string | null }[];
  groups: { rule_id: string; line_nos: number[]; base: string; commission: string; cap_applied: boolean; capped_amount: string | null }[];
  expected_commission: string;
  fee_lines: {
    fee_type: FeeType;
    amount: string;
    bearer: Bearer | null;
    restaurant_amount: string;
    provider_amount: string;
    customer_amount: string;
    policy: FeePolicyDto | null;
  }[];
  restaurant_fee_share: string;
  expected_net_payout: string;
  warnings: string[];
}

export interface MenuCategoryOption {
  id: string;
  name: string;
}
