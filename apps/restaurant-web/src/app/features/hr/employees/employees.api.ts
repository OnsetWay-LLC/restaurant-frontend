import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapEmployee,
  mapEmployeeRow,
} from "./employee-logic";

import type {
  AttendanceMethod,
  CreateEmployeeRequestDto,
  Employee,
  EmployeeDto,
  EmployeeListParams,
  EmployeePageDto,
  EmployeeRow,
  UpdateEmployeeRequestDto,
} from "./employees.types";

/*
 * ==========================================
 * EMPLOYEES API (# HR — Employees.md v1.0)
 * ==========================================
 *
 *   GET   /hr/employees                          hr.employee.view    §4
 *   GET   /hr/employees/:id                      hr.employee.view    §5
 *   POST  /hr/employees                          hr.employee.create  §3
 *   PATCH /hr/employees/:id                      hr.employee.update  §6 (edit, status, end)
 *   PATCH /hr/employees/:id/attendance-method    hr.employee.update  §7
 *   PATCH /hr/employees/:id/user                 hr.employee.update  (HR & Attendance
 *                                                v1.0 §4: link / unlink a user)
 *
 * Branch-scoped users get their branches'
 * employees only (filtered on the server).
 */
export async function listEmployees(params: EmployeeListParams): Promise<{
  items: EmployeeRow[];
  total: number;
}> {
  const { data } = await getApiClient().get<EmployeePageDto>("/hr/employees", {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search?.trim() || undefined,
      branch_id: params.branchId,
      employment_status: params.status,
      position_id: params.positionId,
    },
  });

  return { items: data.items.map(mapEmployeeRow), total: data.total };
}

export async function getEmployee(employeeId: string): Promise<Employee> {
  const { data } = await getApiClient().get<EmployeeDto>(`/hr/employees/${employeeId}`);

  return mapEmployee(data);
}

export async function createEmployee(body: CreateEmployeeRequestDto): Promise<Employee> {
  const { data } = await getApiClient().post<EmployeeDto>("/hr/employees", body);

  return mapEmployee(data);
}

export async function updateEmployee(
  employeeId: string,
  body: UpdateEmployeeRequestDto,
): Promise<Employee> {
  const { data } = await getApiClient().patch<EmployeeDto>(`/hr/employees/${employeeId}`, body);

  return mapEmployee(data);
}

export async function setAttendanceMethod(
  employeeId: string,
  method: AttendanceMethod,
): Promise<Employee> {
  const { data } = await getApiClient().patch<EmployeeDto>(
    `/hr/employees/${employeeId}/attendance-method`,
    { attendance_method: method },
  );

  return mapEmployee(data);
}

/*
 * { user_id } links, { user_id: null }
 * unlinks. USER_ALREADY_LINKED when that user
 * belongs to another employee.
 */
export async function linkUser(employeeId: string, userId: string | null): Promise<Employee> {
  const { data } = await getApiClient().patch<EmployeeDto>(`/hr/employees/${employeeId}/user`, {
    user_id: userId,
  });

  return mapEmployee(data);
}
