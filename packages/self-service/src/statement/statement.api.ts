import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapStatement,
  statementParams,
} from "./statement-logic";

import type {
  AccountStatement,
  AccountStatementDto,
  StatementRange,
} from "./statement.types";

/*
 * ==========================================
 * ACCOUNT STATEMENT API (weekly edits v2 §4)
 * ==========================================
 *
 * GET /hr/employees/:id/account-statement?from&to   hr.payroll.view (branch)
 * GET /hr/me/account-statement?from&to              the linked employee
 */
export async function getEmployeeStatement(employeeId: string, range: StatementRange): Promise<AccountStatement> {
  const { data } = await getApiClient().get<AccountStatementDto>(`/hr/employees/${employeeId}/account-statement`, {
    params: statementParams(range),
  });

  return mapStatement(data);
}

export async function getMyStatement(range: StatementRange): Promise<AccountStatement> {
  const { data } = await getApiClient().get<AccountStatementDto>("/hr/me/account-statement", {
    params: statementParams(range),
  });

  return mapStatement(data);
}
