import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createReservation,
  getAvailableToPromise,
  listReservations,
  reservationAction,
} from "./reservations.api";

import type {
  CreateReservationDto,
  ReservationAction,
  ReservationListParams,
} from "./reservations.types";

/*
 * A reservation changes what can be promised:
 * one invalidate refreshes both.
 */
export const reservationKeys = {
  all: ["inventory", "reservations"] as const,
  list: (params: ReservationListParams) => ["inventory", "reservations", "list", params] as const,
  atp: (itemId: string, warehouseId?: string) =>
    ["inventory", "reservations", "atp", itemId, warehouseId ?? "all"] as const,
};

export function useReservations(params: ReservationListParams, enabled = true) {
  return useQuery({
    queryKey: reservationKeys.list(params),
    queryFn: () => listReservations(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAvailableToPromise(itemId: string, warehouseId?: string, enabled = true) {
  return useQuery({
    queryKey: reservationKeys.atp(itemId, warehouseId),
    queryFn: () => getAvailableToPromise({ itemId, warehouseId }),
    enabled: enabled && Boolean(itemId),
  });
}

export function useCreateReservation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: CreateReservationDto; idempotencyKey: string }) =>
      createReservation(body, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reservationKeys.all }),
  });
}

export function useReservationAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      action,
      body,
      idempotencyKey,
    }: {
      id: string;
      action: ReservationAction;
      body: { qty?: number };
      idempotencyKey: string;
    }) => reservationAction(id, action, body, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reservationKeys.all }),
  });
}
