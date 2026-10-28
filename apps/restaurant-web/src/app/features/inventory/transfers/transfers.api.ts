import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapBatchTraceRow,
  mapChainVoucher,
  mapInTransitRow,
  mapSourceStock,
  mapTemplate,
  mapTransfer,
  mapTransferLine,
} from "./transfer-logic";

import type {
  BatchTraceRow,
  BatchTraceRowDto,
  ChainVoucher,
  ControlTowerDto,
  CreateTemplateRequestDto,
  CreateTransferRequestDto,
  DocumentChainDto,
  GoodsIssueRequestDto,
  GoodsReceiptRequestDto,
  InTransitRow,
  InTransitRowDto,
  PerformanceDto,
  Reconciliation,
  ReconciliationDto,
  ReturnRequestDto,
  ShipmentDto,
  SourceStockDto,
  SourceStockItem,
  Transfer,
  TransferDto,
  TransferLineRequestDto,
  TransferListParams,
  TransferPageDto,
  TransferStatus,
  TransferTemplate,
  TransferTemplateDto,
  UpdateTransferLineRequestDto,
  UpdateTransferRequestDto,
  VarianceRequestDto,
} from "./transfers.types";

/*
 * ==========================================
 * TRANSFERS API (Inventory Completion v1.5 §4)
 * ==========================================
 *
 * Request (§4.5)
 *   POST   /transfers/requests                         trf.transfer_request.create
 *   GET    /transfers/requests                         trf.transfer_request.view
 *   GET    /transfers/requests/:id                     trf.transfer_request.view
 *   PATCH  /transfers/requests/:id                     trf.transfer_request.update (draft)
 *   POST   /transfers/requests/:id/lines               trf.transfer_request.update
 *   PATCH  /transfers/requests/:id/lines/:lineId       trf.transfer_request.update
 *   DELETE /transfers/requests/:id/lines/:lineId       trf.transfer_request.update
 *   POST   …/actions/submit | approve | reject | cancel
 * Goods out (§4.6)
 *   POST   /transfers/requests/:id/goods-issue         trf.goods_issue.create
 *   PATCH  /transfers/requests/:id/shipment            trf.shipment.update
 *   POST   …/actions/recall                            trf.shipment.recall
 * Goods in (§4.7)
 *   POST   /transfers/requests/:id/goods-receipt       trf.goods_receipt.create
 *   POST   /transfers/requests/:id/returns             trf.return_in_transit.create
 *   POST   /transfers/requests/:id/variances           trf.variance.classify
 *   POST   /transfers/requests/:id/goods-receipt/finalize  trf.goods_receipt.finalize
 * Reverse (§4.8)
 *   POST   …/actions/reverse                           trf.transfer.reverse (head office)
 * Follow-up (§4.9)
 *   GET    /transfers/requests/:id/reconciliation      trf.transfer_request.view
 *   GET    /transfers/requests/:id/document-chain      trf.transfer_request.view
 *   GET    /transfers/in-transit-stock                 trf.in_transit_stock.view
 *   GET    /transfers/batch-trace                      trf.batch_trace.view
 *   GET    /transfers/control-tower                    trf.control_tower.view
 *   GET    /transfers/performance-metrics              trf.performance_report.view
 * Templates (§4.10)
 *   POST   /transfers/templates                        trf.transfer_template.create
 *   GET    /transfers/templates                        trf.transfer_template.view
 *   POST   /transfers/requests/from-template/:id       trf.transfer_request.create
 *   DELETE /transfers/templates/:id                    trf.transfer_template.delete_soft
 *
 * Every request / document call answers with
 * the whole transfer.
 */
const base = "/transfers/requests";

const listParams = (params: TransferListParams) => ({
  page: params.page,
  limit: params.limit,
  status: params.status,
  source_warehouse_id: params.sourceWarehouseId,
  destination_warehouse_id: params.destinationWarehouseId,
  branch_id: params.branchId,
  search: params.search?.trim() || undefined,
  is_overdue: params.overdue ? true : undefined,
});

export async function listTransfers(params: TransferListParams): Promise<{
  items: Transfer[];
  total: number;
}> {
  const { data } = await getApiClient().get<TransferPageDto>(base, { params: listParams(params) });

  return { items: data.items.map(mapTransfer), total: data.total };
}

export async function getControlTower(params: TransferListParams): Promise<{
  items: Transfer[];
  total: number;
  summary: Partial<Record<TransferStatus, number>>;
  overdueCount: number;
}> {
  const { data } = await getApiClient().get<ControlTowerDto>("/transfers/control-tower", {
    params: listParams(params),
  });

  return {
    items: data.items.map(mapTransfer),
    total: data.total,
    summary: Object.fromEntries(data.summary.map((entry) => [entry.status, entry.count])),
    overdueCount: data.overdue_count,
  };
}

export async function getTransfer(transferId: string): Promise<Transfer> {
  const { data } = await getApiClient().get<TransferDto>(`${base}/${transferId}`);

  return mapTransfer(data);
}

export async function createTransfer(body: CreateTransferRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(base, body);

  return mapTransfer(data);
}

export async function createTransferFromTemplate(templateId: string): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/from-template/${templateId}`);

  return mapTransfer(data);
}

export async function updateTransfer(transferId: string, body: UpdateTransferRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().patch<TransferDto>(`${base}/${transferId}`, body);

  return mapTransfer(data);
}

export async function addTransferLine(transferId: string, body: TransferLineRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/${transferId}/lines`, body);

  return mapTransfer(data);
}

export async function updateTransferLine(
  transferId: string,
  lineId: string,
  body: UpdateTransferLineRequestDto,
): Promise<Transfer> {
  const { data } = await getApiClient().patch<TransferDto>(`${base}/${transferId}/lines/${lineId}`, body);

  return mapTransfer(data);
}

export async function deleteTransferLine(transferId: string, lineId: string): Promise<Transfer> {
  const { data } = await getApiClient().delete<TransferDto>(`${base}/${transferId}/lines/${lineId}`);

  return mapTransfer(data);
}

export type TransferAction = "submit" | "approve" | "reject" | "cancel" | "recall" | "reverse";

const WITH_REASON: TransferAction[] = ["reject", "cancel", "recall", "reverse"];

export async function transferAction(
  transferId: string,
  action: TransferAction,
  reason?: string,
): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(
    `${base}/${transferId}/actions/${action}`,
    WITH_REASON.includes(action) ? { reason } : undefined,
  );

  return mapTransfer(data);
}

export async function issueGoods(transferId: string, body: GoodsIssueRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/${transferId}/goods-issue`, body);

  return mapTransfer(data);
}

export async function updateShipment(transferId: string, body: Partial<ShipmentDto>): Promise<Transfer> {
  const { data } = await getApiClient().patch<TransferDto>(`${base}/${transferId}/shipment`, body);

  return mapTransfer(data);
}

export async function receiveGoods(transferId: string, body: GoodsReceiptRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/${transferId}/goods-receipt`, body);

  return mapTransfer(data);
}

export async function returnToSource(transferId: string, body: ReturnRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/${transferId}/returns`, body);

  return mapTransfer(data);
}

export async function writeOffVariance(transferId: string, body: VarianceRequestDto): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/${transferId}/variances`, body);

  return mapTransfer(data);
}

export async function finalizeReceipt(transferId: string): Promise<Transfer> {
  const { data } = await getApiClient().post<TransferDto>(`${base}/${transferId}/goods-receipt/finalize`);

  return mapTransfer(data);
}

export async function getReconciliation(transferId: string): Promise<Reconciliation> {
  const { data } = await getApiClient().get<ReconciliationDto>(`${base}/${transferId}/reconciliation`);

  return {
    isReconciled: data.is_reconciled,
    lines: data.lines.map(mapTransferLine),
  };
}

export async function getDocumentChain(transferId: string): Promise<ChainVoucher[]> {
  const { data } = await getApiClient().get<DocumentChainDto>(`${base}/${transferId}/document-chain`);

  return data.vouchers.map(mapChainVoucher);
}

export async function listInTransitStock(params: { branchId?: string; itemId?: string }): Promise<InTransitRow[]> {
  const { data } = await getApiClient().get<InTransitRowDto[]>("/transfers/in-transit-stock", {
    params: {
      branch_id: params.branchId,
      item_id: params.itemId,
    },
  });

  return data.map(mapInTransitRow);
}

export async function getBatchTrace(batchId: string): Promise<BatchTraceRow[]> {
  const { data } = await getApiClient().get<BatchTraceRowDto[]>("/transfers/batch-trace", {
    params: { batch_id: batchId },
  });

  return data.map(mapBatchTraceRow);
}

export async function getPerformance(params: {
  branchId?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<PerformanceDto> {
  const { data } = await getApiClient().get<PerformanceDto>("/transfers/performance-metrics", {
    params: {
      branch_id: params.branchId,
      date_from: params.dateFrom,
      date_to: params.dateTo,
    },
  });

  return data;
}

export async function listTemplates(): Promise<TransferTemplate[]> {
  const { data } = await getApiClient().get<TransferTemplateDto[]>("/transfers/templates");

  return data.map(mapTemplate);
}

export async function createTemplate(body: CreateTemplateRequestDto): Promise<TransferTemplate> {
  const { data } = await getApiClient().post<TransferTemplateDto>("/transfers/templates", body);

  return mapTemplate(data);
}

export async function deleteTemplate(templateId: string): Promise<void> {
  await getApiClient().delete(`/transfers/templates/${templateId}`);
}

/*
 * GET /transfers/source-stock (contract
 * 2026-10-21) — trf.transfer_request.create
 * on the requesting warehouse's branch; needs
 * an active supply link source → target.
 */
export async function listSourceStock(params: {
  sourceWarehouseId: string;
  targetWarehouseId: string;
}): Promise<SourceStockItem[]> {
  const { data } = await getApiClient().get<SourceStockDto[]>("/transfers/source-stock", {
    params: {
      source_warehouse_id: params.sourceWarehouseId,
      target_warehouse_id: params.targetWarehouseId,
      limit: 500,
    },
  });

  return data.map(mapSourceStock);
}
