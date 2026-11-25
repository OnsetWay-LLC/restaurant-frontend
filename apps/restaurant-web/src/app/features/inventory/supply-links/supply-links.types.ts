/*
 * ==========================================
 * SUPPLY LINKS (after-test contract §D)
 * ==========================================
 *
 * A link = "who may send to whom":
 * - source_type "warehouse": warehouse →
 *   warehouse (transfers)
 * - source_type "supplier": supplier →
 *   warehouse (receiving from a supplier);
 *   source_supplier_id null = ANY supplier
 *
 * origin: "auto" (made by the system in
 * automatic mode) or "manual" (made by the
 * owner).
 */
export const SUPPLY_LINK_MODES = ["automatic", "manual"] as const;

export type SupplyLinkMode = (typeof SUPPLY_LINK_MODES)[number];

export type SupplyLinkSourceType = "warehouse" | "supplier";

export type SupplyLinkOrigin = "auto" | "manual";

export type LinkWarehouseType = "parent" | "child" | "store";

export interface SupplyLinkDto {
  id: string;
  source_type: SupplyLinkSourceType;
  origin: SupplyLinkOrigin;
  priority: number;
  is_active: boolean;
  source_warehouse_id: string | null;
  source_warehouse_code: string | null;
  source_warehouse_name: string | null;
  source_warehouse_type: LinkWarehouseType | null;
  source_branch_id: string | null;
  source_branch_name: string | null;
  source_supplier_id: string | null;
  source_supplier_code: string | null;
  source_supplier_name: string | null;
  target_warehouse_id: string;
  target_warehouse_code: string;
  target_warehouse_name: string;
  target_warehouse_type: LinkWarehouseType;
  target_branch_id: string | null;
  target_branch_name: string | null;
  created_at: string;
  updated_at: string;
}

/*
 * One end of a link, ready to show.
 */
export interface LinkEnd {
  kind: "warehouse" | "supplier" | "anySupplier";

  /*
   * Warehouse or supplier id (null for "any
   * supplier").
   */
  id: string | null;

  name: string;

  warehouseType: LinkWarehouseType | null;

  branchId: string | null;

  branchName: string | null;
}

export interface SupplyLink {
  id: string;
  sourceType: SupplyLinkSourceType;
  origin: SupplyLinkOrigin;
  priority: number;
  isActive: boolean;
  source: LinkEnd;
  target: LinkEnd & { id: string };
  updatedAt: string;
}

export interface SupplyLinkListParams {
  warehouseId?: string;
  sourceType?: SupplyLinkSourceType;
  origin?: SupplyLinkOrigin;
  isActive?: boolean;
  supplierId?: string;
}

export type CreateSupplyLinkRequestDto =
  | {
      source_type: "warehouse";
      source_warehouse_id: string;
      target_warehouse_id: string;
      priority?: number;
    }
  | {
      source_type: "supplier";
      source_supplier_id: string | null;
      target_warehouse_id: string;
      priority?: number;
    };

export interface UpdateSupplyLinkRequestDto {
  priority?: number;
  is_active?: boolean;
}

export interface SupplyLinkModeDto {
  mode: SupplyLinkMode;
}

export interface SetSupplyLinkModeRequestDto {
  mode: SupplyLinkMode;
  remove_auto_links?: boolean;
}

export interface SetSupplyLinkModeResponseDto {
  mode: SupplyLinkMode;
  removed_auto_links?: number;
}

/*
 * The dropdown lists (D9): where this
 * warehouse may send, who may send to it,
 * where a supplier may deliver.
 */
export interface LinkOptionDto {
  link_id: string;
  warehouse_id: string;
  code: string;
  name: string;
  warehouse_type: LinkWarehouseType;
  branch_id: string | null;
  branch_name: string | null;
  status: "active" | "frozen" | string;
  priority: number;
}

export interface LinkOption {
  linkId: string;
  warehouseId: string;
  name: string;
  warehouseType: LinkWarehouseType;
  branchId: string | null;
  branchName: string | null;
  frozen: boolean;
  priority: number;
}
