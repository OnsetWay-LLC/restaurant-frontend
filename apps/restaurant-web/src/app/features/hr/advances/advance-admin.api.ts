import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapAdvance,
  type Advance,
  type AdvanceDto,
  type PageDto,
  type Paged,
} from "@onsetway/self-service";

import {
  mapDashboard,
  mapOverdueLine,
  mapPlanChanges,
  mapPolicies,
  mapPolicy,
} from "./advance-admin-logic";

import type {
  AdvanceDashboard,
  AdvanceDashboardDto,
  AdvancePolicy,
  AdvancePolicyDto,
  AdvancePolicyRequestDto,
  DeferDto,
  OverdueLine,
  OverdueLineDto,
  PlanChange,
  PlanChangeDto,
  RescheduleDto,
  SavePolicyResultDto,
} from "./advance-admin.types";

/*
 * ==========================================
 * ADVANCES ADMIN API (W3 HR §1, §3, §4)
 * ==========================================
 *
 * GET  /employee-advances/policies                     hr.advance.view
 * PUT  /employee-advances/policy                       hr.advance_policy.configure
 * GET  /employee-advances/dashboard                    hr.advance.view
 * GET  /employee-advances/overdue                      hr.advance.view
 * POST …/requests/:id/actions/reschedule               hr.advance.repayment_plan.amend
 * POST …/requests/:id/lines/:lineId/actions/defer      hr.advance.installment.defer
 * GET  …/requests/:id/plan-changes                     hr.advance.view
 *
 * Unused: GET /employee-advances/policy?branch_id
 * (the list already holds every policy).
 */
const client = () => getApiClient();

const BASE = "/employee-advances";

export async function listAdvancePolicies(): Promise<AdvancePolicy[]> {
  const { data } = await client().get<AdvancePolicyDto[] | { items?: AdvancePolicyDto[] }>(`${BASE}/policies`);

  return mapPolicies(data);
}

export async function saveAdvancePolicy(body: AdvancePolicyRequestDto): Promise<{ policy: AdvancePolicy; overLimit: number }> {
  const { data } = await client().put<SavePolicyResultDto>(`${BASE}/policy`, body);

  return { policy: mapPolicy(data.policy), overLimit: data.existing_over_limit ?? 0 };
}

export interface DashboardParams {
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export async function getAdvanceDashboard(p: DashboardParams): Promise<AdvanceDashboard> {
  const { data } = await client().get<AdvanceDashboardDto>(`${BASE}/dashboard`, {
    params: { branch_id: p.branchId, date_from: p.dateFrom, date_to: p.dateTo },
  });

  return mapDashboard(data);
}

export interface OverdueParams {
  branchId?: string;
  page: number;
  limit: number;
}

export async function listOverdueInstallments(p: OverdueParams): Promise<Paged<OverdueLine>> {
  const { data } = await client().get<PageDto<OverdueLineDto>>(`${BASE}/overdue`, {
    params: { branch_id: p.branchId, page: p.page, limit: p.limit },
  });

  return { items: data.items.map(mapOverdueLine), total: data.total };
}

export async function rescheduleAdvance(id: string, body: RescheduleDto): Promise<Advance> {
  const { data } = await client().post<AdvanceDto>(`${BASE}/requests/${id}/actions/reschedule`, body);

  return mapAdvance(data);
}

export async function deferInstallment(id: string, lineId: string, body: DeferDto): Promise<Advance> {
  const { data } = await client().post<AdvanceDto>(`${BASE}/requests/${id}/lines/${lineId}/actions/defer`, body);

  return mapAdvance(data);
}

export async function listPlanChanges(id: string): Promise<PlanChange[]> {
  const { data } = await client().get<PlanChangeDto[] | { items?: PlanChangeDto[] }>(`${BASE}/requests/${id}/plan-changes`);

  return mapPlanChanges(data);
}
