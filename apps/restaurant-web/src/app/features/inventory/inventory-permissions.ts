/*
 * ==========================================
 * INVENTORY PERMISSION CODES
 * ==========================================
 *
 * One place for every inventory code, so a
 * rename on the Backend is a one-line change.
 *
 * Source:
 * - Stock Movements & Balances Contract §2
 *   (movement / balance)
 * - Warehouse-contract.md §9–11 (supply links)
 * - Warehouse CRUD + freeze: the contract has
 *   none; read from the live permission
 *   catalog (GET /security/permissions,
 *   module INV) on 2026-09-29. There is no
 *   separate "unfreeze" code: freeze covers
 *   both (see docs/planning/backend-questions-warehouses.md).
 * - Items: Inventory — Items.md §1 (one code
 *   for list, view, create, edit, archive)
 */
export const INV = {
  warehouseView: "inv.warehouse.view",
  warehouseCreate: "inv.warehouse.create",
  warehouseUpdate: "inv.warehouse.update",
  warehouseFreeze: "inv.warehouse.freeze",
  supplyLinkView: "inv.warehouse_supply_link.view",
  supplyLinkCreate: "inv.warehouse_supply_link.create",
  movementView: "inv.movement.view",
  movementCreate: "inv.movement.create",
  balanceView: "inv.balance.view",
  itemConfigure: "inv.item.configure",
  /*
   * Inventory — Batches, Expiry & FEFO.md §4–§7
   */
  batchView: "inv.batch.view",
  batchBlock: "inv.batch.block",
  movementOverrideFefo: "inv.movement.override_fefo",
  settingsConfigure: "inv.settings.configure",
  /*
   * Inventory — Costing & Valuation.md §3
   */
  valuationView: "inv.valuation.view",
  /*
   * Inventory Completion v1.5 §5.2 (vouchers)
   */
  voucherTypeManage: "inv.voucher_type.manage",
  voucherView: "inv.voucher.view",
  voucherCreate: "inv.voucher.create",
  voucherPost: "inv.voucher.post",
  voucherReverse: "inv.voucher.reverse",
  /*
   * Inventory Completion v1.5 §2.1 (stock
   * counts) and §3.1 (reorder levels)
   */
  countCreate: "inv.count.create",
  countUpdate: "inv.count.update",
  countApprove: "inv.count.approve",
  reorderPolicyConfigure: "inv.reorder_policy.configure",
  reorderAlertView: "inv.reorder_alert.view",
  /*
   * W4 TRF/WHS §7–§9 (seed 072): reservations
   * and warehouse rules / access.
   */
  reservationView: "inv.reservation.view",
  reservationCreate: "inv.reservation.create",
  reservationManage: "inv.reservation.manage",
  warehouseRulesManage: "inv.warehouse.rules.manage",
  warehouseAccessView: "inv.warehouse.access.view",
  warehouseAccessManage: "inv.warehouse.access.manage",
} as const;

/*
 * ==========================================
 * TRANSFERS (Inventory Completion v1.5 §4.3)
 * ==========================================
 *
 * Who sees what: a transfer shows to anyone
 * with its source or destination branch.
 * Approve / reject / issue / shipment /
 * recall need the source branch; receive /
 * finalize the destination (the server
 * checks the branch, the UI the code).
 */
export const TRF = {
  view: "trf.transfer_request.view",
  create: "trf.transfer_request.create",
  update: "trf.transfer_request.update",
  submit: "trf.transfer_request.submit",
  approve: "trf.transfer_request.approve",
  reject: "trf.transfer_request.reject",
  cancel: "trf.transfer_request.cancel",
  issue: "trf.goods_issue.create",
  shipmentUpdate: "trf.shipment.update",
  recall: "trf.shipment.recall",
  receive: "trf.goods_receipt.create",
  finalize: "trf.goods_receipt.finalize",
  returnInTransit: "trf.return_in_transit.create",
  classifyVariance: "trf.variance.classify",
  reverse: "trf.transfer.reverse",
  inTransitView: "trf.in_transit_stock.view",
  batchTrace: "trf.batch_trace.view",
  templateView: "trf.transfer_template.view",
  templateCreate: "trf.transfer_template.create",
  templateDelete: "trf.transfer_template.delete_soft",
  controlTower: "trf.control_tower.view",
  performance: "trf.performance_report.view",
  /*
   * W4 TRF/WHS §2–§6, §9 (seed 072).
   * settings.* are head office (tenant).
   */
  settingsView: "trf.settings.view",
  settingsConfigure: "trf.settings.configure",
  pendingVarianceView: "trf.pending_variance.view",
  escalationReceive: "trf.escalation.receive",
  pricingView: "trf.pricing_policy.view",
  pricingConfigure: "trf.pricing_policy.configure",
  intercompanyView: "trf.intercompany.view",
  intercompanySettle: "trf.intercompany.settle",
  recurringView: "trf.recurring.view",
  recurringManage: "trf.recurring.manage",
  suggestionView: "trf.suggestion.view",
  suggestionManage: "trf.suggestion.manage",
} as const;

/*
 * ==========================================
 * UNITS OF MEASURE (UOM-contract.md §2)
 * ==========================================
 *
 * Checked against the live catalog (role
 * editor, 2026-09-30): Category (view, create,
 * configure), Convert (view), Item unit (view,
 * configure), Units (view, create, configure).
 *
 * The contract writes "uom.item-unit.*"; the
 * catalog shows the row as "Item unit", which
 * is either spelling — both are accepted
 * ("any of") until the Backend confirms.
 */
export const UOM = {
  categoryView: "uom.category.view",
  categoryCreate: "uom.category.create",
  categoryConfigure: "uom.category.configure",
  unitView: "uom.unit.view",
  unitCreate: "uom.unit.create",
  unitConfigure: "uom.unit.configure",
  itemUnitView: ["uom.item-unit.view", "uom.item_unit.view"],
  itemUnitConfigure: ["uom.item-unit.configure", "uom.item_unit.configure"],
  convertView: "uom.convert.view",
} as const;
