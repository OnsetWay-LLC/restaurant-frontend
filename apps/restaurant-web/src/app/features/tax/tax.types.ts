/*
 * ==========================================
 * TAX (contract TAX v2.1)
 * ==========================================
 *
 * Numbers arrive as text ("16.0000") and are
 * sent as numbers. Rates are percentages
 * (16 = 16%). Dates are YYYY-MM-DD.
 *
 * The screens never work tax out themselves:
 * POST /tax/compute is the only place that
 * does; we show what it answers.
 */
export const TAX_CHANNELS = ["dine_in", "takeaway", "delivery", "drive_thru", "kiosk", "qr_order"] as const;

export type TaxChannel = (typeof TAX_CHANNELS)[number];

export const TAX_TREATMENTS = ["standard", "zero_rated", "exempt"] as const;

export type TaxTreatment = (typeof TAX_TREATMENTS)[number];

export type TaxBasis = "item" | "channel";

export type ServiceChargeTreatment = "revenue" | "staff_payable";

export const TAX_PERIOD_MONTHS = [1, 2, 3, 4, 6, 12] as const;

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/*
 * ---------- §2 settings ----------
 */
export interface TaxSettingsDto {
  tax_basis: TaxBasis | null;
  price_includes_tax: boolean | null;
  service_charge_enabled: boolean | null;
  service_charge_rate: string | null;
  service_charge_taxable: boolean | null;
  service_charge_treatment: ServiceChargeTreatment | null;
  service_charge_channels: TaxChannel[] | null;
  tax_period_months: number | null;
  tax_period_start_date: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
  service_charge_exempt_items?: { item_id: string; name: string | null }[];
}

export interface TaxSettings {
  taxBasis: TaxBasis | null;
  priceIncludesTax: boolean | null;
  serviceChargeEnabled: boolean;
  serviceChargeRate: number | null;
  serviceChargeTaxable: boolean | null;
  serviceChargeTreatment: ServiceChargeTreatment | null;
  serviceChargeChannels: TaxChannel[];
  taxPeriodMonths: number | null;
  taxPeriodStartDate: string | null;
  updatedAt: string | null;
  exemptItems: { id: string; name: string }[];
}

export interface PutTaxSettingsDto {
  tax_basis?: TaxBasis | null;
  price_includes_tax?: boolean;
  confirm_price_mode_change?: true;
  service_charge_enabled?: boolean;
  service_charge_rate?: number | null;
  service_charge_taxable?: boolean | null;
  service_charge_treatment?: ServiceChargeTreatment | null;
  service_charge_channels?: TaxChannel[];
  tax_period_months?: number | null;
  tax_period_start_date?: string | null;
}

/*
 * ---------- §3 tax groups ----------
 */
export interface TaxGroupDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  tax_treatment: TaxTreatment;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
  usage?: { menu_items: number; channels: number } | null;
  rates?: TaxRateDto[];
}

export interface TaxGroup {
  id: string;
  code: string;
  name: string;
  description: string | null;
  treatment: TaxTreatment;
  isActive: boolean;
  usage: { menuItems: number; channels: number } | null;
}

export interface CreateTaxGroupDto {
  code: string;
  name: string;
  description?: string;
  tax_treatment: TaxTreatment;
}

export interface PatchTaxGroupDto {
  name?: string;
  description?: string | null;
  is_active?: boolean;
}

/*
 * ---------- §4 head-office rates ----------
 */
export interface TaxRateDto {
  id: string;
  tax_group_id: string;
  tax_group_code: string;
  tax_group_name: string | null;
  country_code: string;
  rate_value: string;
  effective_from: string;
  effective_to: string | null;
  created_by?: string | null;
  created_at?: string | null;
  cancelled_at: string | null;
}

export interface TaxRate {
  id: string;
  groupId: string;
  groupCode: string;
  groupName: string | null;
  countryCode: string;
  rate: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  cancelledAt: string | null;
}

/*
 * cancelled · past · current · scheduled
 * (not started yet — the only one that can
 * be cancelled).
 */
export type RateState = "cancelled" | "past" | "current" | "scheduled";

export interface CreateTaxRateDto {
  tax_group_id: string;
  country_code: string;
  rate_value: number;
  effective_from: string;
}

/*
 * ---------- §5 channel groups ----------
 */
export interface ChannelTaxGroupDto {
  channel: TaxChannel;
  tax_group_id: string | null;
  tax_group_code: string | null;
  tax_group_name: string | null;
  tax_group_active: boolean | null;
}

export interface ChannelTaxGroup {
  channel: TaxChannel;
  groupId: string | null;
  groupCode: string | null;
  groupName: string | null;
  groupActive: boolean | null;
}

/*
 * ---------- §6 branches ----------
 */
export interface TaxBranchDto {
  id: string;
  code: string;
  name: string;
  country_code: string | null;
  currency_code: string | null;
  timezone_code: string | null;
  is_head_office: boolean;
  status: string;
  tax_registration_number?: string | null;
  commercial_registration_number?: string | null;
  einvoice_system?: string | null;
  exemption_approval_threshold?: string | null;
  active_overrides?: number;
}

export interface TaxBranch {
  id: string;
  code: string;
  name: string;
  countryCode: string | null;
  currencyCode: string | null;
  isHeadOffice: boolean;
  isActive: boolean;
  taxRegistrationNumber: string | null;
  commercialRegistrationNumber: string | null;
  einvoiceSystem: string | null;
  exemptionThreshold: number | null;
  activeOverrides: number;
}

export interface PutBranchTaxConfigDto {
  tax_registration_number?: string | null;
  commercial_registration_number?: string | null;
  einvoice_system?: string | null;
  exemption_approval_threshold?: number | null;
}

export type RateSource = "head_office" | "branch" | "treatment" | "missing";

export interface BranchGroupRateDto {
  tax_group_id: string;
  tax_group_code: string;
  tax_group_name: string | null;
  tax_treatment: TaxTreatment;
  head_office_rate: string | null;
  branch_rate: string | null;
  effective_rate: string | null;
  source: RateSource;
  branch_override_id: string | null;
}

export interface BranchRatesDto {
  branch: TaxBranchDto;
  as_of: string;
  groups: BranchGroupRateDto[];
}

export interface BranchGroupRate {
  groupId: string;
  groupCode: string;
  groupName: string | null;
  treatment: TaxTreatment;
  headOfficeRate: number | null;
  branchRate: number | null;
  effectiveRate: number | null;
  source: RateSource;
  overrideId: string | null;
}

export interface BranchRates {
  branch: TaxBranch;
  asOf: string;
  groups: BranchGroupRate[];
}

/*
 * ---------- §7 branch overrides ----------
 */
export const OVERRIDE_STATUSES = ["active", "scheduled", "ended", "cancelled"] as const;

export type OverrideStatus = (typeof OVERRIDE_STATUSES)[number];

export interface RateOverrideDto {
  id: string;
  branch_id: string;
  branch_name: string | null;
  country_code: string | null;
  tax_group_id: string;
  tax_group_code: string;
  tax_group_name: string | null;
  rate_value: string;
  head_office_rate: string | null;
  difference: string | null;
  effective_from: string;
  effective_to: string | null;
  reason: string | null;
  created_by?: string | null;
  created_by_name: string | null;
  created_at: string | null;
  ended_at: string | null;
  cancelled_at: string | null;
  status: OverrideStatus;
}

export interface RateOverride {
  id: string;
  branchId: string;
  branchName: string | null;
  groupId: string;
  groupCode: string;
  groupName: string | null;
  rate: number;
  headOfficeRate: number | null;
  difference: number | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string | null;
  createdByName: string | null;
  createdAt: string | null;
  status: OverrideStatus;
}

export interface CreateOverrideDto {
  tax_group_id: string;
  rate_value: number;
  effective_from: string;
  reason: string;
}

/*
 * ---------- §8 setup status + change log ----------
 */
export const SETUP_ISSUE_CODES = [
  "TAX_BASIS_MISSING",
  "PRICE_MODE_MISSING",
  "NO_TAX_GROUPS",
  "RATE_MISSING",
  "CHANNEL_GROUP_INACTIVE",
  "CHANNEL_GROUP_MISSING",
  "TAX_REGISTRATION_MISSING",
  "MENU_TAX_GROUP_UNKNOWN",
  "MENU_ITEM_WITHOUT_TAX_GROUP",
  "TAX_PERIOD_MISSING",
] as const;

export type SetupIssueCode = (typeof SETUP_ISSUE_CODES)[number];

export interface SetupIssueDto {
  severity: "error" | "warning";
  code: string;
  message?: string | null;
  country_code?: string;
  tax_group_code?: string;
  channel?: TaxChannel;
  branch_id?: string;
  codes?: string[];
  count?: number;
}

export interface SetupIssue {
  severity: "error" | "warning";
  code: string;
  /*
   * Unknown code → the server's message.
   */
  known: boolean;
  message: string | null;
  countryCode: string | null;
  groupCode: string | null;
  channel: TaxChannel | null;
  branchId: string | null;
  codes: string[];
  count: number | null;
}

export interface SetupStatus {
  ready: boolean;
  issues: SetupIssue[];
}

export const AUDIT_ENTITIES = [
  "settings",
  "tax_group",
  "tax_rate",
  "branch_rate",
  "branch_config",
  "channel_tax_group",
  "service_charge_exempt_items",
] as const;

export type AuditEntity = (typeof AUDIT_ENTITIES)[number];

export interface AuditEntryDto {
  id: string;
  entity: string;
  entity_id: string | null;
  branch_id: string | null;
  action: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  changed_by: string | null;
  changed_by_name: string | null;
  changed_at: string;
}

export interface AuditChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface AuditEntry {
  id: string;
  entity: string;
  entityId: string | null;
  branchId: string | null;
  action: string;
  changes: AuditChange[];
  changedByName: string | null;
  changedAt: string;
}

/*
 * ---------- §10 compute ----------
 */
export interface ComputeLineRequestDto {
  line_no: number;
  item_id?: string;
  combo_id?: string;
  tax_group_code?: string;
  quantity: number;
  unit_price: number;
  discount_amount?: number;
}

export interface ComputeRequestDto {
  branch_id: string;
  channel: TaxChannel;
  transaction_at?: string;
  lines: ComputeLineRequestDto[];
  tip_amount?: number;
  exemption_id?: string | null;
  source_document_type?: string;
  source_document_id?: string | null;
}

export interface ComputeLineDto {
  line_no: number;
  item_id: string | null;
  combo_id: string | null;
  tax_group_code: string | null;
  tax_group_source: string | null;
  tax_treatment: TaxTreatment | null;
  rate: string | null;
  rate_source: string | null;
  quantity: string;
  unit_price: string;
  discount_amount: string;
  gross_amount: string;
  net_amount: string;
  service_charge_amount: string;
  service_charge_exempt: boolean;
  sales_tax_amount: string;
  exempted_tax_amount: string;
  line_total: string;
}

export interface BreakdownDto {
  tax_type: "service_charge" | "sales_tax";
  tax_group_code: string | null;
  tax_treatment: TaxTreatment | null;
  rate: string | null;
  base: string;
  amount: string;
  exempted_amount?: string;
}

export interface ComputeTotalsDto {
  subtotal: string;
  service_charge: string;
  sales_tax: string;
  tip: string;
  grand_total: string;
}

export interface ComputeExemptionDto {
  id: string;
  reason_code: string;
  reason_name: string | null;
  entity_name: string;
  certificate_no: string | null;
  approved_tax_amount: string;
  exempted_amount: string;
  used: boolean;
}

export interface ComputeResultDto {
  calculation_log_id: string | null;
  branch_id: string;
  channel: TaxChannel;
  tax_date: string;
  currency_code: string | null;
  tax_basis: TaxBasis;
  price_includes_tax: boolean;
  service_charge_taxable: boolean | null;
  lines: ComputeLineDto[];
  breakdown: BreakdownDto[];
  raw: ComputeTotalsDto;
  totals: ComputeTotalsDto;
  raw_amount: string;
  rounded_amount: string;
  rounding_adjustment: string;
  exemption: ComputeExemptionDto | null;
}

/*
 * ---------- §11 calculation log ----------
 */
export interface CalcLogEntryDto {
  id: string;
  branch_id: string;
  branch_name: string | null;
  channel: TaxChannel | null;
  source_document_type: string | null;
  source_document_id: string | null;
  tax_date: string;
  currency_code: string | null;
  raw_amount: string;
  rounded_amount: string;
  rounding_adjustment: string;
  exemption_id: string | null;
  exempted_amount: string | null;
  estimated: boolean;
  client_occurred_at: string | null;
  server_received_at: string | null;
  created_by_name: string | null;
}

export interface CalcLogDetailDto extends CalcLogEntryDto {
  request_payload: ComputeRequestDto | null;
  response_payload: ComputeResultDto | null;
  breakdown?: BreakdownDto[];
}

/*
 * ---------- §12 exemption reasons ----------
 */
export interface ExemptionReasonDto {
  id: string;
  code: string;
  name: string;
  requires_certificate: boolean;
  requires_attachment: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface ExemptionReason {
  id: string;
  code: string;
  name: string;
  requiresCertificate: boolean;
  requiresAttachment: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface CreateReasonDto {
  code: string;
  name: string;
  requires_certificate: boolean;
  requires_attachment: boolean;
  sort_order: number;
}

export type PatchReasonDto = Partial<Omit<CreateReasonDto, "code"> & { is_active: boolean }>;

/*
 * ---------- §13 invoice exemptions ----------
 */
export const EXEMPTION_STATUSES = ["pending_approval", "approved", "used", "rejected", "cancelled"] as const;

export type ExemptionStatus = (typeof EXEMPTION_STATUSES)[number];

export type ApprovalMode = "threshold" | "self" | "manual";

export interface ExemptionDto {
  id: string;
  branch_id: string;
  branch_name: string | null;
  reason_code: string;
  reason_name: string | null;
  requires_attachment: boolean;
  entity_name: string;
  certificate_no: string | null;
  notes: string | null;
  tax_amount: string;
  currency_code: string | null;
  status: ExemptionStatus;
  approval_mode: ApprovalMode | null;
  has_attachment: boolean;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
  requested_by: string | null;
  requested_by_name: string | null;
  requested_at: string;
  decided_by_name: string | null;
  decided_at: string | null;
  rejection_reason: string | null;
  used_at: string | null;
  used_document_type: string | null;
  used_document_id: string | null;
  cancelled_at: string | null;
}

export interface Exemption {
  id: string;
  branchId: string;
  branchName: string | null;
  reasonCode: string;
  reasonName: string | null;
  requiresAttachment: boolean;
  entityName: string;
  certificateNo: string | null;
  notes: string | null;
  taxAmount: string;
  currencyCode: string | null;
  status: ExemptionStatus;
  approvalMode: ApprovalMode | null;
  hasAttachment: boolean;
  fileName: string | null;
  fileSize: number | null;
  requestedBy: string | null;
  requestedByName: string | null;
  requestedAt: string;
  decidedByName: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  usedAt: string | null;
  usedDocument: string | null;
  cancelledAt: string | null;
}

export interface CreateExemptionDto {
  branch_id: string;
  reason_code: string;
  entity_name: string;
  certificate_no?: string;
  notes?: string;
  tax_amount: number;
}

/*
 * ---------- menu items (MNU v1.1) ----------
 * For the service-charge exempt list and
 * the compute preview.
 */
export interface MenuItemOptionDto {
  id: string;
  name: string;
  sku: string | null;
  category_name: string | null;
  base_price: string | null;
}
