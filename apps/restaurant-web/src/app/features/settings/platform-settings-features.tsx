import {
  Cable,
  Hash,
  Printer,
  ReceiptText,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  DOC_NUMBERING,
  GLUE,
} from "../reports/centre/numbering-glue-logic";

import {
  GlueSettingsPage,
} from "./glue/GlueSettingsPage";

import {
  DocumentNumberingPage,
} from "./numbering/DocumentNumberingPage";

import {
  PrintersPage,
} from "./printers/PrintersPage";

import {
  PRINTERS,
} from "./printers/printers-logic";

import {
  ReceiptSettingsPage,
} from "./receipts/ReceiptSettingsPage";

import {
  RECEIPT_SETTINGS,
} from "./receipts/receipt-settings-logic";

/*
 * ==========================================
 * SETTINGS — DOCUMENT NUMBERING (R2 §5) AND
 * MODULE LINKS (Z1 §1–3, X1 §6)
 * ==========================================
 */
export const PLATFORM_SETTINGS_FEATURES: FeatureDefinition[] = [
  {
    key: "document-numbering",
    section: "settings",
    tenantOnly: true,
    path: "settings/document-numbering",
    labelKey: "navigation.documentNumbering",
    descriptionKey: "features.documentNumbering",
    icon: Hash,
    permission: DOC_NUMBERING.view,
    element: <DocumentNumberingPage />,
  },
  {
    key: "module-links",
    section: "settings",
    tenantOnly: true,
    path: "settings/integration",
    labelKey: "navigation.moduleLinks",
    descriptionKey: "features.moduleLinks",
    icon: Cable,
    permission: GLUE.view,
    element: <GlueSettingsPage />,
  },
  {
    key: "printers",
    section: "settings",
    path: "settings/printers",
    labelKey: "navigation.printers",
    descriptionKey: "features.printers",
    icon: Printer,
    permission: PRINTERS.view,
    element: <PrintersPage />,
  },
  {
    key: "receipt-settings",
    section: "settings",
    path: "settings/receipts",
    labelKey: "navigation.receiptSettings",
    descriptionKey: "features.receiptSettings",
    icon: ReceiptText,
    permission: RECEIPT_SETTINGS.view,
    element: <ReceiptSettingsPage />,
  },
];
