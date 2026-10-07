import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createEmployee,
  getEmployee,
  linkUser,
  listEmployees,
  setAttendanceMethod,
  updateEmployee,
} from "./employees.api";

import type {
  AttendanceMethod,
  CreateEmployeeRequestDto,
  EmployeeListParams,
  UpdateEmployeeRequestDto,
} from "./employees.types";

export const employeeKeys = {
  all: ["hr", "employees"] as const,
  list: (params: EmployeeListParams) => ["hr", "employees", "list", params] as const,
  detail: (employeeId: string) => ["hr", "employees", "detail", employeeId] as const,
};

export function useEmployees(params: EmployeeListParams, enabled = true) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: () => listEmployees(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Only the total (limit 1): status chip
 * counts.
 */
export function useEmployeeCount(params: Omit<EmployeeListParams, "page" | "limit">) {
  return useQuery({
    queryKey: employeeKeys.list({ ...params, page: 1, limit: 1 }),
    queryFn: () => listEmployees({ ...params, page: 1, limit: 1 }),
    select: (data) => data.total,
  });
}

export function useEmployee(employeeId: string) {
  return useQuery({
    queryKey: employeeKeys.detail(employeeId),
    queryFn: () => getEmployee(employeeId),
    enabled: Boolean(employeeId),
  });
}

export function useCreateEmployee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateEmployeeRequestDto) => createEmployee(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
  });
}

export function useUpdateEmployee(employeeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateEmployeeRequestDto) => updateEmployee(employeeId, body),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(employeeId), employee);

      return queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

/*
 * Link / unlink the system user (v1.0 §4).
 */
export function useLinkUser(employeeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string | null) => linkUser(employeeId, userId),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(employeeId), employee);

      return queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}

export function useSetAttendanceMethod(employeeId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (method: AttendanceMethod) => setAttendanceMethod(employeeId, method),
    onSuccess: (employee) => {
      queryClient.setQueryData(employeeKeys.detail(employeeId), employee);

      return queryClient.invalidateQueries({ queryKey: employeeKeys.all });
    },
  });
}
