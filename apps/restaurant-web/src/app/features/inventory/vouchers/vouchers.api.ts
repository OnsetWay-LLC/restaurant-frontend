import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapVoucher,
  mapVoucherType,
} from "./voucher-logic";

import type {
  CreateVoucherRequestDto,
  CreateVoucherTypeRequestDto,
  UpdateVoucherRequestDto,
  UpdateVoucherTypeRequestDto,
  Voucher,
  VoucherDirection,
  VoucherDto,
  VoucherListParams,
  VoucherPageDto,
  VoucherType,
  VoucherTypeDto,
} from "./vouchers.types";

/*
 * ==========================================
 * VOUCHERS API (Inventory Completion v1.5 §5)
 * ==========================================
 *
 *   GET   /inventory/voucher-types               inv.voucher.view
 *   POST  /inventory/voucher-types               inv.voucher_type.manage
 *   PATCH /inventory/voucher-types/:id           inv.voucher_type.manage
 *   GET   /inventory/vouchers                    inv.voucher.view
 *   GET   /inventory/vouchers/:id                inv.voucher.view
 *   POST  /inventory/vouchers                    inv.voucher.create (draft)
 *   PATCH /inventory/vouchers/:id                inv.voucher.create (draft only)
 *   POST  /inventory/vouchers/:id/actions/post   inv.voucher.post
 *   POST  /inventory/vouchers/:id/actions/cancel inv.voucher.create
 *   POST  /inventory/vouchers/:id/actions/reverse inv.voucher.reverse
 */
export async function listVoucherTypes(params: {
  direction?: VoucherDirection;
  includeInactive?: boolean;
} = {}): Promise<VoucherType[]> {
  const { data } = await getApiClient().get<VoucherTypeDto[]>("/inventory/voucher-types", {
    params: {
      direction: params.direction,
      include_inactive: params.includeInactive || undefined,
    },
  });

  return data.map(mapVoucherType);
}

export async function createVoucherType(body: CreateVoucherTypeRequestDto): Promise<VoucherType> {
  const { data } = await getApiClient().post<VoucherTypeDto>("/inventory/voucher-types", body);

  return mapVoucherType(data);
}

export async function updateVoucherType(
  typeId: string,
  body: UpdateVoucherTypeRequestDto,
): Promise<VoucherType> {
  const { data } = await getApiClient().patch<VoucherTypeDto>(
    `/inventory/voucher-types/${typeId}`,
    body,
  );

  return mapVoucherType(data);
}

export async function listVouchers(params: VoucherListParams): Promise<{
  items: Voucher[];
  total: number;
}> {
  const { data } = await getApiClient().get<VoucherPageDto>("/inventory/vouchers", {
    params: {
      page: params.page,
      limit: params.limit,
      direction: params.direction,
      status: params.status,
      voucher_type_id: params.voucherTypeId,
      warehouse_id: params.warehouseId,
      search: params.search?.trim() || undefined,
      date_from: params.dateFrom,
      date_to: params.dateTo,
    },
  });

  return { items: data.items.map(mapVoucher), total: data.total };
}

export async function getVoucher(voucherId: string): Promise<Voucher> {
  const { data } = await getApiClient().get<VoucherDto>(`/inventory/vouchers/${voucherId}`);

  return mapVoucher(data);
}

export async function createVoucher(body: CreateVoucherRequestDto): Promise<Voucher> {
  const { data } = await getApiClient().post<VoucherDto>("/inventory/vouchers", body);

  return mapVoucher(data);
}

export async function updateVoucher(
  voucherId: string,
  body: UpdateVoucherRequestDto,
): Promise<Voucher> {
  const { data } = await getApiClient().patch<VoucherDto>(
    `/inventory/vouchers/${voucherId}`,
    body,
  );

  return mapVoucher(data);
}

/*
 * submit (APR §4): send for approval —
 * inv.voucher.create, no body.
 */
export type VoucherAction = "post" | "submit" | "cancel" | "reverse";

export async function voucherAction(
  voucherId: string,
  action: VoucherAction,
  reason?: string,
): Promise<Voucher> {
  const { data } = await getApiClient().post<VoucherDto>(
    `/inventory/vouchers/${voucherId}/actions/${action}`,
    action === "post" || action === "submit" ? undefined : { reason },
  );

  return mapVoucher(data);
}
