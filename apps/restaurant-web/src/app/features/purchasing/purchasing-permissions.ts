/*
 * ==========================================
 * PURCHASING PERMISSION CODES
 * ==========================================
 *
 * # Accounting — Inventory Postings &
 * Suppliers (v1.2) §1.1
 *
 *   view    OWNER, ACCOUNTANT, STOREKEEPER (any
 *           branch: the storekeeper picks the
 *           supplier on a receipt)
 *   create  head office only
 *   update  head office only (edit, stop,
 *           blacklist)
 */
export const PUR = {
  supplierView: "pur.supplier.view",
  supplierCreate: "pur.supplier.create",
  supplierUpdate: "pur.supplier.update",
} as const;
