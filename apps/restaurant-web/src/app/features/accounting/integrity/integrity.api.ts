import {
  useQuery,
} from "@tanstack/react-query";

import {
  menuGet,
} from "../../menu/menu-common";

import {
  normalizeIntegrityReport,
} from "./integrity-logic";

/*
 * ==========================================
 * ACCOUNTING INTEGRITY CHECK — REQUEST
 * ==========================================
 *
 * GET /accounting/integrity-check
 * (acc.general-ledger.view). Under
 * ["accounting", …] so any accounting write
 * refreshes it; "Check again" refetches.
 */
export const integrityKey = ["accounting", "integrity-check"] as const;

export function useIntegrityCheck() {
  return useQuery({
    queryKey: integrityKey,
    queryFn: async () => normalizeIntegrityReport(await menuGet<unknown>("/accounting/integrity-check")),
    staleTime: 0,
  });
}
