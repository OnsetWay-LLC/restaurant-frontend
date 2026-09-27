import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  AccessibleBranch,
  AccessibleBranchApiDto,
} from "./branch.types";

/*
 * GET /organization/branches/accessible
 *
 * Runtime selector list: the Backend already
 * returns only the current user's authorized,
 * active branches.
 */
export async function getAccessibleBranches(): Promise<AccessibleBranch[]> {
  const { data } = await getApiClient().get<AccessibleBranchApiDto[]>(
    "/organization/branches/accessible",
  );

  return data
    .filter((branch) => branch.status === "active")
    .map((branch) => ({
      id: branch.id,
      code: branch.code,
      name: branch.name,
      isHeadOffice: branch.is_head_office,
      currencyCode: branch.currency_code,
      timezoneCode: branch.timezone_code,
      countryCode: branch.country_code,
    }));
}

export const accessibleBranchesQueryKey = [
  "organization",
  "branches",
  "accessible",
] as const;
