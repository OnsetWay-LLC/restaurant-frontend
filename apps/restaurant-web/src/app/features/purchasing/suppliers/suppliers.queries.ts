import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createSupplier,
  getSupplier,
  listSuppliers,
  updateSupplier,
  deleteSupplier,
} from "./suppliers.api";

import type {
  CreateSupplierRequestDto,
  SupplierListParams,
  UpdateSupplierRequestDto,
} from "./suppliers.types";

export const supplierKeys = {
  all: ["purchasing", "suppliers"] as const,
  list: (params: SupplierListParams) => ["purchasing", "suppliers", "list", params] as const,
  detail: (supplierId: string) => ["purchasing", "suppliers", "detail", supplierId] as const,
};

export function useSuppliers(params: SupplierListParams, enabled = true) {
  return useQuery({
    queryKey: supplierKeys.list(params),
    queryFn: () => listSuppliers(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Only the total (limit 1): status chip
 * counts.
 */
export function useSupplierCount(params: Omit<SupplierListParams, "page" | "limit">) {
  return useQuery({
    queryKey: supplierKeys.list({ ...params, page: 1, limit: 1 }),
    queryFn: () => listSuppliers({ ...params, page: 1, limit: 1 }),
    select: (data) => data.total,
  });
}

export function useSupplier(supplierId: string | null, enabled = true) {
  return useQuery({
    queryKey: supplierKeys.detail(supplierId ?? ""),
    queryFn: () => getSupplier(supplierId ?? ""),
    enabled: enabled && Boolean(supplierId),
  });
}

export function useCreateSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateSupplierRequestDto) => createSupplier(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: supplierKeys.all }),
  });
}

export function useUpdateSupplier(supplierId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateSupplierRequestDto) => updateSupplier(supplierId, body),
    onSuccess: (supplier) => {
      queryClient.setQueryData(supplierKeys.detail(supplierId), supplier);

      return queryClient.invalidateQueries({ queryKey: supplierKeys.all });
    },
  });
}

export function useDeleteSupplier() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteSupplier(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: supplierKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["inventory", "supply-links"] as const }),
      ]),
  });
}
