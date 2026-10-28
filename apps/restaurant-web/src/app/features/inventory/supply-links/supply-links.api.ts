import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  mapLinkOption,
  mapSupplyLink,
} from "./supply-links-logic";

import type {
  CreateSupplyLinkRequestDto,
  LinkOption,
  LinkOptionDto,
  SetSupplyLinkModeRequestDto,
  SetSupplyLinkModeResponseDto,
  SupplyLink,
  SupplyLinkDto,
  SupplyLinkListParams,
  SupplyLinkMode,
  SupplyLinkModeDto,
  UpdateSupplyLinkRequestDto,
} from "./supply-links.types";

/*
 * ==========================================
 * SUPPLY LINKS API (after-test contract §D)
 * ==========================================
 *
 *   GET    /inventory/warehouse-supply-links/mode   inv.warehouse_supply_link.view
 *   PUT    /inventory/warehouse-supply-links/mode   inv.settings.configure (tenant)
 *   GET    /inventory/warehouse-supply-links        inv.warehouse_supply_link.view
 *          ?warehouse_id&source_type&origin&is_active&supplier_id
 *   POST   /inventory/warehouse-supply-links        inv.warehouse_supply_link.create
 *   PATCH  /inventory/warehouse-supply-links/:id    { priority?, is_active? }
 *   DELETE /inventory/warehouse-supply-links/:id    manual → { deleted }
 *          automatic link in automatic mode → switched off → { archived }
 *
 * Dropdowns (D9):
 *   GET …/targets?source_warehouse_id=          trf.transfer_request.view
 *   GET …/sources?target_warehouse_id=          trf.transfer_request.view
 *   GET …/supplier-targets?supplier_id=         inv.movement.view
 */
const BASE = "/inventory/warehouse-supply-links";

export async function getSupplyLinkMode(): Promise<SupplyLinkMode> {
  const { data } = await getApiClient().get<SupplyLinkModeDto>(`${BASE}/mode`);

  return data.mode;
}

export async function setSupplyLinkMode(
  body: SetSupplyLinkModeRequestDto,
): Promise<SetSupplyLinkModeResponseDto> {
  const { data } = await getApiClient().put<SetSupplyLinkModeResponseDto>(`${BASE}/mode`, body);

  return data;
}

export async function listSupplyLinks(params: SupplyLinkListParams = {}): Promise<SupplyLink[]> {
  const { data } = await getApiClient().get<SupplyLinkDto[]>(BASE, {
    params: {
      warehouse_id: params.warehouseId,
      source_type: params.sourceType,
      origin: params.origin,
      is_active: params.isActive,
      supplier_id: params.supplierId,
    },
  });

  return data.map(mapSupplyLink);
}

export async function createSupplyLink(body: CreateSupplyLinkRequestDto): Promise<SupplyLink> {
  const { data } = await getApiClient().post<SupplyLinkDto>(BASE, body);

  return mapSupplyLink(data);
}

export async function updateSupplyLink(
  linkId: string,
  body: UpdateSupplyLinkRequestDto,
): Promise<SupplyLink> {
  const { data } = await getApiClient().patch<SupplyLinkDto>(`${BASE}/${linkId}`, body);

  return mapSupplyLink(data);
}

export async function deleteSupplyLink(linkId: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`${BASE}/${linkId}`);

  return data ?? {};
}

export async function listLinkTargets(sourceWarehouseId: string): Promise<LinkOption[]> {
  const { data } = await getApiClient().get<LinkOptionDto[]>(`${BASE}/targets`, {
    params: { source_warehouse_id: sourceWarehouseId },
  });

  return data.map(mapLinkOption);
}

export async function listLinkSources(targetWarehouseId: string): Promise<LinkOption[]> {
  const { data } = await getApiClient().get<LinkOptionDto[]>(`${BASE}/sources`, {
    params: { target_warehouse_id: targetWarehouseId },
  });

  return data.map(mapLinkOption);
}

export async function listSupplierTargets(supplierId: string): Promise<LinkOption[]> {
  const { data } = await getApiClient().get<LinkOptionDto[]>(`${BASE}/supplier-targets`, {
    params: { supplier_id: supplierId },
  });

  return data.map(mapLinkOption);
}
