import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
  Paged,
} from "../attendance/attendance.types";

import {
  mapAdvance,
  mapEligibilityCheck,
  mapMyAdvanceSummary,
} from "./advance-logic";

import type {
  Advance,
  AdvanceDto,
  AdvanceStatus,
  CreateAdvanceDto,
  DisburseDto,
  EligibilityCheck,
  EligibilityCheckDto,
  HrApproveDto,
  MyAdvanceSummary,
  MyAdvanceSummaryDto,
  RepaymentDto,
} from "./advances.types";

/*
 * ==========================================
 * ADVANCES API (HR v1.2 §2)
 * ==========================================
 *
 * POST /employee-advances/requests                 hr.advance.create (employee_id: on behalf)
 * GET  /employee-advances/requests (+ /:id)        hr.advance.view
 * GET  /employee-advances/me/requests              hr.advance.create
 * POST …/:id/actions/manager-approve               hr.advance.manager_approve
 * POST …/:id/actions/hr-approve                    hr.advance.hr_approve (+ repayment plan)
 * POST …/:id/actions/reject                        the current step's approver
 * POST …/:id/actions/cancel                        hr.advance.create (owner) / HR when approved
 * POST …/:id/actions/disburse                      hr.advance.disburse (journal entry)
 * POST …/:id/repayments  + Idempotency-Key         hr.advance.repayment.record
 *
 * Every action answers with the full advance.
 */
const client = () => getApiClient();

const BASE = "/employee-advances/requests";

export const ADVANCE_IDEMPOTENCY_HEADER = "Idempotency-Key";

export interface AdvanceParams {
  branchId?: string;
  employeeId?: string;
  status?: AdvanceStatus;
  page: number;
  limit: number;
}

const paged = (data: PageDto<AdvanceDto>): Paged<Advance> => ({
  items: data.items.map(mapAdvance),
  total: data.total,
});

export async function createAdvance(body: CreateAdvanceDto): Promise<Advance> {
  const { data } = await client().post<AdvanceDto>(BASE, body);

  return mapAdvance(data);
}

export async function listAdvances(p: AdvanceParams): Promise<Paged<Advance>> {
  const { data } = await client().get<PageDto<AdvanceDto>>(BASE, {
    params: { branch_id: p.branchId, employee_id: p.employeeId, status: p.status, page: p.page, limit: p.limit },
  });

  return paged(data);
}

export async function getAdvance(id: string): Promise<Advance> {
  const { data } = await client().get<AdvanceDto>(`${BASE}/${id}`);

  return mapAdvance(data);
}

export async function listMyAdvances(p: { status?: AdvanceStatus; page: number; limit: number }): Promise<Paged<Advance>> {
  const { data } = await client().get<PageDto<AdvanceDto>>("/employee-advances/me/requests", {
    params: { status: p.status, page: p.page, limit: p.limit },
  });

  return paged(data);
}

const action = async (id: string, name: string, body?: object): Promise<Advance> => {
  const { data } = await client().post<AdvanceDto>(`${BASE}/${id}/actions/${name}`, body);

  return mapAdvance(data);
};

export const managerApproveAdvance = (id: string, note?: string) => action(id, "manager-approve", note ? { note } : {});

export const hrApproveAdvance = (id: string, body: HrApproveDto) => action(id, "hr-approve", body);

export const rejectAdvance = (id: string, reason: string) => action(id, "reject", { reason });

export const cancelAdvance = (id: string) => action(id, "cancel");

export const disburseAdvance = (id: string, body: DisburseDto) => action(id, "disburse", body);

/*
 * The same key twice is recorded once (a
 * double click, a retry after a lost reply).
 */
export async function recordRepayment(id: string, body: RepaymentDto, idempotencyKey: string): Promise<Advance> {
  const { data } = await client().post<AdvanceDto>(`${BASE}/${id}/repayments`, body, {
    headers: { [ADVANCE_IDEMPOTENCY_HEADER]: idempotencyKey },
  });

  return mapAdvance(data);
}

/*
 * W3 §1: POST /employee-advances/eligibility-check
 * — yourself, or anyone with hr.advance.*.
 */
export async function checkEligibility(body: { employee_id?: string; amount: number }): Promise<EligibilityCheck> {
  const { data } = await client().post<EligibilityCheckDto>("/employee-advances/eligibility-check", body);

  return mapEligibilityCheck(data);
}

/*
 * W3 §3: GET /employee-advances/me/summary
 */
export async function getMyAdvanceSummary(): Promise<MyAdvanceSummary> {
  const { data } = await client().get<MyAdvanceSummaryDto>("/employee-advances/me/summary");

  return mapMyAdvanceSummary(data);
}
