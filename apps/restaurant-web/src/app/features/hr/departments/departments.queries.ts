import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createDepartment,
  listDepartments,
  updateDepartment,
  deleteDepartment,
} from "./departments.api";

import type {
  CreateDepartmentRequestDto,
  UpdateDepartmentRequestDto,
} from "./departments.types";

export const departmentKeys = {
  all: ["hr", "departments"] as const,
  list: (branchId: string | null) => ["hr", "departments", branchId ?? "all"] as const,
};

/*
 * Every department (the tree is small), or
 * one branch's + whole-restaurant ones.
 */
export function useDepartments(branchId: string | null = null, enabled = true) {
  return useQuery({
    queryKey: departmentKeys.list(branchId),
    queryFn: () => listDepartments({ branchId: branchId ?? undefined }),
    placeholderData: keepPreviousData,
    enabled,
    staleTime: 30_000,
  });
}

function useRefresh() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: departmentKeys.all });
}

export function useCreateDepartment() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: CreateDepartmentRequestDto) => createDepartment(body),
    onSuccess: refresh,
  });
}

export function useUpdateDepartment(departmentId: string) {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: UpdateDepartmentRequestDto) => updateDepartment(departmentId, body),
    onSuccess: refresh,
  });
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteDepartment(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: departmentKeys.all }),
      ]),
  });
}
