import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
  Paged,
} from "../attendance/attendance.types";

import {
  mapDiscipline,
} from "./discipline-logic";

import type {
  CreateDisciplineDto,
  Discipline,
  DisciplineDecisionDto,
  DisciplineDto,
  DisciplineStatus,
  DisciplineType,
} from "./discipline.types";

/*
 * ==========================================
 * PENALTIES & INCENTIVES API (HR v1.1 §8)
 * ==========================================
 *
 * POST /hr/disciplinary-actions            hr.disciplinary_action.create
 * GET  /hr/disciplinary-actions (+ /:id)   hr.disciplinary_action.view
 * POST /hr/disciplinary-actions/:id/decision  hr.disciplinary_action.approve
 * POST /hr/disciplinary-actions/:id/cancel    hr.disciplinary_action.create
 * GET  /hr/me/disciplinary-actions         a linked employee
 */
const client = () => getApiClient();

export interface DisciplineParams {
  branchId?: string;
  employeeId?: string;
  status?: DisciplineStatus;
  type?: DisciplineType;
  /*
   * "YYYY-MM"
   */
  period?: string;
  page: number;
  limit: number;
}

const query = (p: Omit<DisciplineParams, "branchId" | "employeeId"> & Partial<Pick<DisciplineParams, "branchId" | "employeeId">>) => ({
  branch_id: p.branchId,
  employee_id: p.employeeId,
  status: p.status,
  action_type: p.type,
  period: p.period,
  page: p.page,
  limit: p.limit,
});

const paged = (data: PageDto<DisciplineDto>): Paged<Discipline> => ({
  items: data.items.map(mapDiscipline),
  total: data.total,
});

export async function createDiscipline(body: CreateDisciplineDto): Promise<Discipline> {
  const { data } = await client().post<DisciplineDto>("/hr/disciplinary-actions", body);

  return mapDiscipline(data);
}

export async function listDiscipline(p: DisciplineParams): Promise<Paged<Discipline>> {
  const { data } = await client().get<PageDto<DisciplineDto>>("/hr/disciplinary-actions", { params: query(p) });

  return paged(data);
}

export async function getDiscipline(id: string): Promise<Discipline> {
  const { data } = await client().get<DisciplineDto>(`/hr/disciplinary-actions/${id}`);

  return mapDiscipline(data);
}

export async function decideDiscipline(id: string, body: DisciplineDecisionDto): Promise<Discipline> {
  const { data } = await client().post<DisciplineDto>(`/hr/disciplinary-actions/${id}/decision`, body);

  return mapDiscipline(data);
}

export async function cancelDiscipline(id: string): Promise<Discipline> {
  const { data } = await client().post<DisciplineDto>(`/hr/disciplinary-actions/${id}/cancel`);

  return mapDiscipline(data);
}

export async function listMyDiscipline(p: Omit<DisciplineParams, "branchId" | "employeeId">): Promise<Paged<Discipline>> {
  const { data } = await client().get<PageDto<DisciplineDto>>("/hr/me/disciplinary-actions", { params: query(p) });

  return paged(data);
}
