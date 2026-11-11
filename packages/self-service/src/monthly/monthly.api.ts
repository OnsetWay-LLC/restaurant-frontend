import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
} from "../attendance/attendance.types";

import {
  mapSheet,
} from "./monthly-logic";

import type {
  GenerateResult,
  MonthlySheet,
  MonthlySheetDto,
  SheetStatus,
} from "./monthly.types";

/*
 * ==========================================
 * MONTHLY SHEETS API (HR v1.1 §9)
 * ==========================================
 *
 * POST /attendance/monthly-sheets/generate          att.monthly_sheet.generate
 * GET  /attendance/monthly-sheets (+ /:id)          att.monthly_sheet.view
 * POST /attendance/monthly-sheets/:id/manager-approve  att.monthly_sheet.approve
 * POST /attendance/monthly-sheets/:id/hr-approve       att.monthly_sheet.hr_approve (locks the month)
 * POST /attendance/monthly-sheets/:id/reject           att.monthly_sheet.hr_approve
 * GET  /attendance/me/monthly-sheets?period=          att.check_in.create (my own; null = not made yet)
 */
const client = () => getApiClient();

export interface SheetParams {
  /*
   * "YYYY-MM" (required by the server)
   */
  period: string;
  branchId?: string;
  employeeId?: string;
  status?: SheetStatus;
}

export async function generateSheets(body: { branch_id: string; period: string }): Promise<GenerateResult> {
  const { data } = await client().post<{ period: string; generated: number; kept_approved: number }>("/attendance/monthly-sheets/generate", body);

  return { period: data.period, generated: data.generated, keptApproved: data.kept_approved };
}

/*
 * One month of one branch is a bounded list
 * (its employees): the screen loads it all and
 * counts the tabs itself. Accepts a plain list
 * or a page.
 *
 * Only the contract's query (period,
 * branch_id, employee_id, status): no page /
 * limit — the server refuses fields it
 * doesn't know.
 */
export async function listSheets(p: SheetParams): Promise<MonthlySheet[]> {
  const { data } = await client().get<MonthlySheetDto[] | PageDto<MonthlySheetDto>>("/attendance/monthly-sheets", {
    params: { period: p.period, branch_id: p.branchId, employee_id: p.employeeId, status: p.status },
  });

  const rows = Array.isArray(data) ? data : data.items;

  return rows.map(mapSheet).sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}

export async function getSheet(id: string): Promise<MonthlySheet> {
  const { data } = await client().get<MonthlySheetDto>(`/attendance/monthly-sheets/${id}`);

  return mapSheet(data);
}

/*
 * P3 §5: `reason` only when the server asked
 * for it (422 ZERO_WORKED_DAYS_REASON_REQUIRED).
 */
const approveBody = (reason?: string) => (reason ? { reason } : undefined);

export async function managerApproveSheet(id: string, reason?: string): Promise<MonthlySheet> {
  const { data } = await client().post<MonthlySheetDto>(`/attendance/monthly-sheets/${id}/manager-approve`, approveBody(reason));

  return mapSheet(data);
}

export async function hrApproveSheet(id: string, reason?: string): Promise<MonthlySheet> {
  const { data } = await client().post<MonthlySheetDto>(`/attendance/monthly-sheets/${id}/hr-approve`, approveBody(reason));

  return mapSheet(data);
}

export async function rejectSheet(id: string, reason: string): Promise<MonthlySheet> {
  const { data } = await client().post<MonthlySheetDto>(`/attendance/monthly-sheets/${id}/reject`, { reason });

  return mapSheet(data);
}

/*
 * My own sheet for a month, with its days and
 * what's still pending; null while HR hasn't
 * made that month's sheets.
 */
export async function getMySheet(period: string): Promise<MonthlySheet | null> {
  const { data } = await client().get<MonthlySheetDto | null>("/attendance/me/monthly-sheets", { params: { period } });

  return data ? mapSheet(data) : null;
}
