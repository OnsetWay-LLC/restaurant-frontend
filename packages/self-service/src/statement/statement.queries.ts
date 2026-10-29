import {
  keepPreviousData,
  useQuery,
} from "@tanstack/react-query";

import {
  getEmployeeStatement,
  getMyStatement,
} from "./statement.api";

import {
  isRangeBackwards,
} from "./statement-logic";

import type {
  StatementRange,
} from "./statement.types";

export const statementKeys = {
  employee: (employeeId: string, range: StatementRange) => ["account-statement", employeeId, range] as const,
  mine: (range: StatementRange) => ["account-statement", "me", range] as const,
};

/*
 * A backwards range isn't asked for (the
 * screen explains it instead).
 */
export function useEmployeeStatement(employeeId: string, range: StatementRange) {
  return useQuery({
    queryKey: statementKeys.employee(employeeId, range),
    queryFn: () => getEmployeeStatement(employeeId, range),
    enabled: Boolean(employeeId) && !isRangeBackwards(range),
    placeholderData: keepPreviousData,
  });
}

export function useMyStatement(range: StatementRange) {
  return useQuery({
    queryKey: statementKeys.mine(range),
    queryFn: () => getMyStatement(range),
    enabled: !isRangeBackwards(range),
    placeholderData: keepPreviousData,
  });
}
