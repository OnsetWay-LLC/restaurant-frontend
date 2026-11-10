import {
  BarChart3,
  BellRing,
  Building2,
  ClipboardList,
  FileSignature,
  FileText,
  HandCoins,
  Hourglass,
  ListOrdered,
  PhoneCall,
  Receipt,
  SlidersHorizontal,
  Tags,
  Undo2,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  CollectionsPage,
  AlertsPage,
} from "./CollectionsPages";

import {
  ContractDetailPage,
  ContractsPage,
} from "./ContractsPages";

import {
  CreditNoteDetailPage,
  CreditNotesPage,
} from "./CreditNotesPages";

import {
  CustomerDetailPage,
} from "./CustomerDetailPage";

import {
  CustomersPage,
} from "./CustomersPage";

import {
  DocumentDetailPage,
  DocumentsPage,
} from "./DocumentsPages";

import {
  InvoiceDetailPage,
  InvoicesPage,
} from "./InvoicesPages";

import {
  PriceAgreementsPage,
} from "./PriceAgreementsPage";

import {
  AgingPage,
  AnalyticsPage,
} from "./ReportsPages";

import {
  SAL,
} from "./sales-common";

import {
  SalesSettingsPage,
  VoucherTypesPage,
} from "./SettingsPages";

import {
  PaymentVoucherDetailPage,
  PaymentVouchersPage,
  ReceiptDetailPage,
  ReceiptsPage,
} from "./VouchersPages";

/*
 * ==========================================
 * CORPORATE CREDIT SALES (SAL v1.0) — section "sales"
 * ==========================================
 *
 * Spread into RESTAURANT_FEATURES right after
 * the CRM screens. Permission codes are the
 * contract's (§13).
 */
export const SALES_FEATURES: readonly FeatureDefinition[] = [
  { key: "sales-customers", section: "sales", path: "sales/customers", labelKey: "navigation.salesCustomers", descriptionKey: "features.salesCustomers", icon: Building2, permission: SAL.customerView, element: <CustomersPage /> },
  { key: "sales-customer", section: "sales", path: "sales/customers/:id", labelKey: "navigation.salesCustomer", icon: Building2, permission: SAL.customerView, hidden: true, parentKey: "sales-customers", element: <CustomerDetailPage /> },
  { key: "sales-invoices", section: "sales", path: "sales/invoices", labelKey: "navigation.salesInvoices", descriptionKey: "features.salesInvoices", icon: FileText, permission: SAL.invoiceView, element: <InvoicesPage /> },
  { key: "sales-invoice", section: "sales", path: "sales/invoices/:id", labelKey: "navigation.salesInvoice", icon: FileText, permission: SAL.invoiceView, hidden: true, parentKey: "sales-invoices", element: <InvoiceDetailPage /> },
  { key: "sales-collections", section: "sales", path: "sales/collections", labelKey: "navigation.salesCollections", descriptionKey: "features.salesCollections", icon: PhoneCall, permission: SAL.collectionManage, element: <CollectionsPage /> },
  { key: "sales-receipts", section: "sales", path: "sales/receipts", labelKey: "navigation.salesReceipts", descriptionKey: "features.salesReceipts", icon: Receipt, permission: SAL.receiptView, element: <ReceiptsPage /> },
  { key: "sales-receipt", section: "sales", path: "sales/receipts/:id", labelKey: "navigation.salesReceipt", icon: Receipt, permission: SAL.receiptView, hidden: true, parentKey: "sales-receipts", element: <ReceiptDetailPage /> },
  { key: "sales-payment-vouchers", section: "sales", path: "sales/payment-vouchers", labelKey: "navigation.salesPaymentVouchers", descriptionKey: "features.salesPaymentVouchers", icon: HandCoins, permission: SAL.paymentView, element: <PaymentVouchersPage /> },
  { key: "sales-payment-voucher", section: "sales", path: "sales/payment-vouchers/:id", labelKey: "navigation.salesPaymentVoucher", icon: HandCoins, permission: SAL.paymentView, hidden: true, parentKey: "sales-payment-vouchers", element: <PaymentVoucherDetailPage /> },
  { key: "sales-credit-notes", section: "sales", path: "sales/credit-notes", labelKey: "navigation.salesCreditNotes", descriptionKey: "features.salesCreditNotes", icon: Undo2, permission: SAL.creditNoteView, element: <CreditNotesPage /> },
  { key: "sales-credit-note", section: "sales", path: "sales/credit-notes/:id", labelKey: "navigation.salesCreditNote", icon: Undo2, permission: SAL.creditNoteView, hidden: true, parentKey: "sales-credit-notes", element: <CreditNoteDetailPage /> },
  { key: "sales-documents", section: "sales", path: "sales/documents", labelKey: "navigation.salesDocuments", descriptionKey: "features.salesDocuments", icon: ClipboardList, permission: SAL.documentView, element: <DocumentsPage /> },
  { key: "sales-document", section: "sales", path: "sales/documents/:id", labelKey: "navigation.salesDocument", icon: ClipboardList, permission: SAL.documentView, hidden: true, parentKey: "sales-documents", element: <DocumentDetailPage /> },
  { key: "sales-price-agreements", section: "sales", path: "sales/price-agreements", labelKey: "navigation.salesPriceAgreements", descriptionKey: "features.salesPriceAgreements", icon: Tags, permission: SAL.priceView, element: <PriceAgreementsPage /> },
  { key: "sales-contracts", section: "sales", path: "sales/contracts", labelKey: "navigation.salesContracts", descriptionKey: "features.salesContracts", icon: FileSignature, permission: SAL.contractView, element: <ContractsPage /> },
  { key: "sales-contract", section: "sales", path: "sales/contracts/:id", labelKey: "navigation.salesContract", icon: FileSignature, permission: SAL.contractView, hidden: true, parentKey: "sales-contracts", element: <ContractDetailPage /> },
  { key: "sales-aging", section: "sales", path: "sales/aging", labelKey: "navigation.salesAging", descriptionKey: "features.salesAging", icon: Hourglass, permission: SAL.agingView, element: <AgingPage /> },
  { key: "sales-analytics", section: "sales", path: "sales/analytics", labelKey: "navigation.salesAnalytics", descriptionKey: "features.salesAnalytics", icon: BarChart3, permission: SAL.reportView, element: <AnalyticsPage /> },
  { key: "sales-alerts", section: "sales", path: "sales/alerts", labelKey: "navigation.salesAlerts", descriptionKey: "features.salesAlerts", icon: BellRing, permission: SAL.alertView, element: <AlertsPage /> },
  { key: "sales-voucher-types", section: "sales", path: "sales/voucher-types", labelKey: "navigation.salesVoucherTypes", descriptionKey: "features.salesVoucherTypes", icon: ListOrdered, permission: SAL.voucherTypeView, element: <VoucherTypesPage /> },
  { key: "sales-settings", section: "sales", path: "sales/settings", labelKey: "navigation.salesSettings", descriptionKey: "features.salesSettings", icon: SlidersHorizontal, permission: SAL.settingsView, element: <SalesSettingsPage /> },
];
