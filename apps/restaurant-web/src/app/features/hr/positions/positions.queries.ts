import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createPosition,
  getOrgChart,
  listAllPositions,
  updatePosition,
  deletePosition,
  restorePosition,
} from "./positions.api";

import type {
  CreatePositionRequestDto,
  UpdatePositionRequestDto,
} from "./positions.types";

export const positionKeys = {
  all: ["hr", "positions"] as const,
  list: ["hr", "positions", "all"] as const,
  archived: ["hr", "positions", "archived"] as const,
  chart: (branchId: string | null) => ["hr", "positions", "chart", branchId ?? "all"] as const,
};

export function useAllPositions(enabled = true) {
  return useQuery({
    queryKey: positionKeys.list,
    queryFn: () => listAllPositions(),
    enabled,
    staleTime: 30_000,
  });
}

export function useArchivedPositions(enabled: boolean) {
  return useQuery({
    queryKey: positionKeys.archived,
    queryFn: () => listAllPositions("archived"),
    enabled,
  });
}

export function useOrgChart(branchId: string | null, enabled = true) {
  return useQuery({
    queryKey: positionKeys.chart(branchId),
    queryFn: () => getOrgChart(branchId),
    enabled,
  });
}

/*
 * Positions change the org chart and the
 * employees' titles too.
 */
function useRefresh() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: positionKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["hr", "employees"] }),
    ]);
}

export function useCreatePosition() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: CreatePositionRequestDto) => createPosition(body),
    onSuccess: refresh,
  });
}

export function useUpdatePosition() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ positionId, body }: { positionId: string; body: UpdatePositionRequestDto }) =>
      updatePosition(positionId, body),
    onSuccess: refresh,
  });
}

export function useDeletePosition() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deletePosition(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: positionKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["hr", "employees"] as const }),
      ]),
  });
}

export function useRestorePosition() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (positionId: string) => restorePosition(positionId),
    onSuccess: refresh,
  });
}
