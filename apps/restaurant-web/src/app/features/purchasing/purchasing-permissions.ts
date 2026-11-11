/*
 * ==========================================
 * PURCHASING PERMISSION CODES
 * ==========================================
 *
 * Purchasing & suppliers (PUR) v1.0 §16.
 * Screens follow these codes, never role
 * names. Default roles: owner — all; general
 * manager / auditor — view + approve returns
 * and over-receipts; purchasing officer —
 * revise orders, supplier statements;
 * storekeeper — quality checks; accountant /
 * finance manager — debit notes, landed
 * costs, statements.
 */
export const PUR = {
  supplierView: "pur.supplier.view",
  supplierCreate: "pur.supplier.create",
  supplierUpdate: "pur.supplier.update",

  settingsView: "pur.settings.view",
  settingsConfigure: "pur.settings.configure",

  requestView: "pur.request.view",
  requestCreate: "pur.request.create",
  requestApprove: "pur.request.approve",
  requestCancel: "pur.request.cancel",

  rfqView: "pur.rfq.view",
  rfqManage: "pur.rfq.manage",

  orderView: "pur.order.view",
  orderCreate: "pur.order.create",
  orderApprove: "pur.order.approve",
  orderSend: "pur.order.send",
  orderCancel: "pur.order.cancel",
  orderClose: "pur.order.close",
  orderRevise: "pur.order.revise",

  receiptView: "pur.receipt.view",
  receiptCreate: "pur.receipt.create",
  receiptPost: "pur.receipt.post",
  receiptReverse: "pur.receipt.reverse",
  receiptQc: "pur.receipt.qc",
  receiptApproveOver: "pur.receipt.approve_over",

  invoiceView: "pur.invoice.view",
  invoiceCreate: "pur.invoice.create",
  invoiceApprove: "pur.invoice.approve",
  invoicePost: "pur.invoice.post",
  invoiceReverse: "pur.invoice.reverse",
  invoiceOverride: "pur.invoice.override_match",

  paymentCreate: "pur.payment.create",
  paymentVoid: "pur.payment.void",

  returnView: "pur.return.view",
  returnCreate: "pur.return.create",
  returnPost: "pur.return.post",
  returnApprove: "pur.return.approve",

  debitNoteView: "pur.debitnote.view",
  debitNoteCreate: "pur.debitnote.create",
  debitNotePost: "pur.debitnote.post",

  landedCostView: "pur.landedcost.view",
  landedCostCreate: "pur.landedcost.create",
  landedCostPost: "pur.landedcost.post",

  statementView: "pur.statement.view",
  statementManage: "pur.statement.manage",

  reportView: "pur.report.view",

  // X4 §2: purchasing barcodes (scan = read + lookup; manage = add / delete).
  barcodeScan: "pur.barcode.scan",
  barcodeManage: "pur.barcode.manage",
} as const;
