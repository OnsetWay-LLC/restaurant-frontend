import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  mapDepartment,
} from "./department-logic";

import type {
  CreateDepartmentRequestDto,
  Department,
  DepartmentDto,
  UpdateDepartmentRequestDto,
} from "./departments.types";

/*
 * ==========================================
 * DEPARTMENTS API (HR & Attendance v1.0 §2)
 * ==========================================
 *
 *   GET   /org/departments?branch_id=&search=   org.department.view (array;
 *                                                with branch_id: that branch +
 *                                                whole-restaurant ones)
 *   GET   /org/departments/:id                  org.department.view (not used:
 *                                                the list has every field)
 *   POST  /org/departments                      org.department.manage
 *   PATCH /org/departments/:id                  org.department.manage (null clears)
 */
export async function listDepartments(params: { branchId?: string; search?: string } = {}): Promise<Department[]> {
  const { data } = await getApiClient().get<DepartmentDto[]>("/org/departments", {
    params: {
      branch_id: params.branchId,
      search: params.search?.trim() || undefined,
    },
  });

  return data.map(mapDepartment);
}

export async function createDepartment(body: CreateDepartmentRequestDto): Promise<Department> {
  const { data } = await getApiClient().post<DepartmentDto>("/org/departments", body);

  return mapDepartment(data);
}

export async function updateDepartment(departmentId: string, body: UpdateDepartmentRequestDto): Promise<Department> {
  const { data } = await getApiClient().patch<DepartmentDto>(`/org/departments/${departmentId}`, body);

  return mapDepartment(data);
}

/*
 * DELETE (after-test contract §A): never used
 * → { deleted }; has history → { archived }.
 * org.department.manage — sub-departments / job titles → 409 DEPARTMENT_IN_USE
 */
export async function deleteDepartment(id: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/org/departments/${id}`);

  return data ?? {};
}
