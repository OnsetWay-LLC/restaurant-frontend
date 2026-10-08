import {
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * COLLEAGUES (swap request)
 * ==========================================
 *
 * GET /hr/employees?branch_id=&employment_status=
 * active — needs hr.employee.view (asked the
 * Backend for a staff-readable list). Only the
 * id and the name are used here.
 */
export interface Colleague {
  id: string;
  fullName: string;
}

interface ColleaguePageDto {
  items: {
    id: string;
    full_name: string;
  }[];
}

export function useColleagues(branchId: string, enabled = true) {
  return useQuery({
    queryKey: ["hr", "employees", "list", { page: 1, limit: 100, branchId, status: "active" }, "colleagues"],
    queryFn: async () => {
      const { data } = await getApiClient().get<ColleaguePageDto>("/hr/employees", {
        params: {
          page: 1,
          limit: 100,
          branch_id: branchId,
          employment_status: "active",
        },
      });

      return data.items.map<Colleague>((row) => ({ id: row.id, fullName: row.full_name }));
    },
    placeholderData: keepPreviousData,
    enabled,
  });
}
