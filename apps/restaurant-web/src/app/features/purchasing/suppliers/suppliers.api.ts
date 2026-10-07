import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapSupplier,
} from "./supplier-logic";

import type {
  CreateSupplierRequestDto,
  Supplier,
  SupplierDto,
  SupplierListParams,
  SupplierPageDto,
  UpdateSupplierRequestDto,
} from "./suppliers.types";

/*
 * ==========================================
 * SUPPLIERS API (Inventory Postings &
 * Suppliers v1.2 §1.3)
 * ==========================================
 *
 *   GET   /purchasing/suppliers        pur.supplier.view    (any branch)
 *   GET   /purchasing/suppliers/:id    pur.supplier.view
 *   POST  /purchasing/suppliers        pur.supplier.create  (head office)
 *   PATCH /purchasing/suppliers/:id    pur.supplier.update  (head office)
 */
export async function listSuppliers(params: SupplierListParams): Promise<{
  items: Supplier[];
  total: number;
}> {
  const { data } = await getApiClient().get<SupplierPageDto>("/purchasing/suppliers", {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search?.trim() || undefined,
      status: params.status,
    },
  });

  return { items: data.items.map(mapSupplier), total: data.total };
}

export async function getSupplier(supplierId: string): Promise<Supplier> {
  const { data } = await getApiClient().get<SupplierDto>(`/purchasing/suppliers/${supplierId}`);

  return mapSupplier(data);
}

export async function createSupplier(body: CreateSupplierRequestDto): Promise<Supplier> {
  const { data } = await getApiClient().post<SupplierDto>("/purchasing/suppliers", body);

  return mapSupplier(data);
}

export async function updateSupplier(
  supplierId: string,
  body: UpdateSupplierRequestDto,
): Promise<Supplier> {
  const { data } = await getApiClient().patch<SupplierDto>(
    `/purchasing/suppliers/${supplierId}`,
    body,
  );

  return mapSupplier(data);
}
