/*
 * ==========================================
 * BRANCH (administration)
 * ==========================================
 *
 * restaurant-profile-and-branches.md §7, §11,
 * §12, §18, §21
 */
export const CONTRACT_TYPES = [
  "company_owned",
  "franchise",
  "managed_third_party",
] as const;

export type ContractType = (typeof CONTRACT_TYPES)[number];

export const BRANCH_STATUSES = [
  "active",
  "inactive",
] as const;

export type BranchStatus = (typeof BRANCH_STATUSES)[number];

export interface BranchDto {
  id: string;
  restaurant_profile_id?: string;
  parent_branch_id: string | null;
  hierarchy_path?: string;
  level_no?: number;
  code: string;
  name: string;
  contract_type: ContractType | null;
  is_head_office: boolean;
  currency_code: string;
  timezone_code: string;
  country_code: string;
  status: BranchStatus;

  /*
   * Set when deleted with history (archived).
   */
  archived_at?: string | null;

  /*
   * Map position (DLV §1), as text, or null
   * when not set. Needed for delivery zones
   * drawn as a radius around the branch.
   */
  latitude?: string | null;
  longitude?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Branch {
  id: string;
  parentBranchId: string | null;
  levelNo: number;

  /*
   * Technical ID: sent to the API, never
   * shown to people.
   */
  code: string;

  name: string;
  /*
   * null only in the short record (§8).
   */
  contractType: ContractType | null;
  isHeadOffice: boolean;
  currencyCode: string;
  timezoneCode: string;
  countryCode: string;
  status: BranchStatus;
  archivedAt: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateBranchRequestDto {
  parent_branch_id: string | null;
  code: string;
  name: string;
  contract_type: ContractType;
  is_head_office: boolean;
  currency_code: string;
  timezone_code: string;
  country_code: string;

  /*
   * Every branch is its own tax entity
   * (weekly edits v2 §5): both numbers are
   * required and unique across branches.
   */
  tax_registration_number: string;
  commercial_registration_number: string;

  /*
   * Sent together or not at all (DLV §1).
   */
  latitude?: number;
  longitude?: number;
}

/*
 * PATCH /organization/branches/:id — the
 * parent and "head office" can't change.
 * We never send `code` (it's hidden).
 */
export type UpdateBranchRequestDto = Partial<{
  name: string;
  contract_type: ContractType;
  currency_code: string;
  timezone_code: string;
  country_code: string;
  status: BranchStatus;

  /*
   * Always both; null + null clears the
   * position (DLV §1).
   */
  latitude: number | null;
  longitude: number | null;

  /*
   * O1 §1: a branch with posted entries
   * needs both to change its contract type
   * (else 409 CONTRACT_TYPE_CHANGE_NEEDS_
   * CONFIRMATION with from / to).
   */
  confirm_contract_type_change: boolean;
  contract_type_change_reason: string;
}>;
