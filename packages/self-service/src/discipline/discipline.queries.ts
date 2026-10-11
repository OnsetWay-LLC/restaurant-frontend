import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  cancelDiscipline,
  createDiscipline,
  decideDiscipline,
  getDiscipline,
  listDiscipline,
  listMyDiscipline,
  type DisciplineParams,
} from "./discipline.api";

import type {
  CreateDisciplineDto,
  DisciplineDecisionDto,
} from "./discipline.types";

export const disciplineKeys = {
  all: ["discipline"] as const,
  list: (params: DisciplineParams) => ["discipline", "list", params] as const,
  mine: (params: Omit<DisciplineParams, "branchId" | "employeeId">) => ["discipline", "me", params] as const,
  detail: (id: string) => ["discipline", "detail", id] as const,
};

export function useDisciplineList(params: DisciplineParams, enabled = true) {
  return useQuery({
    queryKey: disciplineKeys.list(params),
    queryFn: () => listDiscipline(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMyDiscipline(params: Omit<DisciplineParams, "branchId" | "employeeId">, enabled = true) {
  return useQuery({
    queryKey: disciplineKeys.mine(params),
    queryFn: () => listMyDiscipline(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useDiscipline(id: string | null) {
  return useQuery({
    queryKey: disciplineKeys.detail(id ?? ""),
    queryFn: () => getDiscipline(id as string),
    enabled: Boolean(id),
  });
}

/*
 * Every change refreshes all lists (status
 * tabs, the employee's tab, «My account»).
 */
function useRefresh() {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: disciplineKeys.all });
}

export function useCreateDiscipline() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: CreateDisciplineDto) => createDiscipline(body),
    onSuccess: refresh,
  });
}

export function useDecideDiscipline() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DisciplineDecisionDto }) => decideDiscipline(id, body),
    onSuccess: refresh,
  });
}

export function useCancelDiscipline() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (id: string) => cancelDiscipline(id),
    onSuccess: refresh,
  });
}
