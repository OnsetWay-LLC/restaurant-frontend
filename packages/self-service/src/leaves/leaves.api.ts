import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
  Paged,
} from "../attendance/attendance.types";

import {
  mapAbsence,
  mapBalance,
  mapLeaveRequest,
  mapLeaveType,
  mapLedgerLine,
  mapShortLeave,
  mapTier,
} from "./leave-logic";

import type {
  Absence,
  AbsenceDto,
  AbsenceRunResultDto,
  ConversionResultDto,
  CreateLeaveRequestDto,
  CreateShortLeaveDto,
  DecisionDto,
  EntitlementDto,
  EvaluateResultDto,
  LatenessPolicyDto,
  LatenessTier,
  LatenessTierDto,
  LeaveBalance,
  LeaveBalancesDto,
  LeaveRequest,
  LeaveRequestDto,
  LeaveStatus,
  LeaveType,
  LeaveTypeDto,
  LeaveTypeRequestDto,
  LedgerLine,
  LedgerLineDto,
  ShortLeave,
  ShortLeaveDto,
} from "./leaves.types";

/*
 * ==========================================
 * LEAVES API (HR Contract v1.1 §2–§7)
 * ==========================================
 *
 * §2 GET/POST/PATCH /attendance/leave-types
 * §3 POST /attendance/leave-entitlements (+ /bulk), PATCH …/:id
 *    GET /attendance/leave-balances · /leave-ledger · /me/leave-balances · /me/leave-ledger
 * §4 POST/GET /attendance/leave-requests, GET /me/leave-requests, GET …/:id
 *    POST …/:id/hr-decision · …/manager-decision · …/cancel
 * §5 same for /attendance/short-leave-requests + POST /short-leave-conversion/run
 * §6 POST /attendance/absences/run · GET /absences · POST …/:id/void
 * §7 GET/PUT /attendance/lateness-policy · POST /attendance/lateness/evaluate
 */
const client = () => getApiClient();

const paged = <D, M>(data: PageDto<D>, map: (dto: D) => M): Paged<M> => ({
  items: data.items.map(map),
  total: data.total,
});

// ---------- §2 ----------
export async function listLeaveTypes(includeInactive: boolean): Promise<LeaveType[]> {
  const { data } = await client().get<LeaveTypeDto[]>("/attendance/leave-types", {
    params: includeInactive ? { include_inactive: true } : undefined,
  });

  return data.map(mapLeaveType).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}

export async function createLeaveType(body: LeaveTypeRequestDto): Promise<LeaveType> {
  const { data } = await client().post<LeaveTypeDto>("/attendance/leave-types", body);

  return mapLeaveType(data);
}

export async function updateLeaveType(id: string, body: LeaveTypeRequestDto): Promise<LeaveType> {
  const { data } = await client().patch<LeaveTypeDto>(`/attendance/leave-types/${id}`, body);

  return mapLeaveType(data);
}

// ---------- §3 ----------
export async function allocateEntitlement(body: { employee_id: string; leave_type_id: string; year: number; allocated_days?: number }) {
  const { data } = await client().post<EntitlementDto>("/attendance/leave-entitlements", body);

  return data;
}

export async function bulkAllocate(body: { leave_type_id: string; year: number; branch_id?: string; allocated_days?: number }) {
  const { data } = await client().post<{ created: number; allocated_days: string }>("/attendance/leave-entitlements/bulk", body);

  return { created: data.created, allocatedDays: Number(data.allocated_days) };
}

export async function adjustEntitlement(id: string, body: { allocated_days: number; reason: string }) {
  const { data } = await client().patch<EntitlementDto>(`/attendance/leave-entitlements/${id}`, body);

  return data;
}

export async function getBalances(employeeId: string, year: number): Promise<LeaveBalance[]> {
  const { data } = await client().get<LeaveBalancesDto>("/attendance/leave-balances", { params: { employee_id: employeeId, year } });

  return data.balances.map(mapBalance);
}

export async function getMyBalances(year: number): Promise<LeaveBalance[]> {
  const { data } = await client().get<LeaveBalancesDto>("/attendance/me/leave-balances", { params: { year } });

  return data.balances.map(mapBalance);
}

export interface LedgerParams {
  employeeId?: string;
  typeId?: string;
  year: number;
  page: number;
  limit: number;
}

export async function getLedger(p: LedgerParams): Promise<Paged<LedgerLine>> {
  const { data } = await client().get<PageDto<LedgerLineDto>>("/attendance/leave-ledger", {
    params: { employee_id: p.employeeId, leave_type_id: p.typeId, year: p.year, page: p.page, limit: p.limit },
  });

  return paged(data, mapLedgerLine);
}

export async function getMyLedger(p: Omit<LedgerParams, "employeeId">): Promise<Paged<LedgerLine>> {
  const { data } = await client().get<PageDto<LedgerLineDto>>("/attendance/me/leave-ledger", {
    params: { leave_type_id: p.typeId, year: p.year, page: p.page, limit: p.limit },
  });

  return paged(data, mapLedgerLine);
}

// ---------- §4 / §5 ----------
export interface LeaveListParams {
  branchId?: string;
  employeeId?: string;
  status?: LeaveStatus;
  dateFrom?: string;
  dateTo?: string;
  page: number;
  limit: number;
}

const listParams = (p: LeaveListParams) => ({
  branch_id: p.branchId,
  employee_id: p.employeeId,
  status: p.status,
  date_from: p.dateFrom,
  date_to: p.dateTo,
  page: p.page,
  limit: p.limit,
});

export async function createLeaveRequest(body: CreateLeaveRequestDto): Promise<LeaveRequest> {
  const { data } = await client().post<LeaveRequestDto>("/attendance/leave-requests", body);

  return mapLeaveRequest(data);
}

export async function listLeaveRequests(p: LeaveListParams): Promise<Paged<LeaveRequest>> {
  const { data } = await client().get<PageDto<LeaveRequestDto>>("/attendance/leave-requests", { params: listParams(p) });

  return paged(data, mapLeaveRequest);
}

export async function listMyLeaveRequests(p: LeaveListParams): Promise<Paged<LeaveRequest>> {
  const { data } = await client().get<PageDto<LeaveRequestDto>>("/attendance/me/leave-requests", { params: listParams(p) });

  return paged(data, mapLeaveRequest);
}

export async function getLeaveRequest(id: string): Promise<LeaveRequest> {
  const { data } = await client().get<LeaveRequestDto>(`/attendance/leave-requests/${id}`);

  return mapLeaveRequest(data);
}

export type LeaveKind = "leave" | "short";

const base = (kind: LeaveKind) => (kind === "leave" ? "/attendance/leave-requests" : "/attendance/short-leave-requests");

export async function decideLeave(kind: LeaveKind, id: string, stage: "hr" | "manager", body: DecisionDto) {
  await client().post(`${base(kind)}/${id}/${stage === "hr" ? "hr-decision" : "manager-decision"}`, body);
}

export async function cancelLeave(kind: LeaveKind, id: string) {
  await client().post(`${base(kind)}/${id}/cancel`);
}

export async function createShortLeave(body: CreateShortLeaveDto): Promise<ShortLeave> {
  const { data } = await client().post<ShortLeaveDto>("/attendance/short-leave-requests", body);

  return mapShortLeave(data);
}

export async function listShortLeaves(p: LeaveListParams): Promise<Paged<ShortLeave>> {
  const { data } = await client().get<PageDto<ShortLeaveDto>>("/attendance/short-leave-requests", { params: listParams(p) });

  return paged(data, mapShortLeave);
}

export async function listMyShortLeaves(p: LeaveListParams): Promise<Paged<ShortLeave>> {
  const { data } = await client().get<PageDto<ShortLeaveDto>>("/attendance/me/short-leave-requests", { params: listParams(p) });

  return paged(data, mapShortLeave);
}

export async function runConversion(body: { branch_id: string; period: string }): Promise<ConversionResultDto> {
  const { data } = await client().post<ConversionResultDto>("/attendance/short-leave-conversion/run", body);

  return data;
}

// ---------- §6 ----------
export interface AbsenceParams {
  branchId?: string;
  employeeId?: string;
  dateFrom?: string;
  dateTo?: string;
  includeVoided?: boolean;
  page: number;
  limit: number;
}

export async function listAbsences(p: AbsenceParams): Promise<Paged<Absence>> {
  const { data } = await client().get<PageDto<AbsenceDto>>("/attendance/absences", {
    params: {
      branch_id: p.branchId,
      employee_id: p.employeeId,
      date_from: p.dateFrom,
      date_to: p.dateTo,
      include_voided: p.includeVoided || undefined,
      page: p.page,
      limit: p.limit,
    },
  });

  return paged(data, mapAbsence);
}

export async function runAbsences(body: { branch_id: string; date_from: string; date_to: string }): Promise<AbsenceRunResultDto> {
  const { data } = await client().post<AbsenceRunResultDto>("/attendance/absences/run", body);

  return data;
}

export async function voidAbsence(id: string, reason: string) {
  await client().post(`/attendance/absences/${id}/void`, { reason });
}

// ---------- §7 ----------
export async function getLatenessPolicy(): Promise<LatenessTier[]> {
  const { data } = await client().get<LatenessPolicyDto>("/attendance/lateness-policy");

  return data.tiers.map(mapTier);
}

export async function saveLatenessPolicy(body: { tiers: LatenessTierDto[] }): Promise<LatenessTier[]> {
  const { data } = await client().put<LatenessPolicyDto>("/attendance/lateness-policy", body);

  return (data?.tiers ?? body.tiers).map(mapTier);
}

export async function evaluateLateness(body: { branch_id: string; period: string }): Promise<EvaluateResultDto> {
  const { data } = await client().post<EvaluateResultDto>("/attendance/lateness/evaluate", body);

  return data;
}
