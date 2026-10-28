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
  createTemplate,
  createTransfer,
  createTransferFromTemplate,
  deleteTemplate,
  finalizeReceipt,
  getBatchTrace,
  getControlTower,
  getDocumentChain,
  getPerformance,
  getReconciliation,
  getTransfer,
  issueGoods,
  listInTransitStock,
  listTemplates,
  listTransfers,
  receiveGoods,
  returnToSource,
  transferAction,
  updateShipment,
  writeOffVariance,
  type TransferAction,
  listSourceStock,
} from "./transfers.api";

import type {
  CreateTemplateRequestDto,
  CreateTransferRequestDto,
  GoodsIssueRequestDto,
  GoodsReceiptRequestDto,
  ReturnRequestDto,
  ShipmentDto,
  Transfer,
  TransferListParams,
  VarianceRequestDto,
} from "./transfers.types";

export const transferKeys = {
  all: ["transfers"] as const,
  list: (params: TransferListParams) => ["transfers", "list", params] as const,
  tower: (params: TransferListParams) => ["transfers", "tower", params] as const,
  detail: (transferId: string) => ["transfers", "detail", transferId] as const,
  reconciliation: (transferId: string) => ["transfers", "detail", transferId, "reconciliation"] as const,
  chain: (transferId: string) => ["transfers", "detail", transferId, "chain"] as const,
  inTransit: (params: { branchId?: string; itemId?: string }) => ["transfers", "in-transit", params] as const,
  trace: (batchId: string) => ["transfers", "trace", batchId] as const,
  performance: (params: { branchId?: string; dateFrom?: string; dateTo?: string }) =>
    ["transfers", "performance", params] as const,
  templates: ["transfers", "templates"] as const,
  sourceStock: (source: string, target: string) => ["transfers", "source-stock", source, target] as const,
};

/*
 * "Request goods": what the sending warehouse
 * can give the requesting one.
 */
export function useSourceStock(sourceWarehouseId: string, targetWarehouseId: string, enabled = true) {
  return useQuery({
    queryKey: transferKeys.sourceStock(sourceWarehouseId, targetWarehouseId),
    queryFn: () => listSourceStock({ sourceWarehouseId, targetWarehouseId }),
    enabled: enabled && Boolean(sourceWarehouseId) && Boolean(targetWarehouseId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useTransfers(params: TransferListParams, enabled = true) {
  return useQuery({
    queryKey: transferKeys.list(params),
    queryFn: () => listTransfers(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Same filters as the list + counts per
 * status and how many are late.
 */
export function useControlTower(params: TransferListParams, enabled = true) {
  return useQuery({
    queryKey: transferKeys.tower(params),
    queryFn: () => getControlTower(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTransfer(transferId: string) {
  return useQuery({
    queryKey: transferKeys.detail(transferId),
    queryFn: () => getTransfer(transferId),
    enabled: Boolean(transferId),
  });
}

export function useReconciliation(transferId: string, enabled = true) {
  return useQuery({
    queryKey: transferKeys.reconciliation(transferId),
    queryFn: () => getReconciliation(transferId),
    enabled: enabled && Boolean(transferId),
  });
}

export function useDocumentChain(transferId: string, enabled = true) {
  return useQuery({
    queryKey: transferKeys.chain(transferId),
    queryFn: () => getDocumentChain(transferId),
    enabled: enabled && Boolean(transferId),
  });
}

export function useInTransitStock(params: { branchId?: string; itemId?: string }, enabled = true) {
  return useQuery({
    queryKey: transferKeys.inTransit(params),
    queryFn: () => listInTransitStock(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useBatchTrace(batchId: string, enabled = true) {
  return useQuery({
    queryKey: transferKeys.trace(batchId),
    queryFn: () => getBatchTrace(batchId),
    enabled: enabled && Boolean(batchId),
  });
}

export function usePerformance(params: { branchId?: string; dateFrom?: string; dateTo?: string }, enabled = true) {
  return useQuery({
    queryKey: transferKeys.performance(params),
    queryFn: () => getPerformance(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useTemplates(enabled = true) {
  return useQuery({
    queryKey: transferKeys.templates,
    queryFn: listTemplates,
    enabled,
  });
}

/*
 * Every answer is the whole transfer. Moving
 * documents (issue, receipt, return, write
 * off, recall, reverse) also change stock.
 */
export function useStoreTransfer() {
  const queryClient = useQueryClient();

  return (transfer: Transfer, movesStock = false) => {
    queryClient.setQueryData(transferKeys.detail(transfer.id), transfer);

    return Promise.all([
      queryClient.invalidateQueries({ queryKey: transferKeys.all }),
      movesStock ? queryClient.invalidateQueries({ queryKey: stockKeys.all }) : null,
    ]);
  };
}

export function useCreateTransfer() {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (body: CreateTransferRequestDto) => createTransfer(body),
    onSuccess: (transfer) => store(transfer),
  });
}

export function useCreateFromTemplate() {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (templateId: string) => createTransferFromTemplate(templateId),
    onSuccess: (transfer) => store(transfer),
  });
}

const MOVES_STOCK: TransferAction[] = ["recall", "reverse"];

export function useTransferAction(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: ({ action, reason, id }: { action: TransferAction; reason?: string; id?: string }) =>
      transferAction(id ?? transferId, action, reason),
    onSuccess: (transfer, { action }) => store(transfer, MOVES_STOCK.includes(action)),
  });
}

export function useIssueGoods(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (body: GoodsIssueRequestDto) => issueGoods(transferId, body),
    onSuccess: (transfer) => store(transfer, true),
  });
}

export function useUpdateShipment(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (body: Partial<ShipmentDto>) => updateShipment(transferId, body),
    onSuccess: (transfer) => store(transfer),
  });
}

export function useReceiveGoods(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (body: GoodsReceiptRequestDto) => receiveGoods(transferId, body),
    onSuccess: (transfer) => store(transfer, true),
  });
}

export function useReturnToSource(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (body: ReturnRequestDto) => returnToSource(transferId, body),
    onSuccess: (transfer) => store(transfer, true),
  });
}

export function useWriteOffVariance(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: (body: VarianceRequestDto) => writeOffVariance(transferId, body),
    onSuccess: (transfer) => store(transfer, true),
  });
}

export function useFinalizeReceipt(transferId: string) {
  const store = useStoreTransfer();

  return useMutation({
    mutationFn: () => finalizeReceipt(transferId),
    onSuccess: (transfer) => store(transfer),
  });
}

export function useCreateTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateTemplateRequestDto) => createTemplate(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferKeys.templates }),
  });
}

export function useDeleteTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (templateId: string) => deleteTemplate(templateId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transferKeys.templates }),
  });
}
