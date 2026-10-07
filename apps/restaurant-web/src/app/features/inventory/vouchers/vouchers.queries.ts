import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  stockKeys,
} from "../stock/stock.queries";

import {
  createVoucher,
  createVoucherType,
  getVoucher,
  listVouchers,
  listVoucherTypes,
  updateVoucher,
  updateVoucherType,
  voucherAction,
  type VoucherAction,
} from "./vouchers.api";

import type {
  CreateVoucherRequestDto,
  CreateVoucherTypeRequestDto,
  UpdateVoucherRequestDto,
  UpdateVoucherTypeRequestDto,
  VoucherDirection,
  VoucherListParams,
} from "./vouchers.types";

export const voucherKeys = {
  all: ["inventory", "vouchers"] as const,
  types: (direction: VoucherDirection | "all", includeInactive: boolean) =>
    ["inventory", "voucher-types", direction, includeInactive] as const,
  allTypes: ["inventory", "voucher-types"] as const,
  list: (params: VoucherListParams) => ["inventory", "vouchers", "list", params] as const,
  detail: (voucherId: string) => ["inventory", "vouchers", "detail", voucherId] as const,
};

export function useVoucherTypes(
  {
    direction,
    includeInactive = false,
  }: {
    direction?: VoucherDirection;
    includeInactive?: boolean;
  } = {},
  enabled = true,
) {
  return useQuery({
    queryKey: voucherKeys.types(direction ?? "all", includeInactive),
    queryFn: () => listVoucherTypes({ direction, includeInactive }),
    enabled,
    staleTime: 60_000,
  });
}

function useRefreshTypes() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: voucherKeys.allTypes });
}

export function useCreateVoucherType() {
  const refresh = useRefreshTypes();

  return useMutation({
    mutationFn: (body: CreateVoucherTypeRequestDto) => createVoucherType(body),
    onSuccess: refresh,
  });
}

export function useUpdateVoucherType(typeId: string) {
  const refresh = useRefreshTypes();

  return useMutation({
    mutationFn: (body: UpdateVoucherTypeRequestDto) => updateVoucherType(typeId, body),
    onSuccess: refresh,
  });
}

export function useVouchers(params: VoucherListParams, enabled = true) {
  return useQuery({
    queryKey: voucherKeys.list(params),
    queryFn: () => listVouchers(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Only the total (limit 1): tab counts.
 */
export function useVoucherCount(params: Omit<VoucherListParams, "page" | "limit">) {
  return useQuery({
    queryKey: voucherKeys.list({ ...params, page: 1, limit: 1 }),
    queryFn: () => listVouchers({ ...params, page: 1, limit: 1 }),
    select: (data) => data.total,
  });
}

export function useVoucher(voucherId: string | null) {
  return useQuery({
    queryKey: voucherKeys.detail(voucherId ?? ""),
    queryFn: () => getVoucher(voucherId ?? ""),
    enabled: Boolean(voucherId),
  });
}

export function useSaveVoucher(voucherId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (
      body: { create: CreateVoucherRequestDto } | { update: UpdateVoucherRequestDto },
    ) =>
      "create" in body
        ? createVoucher(body.create)
        : updateVoucher(voucherId ?? "", body.update),
    onSuccess: (voucher) => {
      queryClient.setQueryData(voucherKeys.detail(voucher.id), voucher);

      return queryClient.invalidateQueries({ queryKey: voucherKeys.all });
    },
  });
}

/*
 * Posting / reversing moves stock: refresh
 * the stock screens and the shelves too.
 */
export function useVoucherAction(voucherId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    /*
     * `id`: a voucher saved in this same click
     * (create, then post) — newer than the
     * one this hook was made with.
     */
    mutationFn: ({ action, reason, id }: { action: VoucherAction; reason?: string; id?: string }) =>
      voucherAction(id ?? voucherId, action, reason),
    onSuccess: (voucher) => {
      queryClient.setQueryData(voucherKeys.detail(voucher.id), voucher);

      return Promise.all([
        queryClient.invalidateQueries({ queryKey: voucherKeys.all }),
        /*
         * Movements, balances, shelves and
         * batches all live under it.
         */
        queryClient.invalidateQueries({ queryKey: stockKeys.all }),
      ]);
    },
  });
}
