import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapVoucher,
} from "./vouchers-logic";

import type {
  CashVoucher,
  CashVoucherDto,
  CreateVoucherRequestDto,
  VoucherListParams,
} from "./vouchers.types";

/*
 * ==========================================
 * CASH VOUCHERS API (§8)
 * ==========================================
 *
 *   GET  /accounting/cash-vouchers            acc.cash-voucher.view
 *   GET  /accounting/cash-vouchers/:id        acc.cash-voucher.view
 *   POST /accounting/cash-vouchers            acc.cash-voucher.create
 *   POST /accounting/cash-vouchers/:id/void   acc.cash-voucher.void
 *
 * Kept under ["accounting"]: a voucher posts
 * an entry, so the whole module refreshes.
 */
export async function listVouchers(params: VoucherListParams): Promise<{ items: CashVoucher[]; total: number }> {
  const { data } = await getApiClient().get<{ items: CashVoucherDto[]; total: number }>("/accounting/cash-vouchers", {
    params: {
      book_branch_id: params.bookId,
      kind: params.kind,
      party_type: params.partyType,
      status: params.status,
      from: params.from || undefined,
      to: params.to || undefined,
      search: params.search?.trim() || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return { items: data.items.map(mapVoucher), total: data.total };
}

export async function getVoucher(id: string): Promise<CashVoucher> {
  const { data } = await getApiClient().get<CashVoucherDto>(`/accounting/cash-vouchers/${id}`);

  return mapVoucher(data);
}

export async function createVoucher(body: CreateVoucherRequestDto): Promise<CashVoucher> {
  const { data } = await getApiClient().post<CashVoucherDto>("/accounting/cash-vouchers", body);

  return mapVoucher(data);
}

export async function voidVoucher(id: string, reason: string): Promise<CashVoucher> {
  const { data } = await getApiClient().post<CashVoucherDto>(`/accounting/cash-vouchers/${id}/void`, { reason });

  return mapVoucher(data);
}

const keys = {
  list: (params: VoucherListParams) => ["accounting", "vouchers", "list", params] as const,
  detail: (id: string) => ["accounting", "vouchers", "detail", id] as const,
};

export function useVouchers(params: VoucherListParams, enabled = true) {
  return useQuery({ queryKey: keys.list(params), queryFn: () => listVouchers(params), placeholderData: keepPreviousData, enabled });
}

export function useVoucher(id: string | null) {
  return useQuery({ queryKey: keys.detail(id ?? ""), queryFn: () => getVoucher(id!), enabled: Boolean(id) });
}

export function useCreateVoucher() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: createVoucher,
    onSuccess: () => client.invalidateQueries({ queryKey: ["accounting"] }),
  });
}

export function useVoidVoucher() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => voidVoucher(id, reason),
    onSuccess: () => client.invalidateQueries({ queryKey: ["accounting"] }),
  });
}
