import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapAssignment,
  mapCorrection,
  mapOvertime,
  mapPunch,
  mapSummary,
  mapTemplate,
  mapToday,
} from "./attendance-logic";

import type {
  BranchSettingsDto,
  BulkAssignResultDto,
  CheckInDto,
  Correction,
  CorrectionDto,
  CorrectionRequestDto,
  DailySummary,
  DailySummaryDto,
  DecisionStatus,
  MeToday,
  MeTodayDto,
  Overtime,
  OvertimeDto,
  PageDto,
  Paged,
  Punch,
  PunchRequestDto,
  PunchState,
  ShiftAssignment,
  ShiftAssignmentDto,
  ShiftTemplate,
  ShiftTemplateDto,
  ShiftTemplateRequestDto,
  UpdateBranchSettingsDto,
} from "./attendance.types";

/*
 * ==========================================
 * ATTENDANCE API (HR & Attendance v1.0 §7–§11)
 * ==========================================
 *
 * §7  GET/PUT /attendance/branches/:id/settings          att.settings.configure
 * §8  POST/GET/GET:id/PATCH /attendance/shift-templates  att.shift_template.configure / att.shift.view
 *     POST /attendance/shift-assignments (+ /bulk), GET, DELETE   att.shift.assign / att.shift.view
 * §9  GET /attendance/me/today · POST /attendance/check-ins · GET /attendance/me/check-ins   att.check_in.create
 *     GET /attendance/me/shift-assignments (my own shifts, ≤ 62 days)                       att.check_in.create
 *     GET /attendance/check-ins                                    att.check_in.view
 * §10 POST /attendance/correction-requests · GET /attendance/me/correction-requests   att.correction.create
 *     GET /attendance/correction-requests · POST …/:id/approve · …/:id/reject   att.correction.approve
 * §11 GET /attendance/daily-summaries · POST …/recompute   att.summary.view / .recompute
 *     GET /attendance/overtime-records · POST …/:id/approve · …/:id/reject   att.overtime.approve
 *
 * Unused: GET /attendance/shift-templates/:id (the list has it all).
 */
const client = () => getApiClient();

const paged = <D, T>(data: PageDto<D>, map: (dto: D) => T): Paged<T> => ({ items: data.items.map(map), total: data.total });

// ---------- §7 ----------
export async function getBranchSettings(branchId: string): Promise<BranchSettingsDto> {
  const { data } = await client().get<BranchSettingsDto>(`/attendance/branches/${branchId}/settings`);

  return data;
}

export async function updateBranchSettings(branchId: string, body: UpdateBranchSettingsDto): Promise<BranchSettingsDto> {
  const { data } = await client().put<BranchSettingsDto>(`/attendance/branches/${branchId}/settings`, body);

  return data;
}

// ---------- §8 templates ----------
export async function listTemplates(params: { branchId?: string; includeInactive?: boolean }): Promise<ShiftTemplate[]> {
  const { data } = await client().get<ShiftTemplateDto[]>("/attendance/shift-templates", {
    params: { branch_id: params.branchId, include_inactive: params.includeInactive || undefined },
  });

  return data.map(mapTemplate);
}

export async function createTemplate(body: ShiftTemplateRequestDto): Promise<ShiftTemplate> {
  const { data } = await client().post<ShiftTemplateDto>("/attendance/shift-templates", body);

  return mapTemplate(data);
}

export async function updateTemplate(templateId: string, body: ShiftTemplateRequestDto): Promise<ShiftTemplate> {
  const { data } = await client().patch<ShiftTemplateDto>(`/attendance/shift-templates/${templateId}`, body);

  return mapTemplate(data);
}

// ---------- §8 assignments ----------
export interface AssignmentParams {
  branchId?: string;
  employeeId?: string;
  from: string;
  to: string;
}

export async function listAssignments(params: AssignmentParams): Promise<ShiftAssignment[]> {
  const { data } = await client().get<ShiftAssignmentDto[]>("/attendance/shift-assignments", {
    params: { branch_id: params.branchId, employee_id: params.employeeId, date_from: params.from, date_to: params.to },
  });

  return data.map(mapAssignment);
}

/*
 * My own shifts (staff have no
 * att.shift.view): same rows as the list
 * above, only mine. Range ≤ 62 days.
 */
export async function listMyAssignments(params: { from: string; to: string }): Promise<ShiftAssignment[]> {
  const { data } = await client().get<ShiftAssignmentDto[]>("/attendance/me/shift-assignments", {
    params: { date_from: params.from, date_to: params.to },
  });

  return data.map(mapAssignment);
}

export async function createAssignment(body: { employee_id: string; shift_template_id: string; work_date: string }): Promise<ShiftAssignment> {
  const { data } = await client().post<ShiftAssignmentDto>("/attendance/shift-assignments", body);

  return mapAssignment(data);
}

export async function bulkAssign(body: { employee_ids: string[]; shift_template_id: string; date_from: string; date_to: string }): Promise<BulkAssignResultDto> {
  const { data } = await client().post<BulkAssignResultDto>("/attendance/shift-assignments/bulk", body);

  return data;
}

export async function deleteAssignment(assignmentId: string): Promise<void> {
  await client().delete(`/attendance/shift-assignments/${assignmentId}`);
}

// ---------- §9 punches ----------
export async function getMyToday(): Promise<MeToday> {
  const { data } = await client().get<MeTodayDto>("/attendance/me/today");

  return mapToday(data);
}

export async function punch(body: PunchRequestDto): Promise<{ punch: Punch; state: PunchState; summary: DailySummary | null }> {
  const { data } = await client().post<{ check_in: CheckInDto; state: PunchState; summary: DailySummaryDto | null }>("/attendance/check-ins", body);

  return { punch: mapPunch(data.check_in), state: data.state, summary: data.summary ? mapSummary(data.summary) : null };
}

export async function listMyPunches(params: { from: string; to: string }): Promise<Punch[]> {
  const { data } = await client().get<CheckInDto[]>("/attendance/me/check-ins", {
    params: { date_from: params.from, date_to: params.to },
  });

  return data.map(mapPunch);
}

export async function listPunches(params: AssignmentParams): Promise<Punch[]> {
  const { data } = await client().get<CheckInDto[]>("/attendance/check-ins", {
    params: { branch_id: params.branchId, employee_id: params.employeeId, date_from: params.from, date_to: params.to },
  });

  return data.map(mapPunch);
}

// ---------- §10 corrections ----------
export interface DecisionListParams {
  branchId?: string;
  employeeId?: string;
  status?: DecisionStatus;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

const decisionParams = (p: DecisionListParams) => ({
  branch_id: p.branchId,
  employee_id: p.employeeId,
  status: p.status,
  date_from: p.from,
  date_to: p.to,
  page: p.page,
  limit: p.limit,
});

export async function requestCorrection(body: CorrectionRequestDto): Promise<Correction> {
  const { data } = await client().post<CorrectionDto>("/attendance/correction-requests", body);

  return mapCorrection(data);
}

export async function listMyCorrections(params: DecisionListParams): Promise<Paged<Correction>> {
  const { data } = await client().get<PageDto<CorrectionDto>>("/attendance/me/correction-requests", { params: decisionParams(params) });

  return paged(data, mapCorrection);
}

export async function listCorrections(params: DecisionListParams): Promise<Paged<Correction>> {
  const { data } = await client().get<PageDto<CorrectionDto>>("/attendance/correction-requests", { params: decisionParams(params) });

  return paged(data, mapCorrection);
}

export async function approveCorrection(id: string): Promise<Correction> {
  const { data } = await client().post<CorrectionDto>(`/attendance/correction-requests/${id}/approve`);

  return mapCorrection(data);
}

export async function rejectCorrection(id: string, reason: string): Promise<Correction> {
  const { data } = await client().post<CorrectionDto>(`/attendance/correction-requests/${id}/reject`, { reason });

  return mapCorrection(data);
}

// ---------- §11 summaries + overtime ----------
export interface SummaryParams {
  branchId?: string;
  employeeId?: string;
  from: string;
  to: string;
  status?: "computed" | "flagged_for_review";
  page: number;
  limit: number;
}

export async function listSummaries(params: SummaryParams): Promise<Paged<DailySummary>> {
  const { data } = await client().get<PageDto<DailySummaryDto>>("/attendance/daily-summaries", {
    params: {
      branch_id: params.branchId,
      employee_id: params.employeeId,
      date_from: params.from,
      date_to: params.to,
      status: params.status,
      page: params.page,
      limit: params.limit,
    },
  });

  return paged(data, mapSummary);
}

export async function recompute(body: { branch_id: string; employee_id?: string; date_from: string; date_to: string }): Promise<number> {
  const { data } = await client().post<{ recomputed: number }>("/attendance/daily-summaries/recompute", body);

  return data.recomputed;
}

export async function listOvertime(params: DecisionListParams): Promise<Paged<Overtime>> {
  const { data } = await client().get<PageDto<OvertimeDto>>("/attendance/overtime-records", { params: decisionParams(params) });

  return paged(data, mapOvertime);
}

export async function approveOvertime(id: string): Promise<Overtime> {
  const { data } = await client().post<OvertimeDto>(`/attendance/overtime-records/${id}/approve`);

  return mapOvertime(data);
}

export async function rejectOvertime(id: string, reason: string): Promise<Overtime> {
  const { data } = await client().post<OvertimeDto>(`/attendance/overtime-records/${id}/reject`, { reason });

  return mapOvertime(data);
}
