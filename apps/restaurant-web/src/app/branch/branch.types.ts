/*
 * ==========================================
 * ACCESSIBLE BRANCH
 * ==========================================
 *
 * GET /organization/branches/accessible
 * (restaurant-profile-and-branches.md §8):
 * authorized + active branches only.
 */
export interface AccessibleBranchApiDto {
  id: string;
  code: string;
  name: string;
  is_head_office: boolean;
  currency_code: string;
  timezone_code: string;
  country_code: string;
  status: "active" | "inactive";
}

export interface AccessibleBranch {
  id: string;
  code: string;
  name: string;
  isHeadOffice: boolean;
  currencyCode: string;
  timezoneCode: string;
  countryCode: string;
}

/*
 * Selector value meaning "all my branches"
 * (only for users with tenant access).
 */
export const ALL_BRANCHES =
  "__all__";
