import {
  useQuery,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  linkStatus,
  useMyToday,
  type BranchZone,
} from "@onsetway/self-service";

/*
 * ==========================================
 * ME (employee self-service on Platform)
 * ==========================================
 *
 * GET /attendance/me/today answers both "who
 * am I as an employee" and "what can I punch
 * now". Shared by the apps page (strip) and
 * «My account» — one request, one cache.
 */
export function useSelf() {
  const today =
    useMyToday();

  return {
    today,
    link:
      linkStatus(today),
  };
}

interface AccessibleBranchDto {
  id: string;
  name: string;
  timezone_code: string;
}

export interface AccountBranch extends BranchZone {
  name: string;
}

/*
 * Branch time zones (GET /organization/
 * branches/accessible). Not allowed / failed
 * → none: times fall back to the device's.
 */
export function useBranchZones(enabled: boolean) {
  return useQuery({
    queryKey: [
      "organization",
      "branches",
      "accessible",
      "zones",
    ],
    queryFn: async () => {
      const { data } = await getApiClient().get<AccessibleBranchDto[]>(
        "/organization/branches/accessible",
      );

      return data.map<AccountBranch>((branch) => ({
        id: branch.id,
        name: branch.name,
        timezoneCode: branch.timezone_code,
      }));
    },
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  });
}
