import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  printersFrom,
} from "./printers-logic";

/*
 * K1: GET/POST/PATCH /kds/printers,
 * POST /kds/printers/:id/test. Only the fields
 * the contract lists are sent.
 */
const KEY = ["settings-printers"] as const;

export interface PrinterBody {
  name: string;
  address: string | null;
  is_active?: boolean;
}

export const usePrinters = (branchId: string, enabled = true) =>
  useQuery({
    queryKey: [...KEY, branchId],
    queryFn: async () => printersFrom((await getApiClient().get<unknown>("/kds/printers", { params: { branch_id: branchId } })).data),
    enabled: Boolean(branchId) && enabled,
  });

export function useSavePrinter() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, branchId, body }: { id?: string; branchId: string; body: PrinterBody }) =>
      id
        ? (await getApiClient().patch<unknown>(`/kds/printers/${id}`, body, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data
        : (await getApiClient().post<unknown>("/kds/printers", { branch_id: branchId, name: body.name, ...(body.address ? { address: body.address } : {}) })).data,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

export const useTestPrinter = () =>
  useMutation({
    mutationFn: async (id: string) => (await getApiClient().post<unknown>(`/kds/printers/${id}/test`, {})).data,
  });
