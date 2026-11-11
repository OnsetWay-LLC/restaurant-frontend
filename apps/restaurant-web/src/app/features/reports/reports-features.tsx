import {
  ArrowDownUp,
  FileBarChart,
  FileCog,
  FileSpreadsheet,
  Landmark,
  PackageSearch,
  Stamp,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  RPT,
} from "./centre/centre-logic";

import {
  CUSTOM_PERMISSION,
} from "./centre/custom-report-logic";

import {
  CustomReportsPage,
} from "./centre/CustomReportsPage";

import {
  DataTransferPage,
} from "./centre/DataTransferPage";

import {
  FinancialHubPage,
} from "./centre/FinancialHubPage";

import {
  LetterheadPage,
} from "./centre/LetterheadPage";

import {
  OperationsReportsPage,
} from "./centre/OperationsReportsPage";

import {
  ReportCatalogPage,
} from "./centre/ReportCatalogPage";

import {
  SystemExportsPage,
} from "./centre/SystemExportsPage";

/*
 * ==========================================
 * REPORTS CENTRE — SCREENS
 * (R1_RPT_DIO, R2_REPORT_COVERAGE, T1_REPORTS_IO,
 *  N3_EXPORTS, SYS_Tools §1–2)
 * ==========================================
 *
 * The certified reports page (W5) stays under
 * accounting at reports/certified.
 */
export const REPORTS_FEATURES: FeatureDefinition[] = [
  {
    key: "reports-centre",
    section: "reports",
    path: "reports",
    labelKey: "navigation.reportsCentre",
    descriptionKey: "features.reportsCentre",
    icon: FileBarChart,
    permission: RPT.print,
    element: <ReportCatalogPage />,
  },
  {
    key: "reports-financial",
    section: "reports",
    tenantOnly: true,
    path: "reports/financial",
    labelKey: "navigation.reportsFinancial",
    descriptionKey: "features.reportsFinancial",
    icon: Landmark,
    permission: RPT.trialBalance,
    element: <FinancialHubPage />,
  },
  {
    key: "reports-operations",
    section: "reports",
    path: "reports/operations",
    labelKey: "navigation.reportsOperations",
    descriptionKey: "features.reportsOperations",
    icon: PackageSearch,
    permission: RPT.print,
    element: <OperationsReportsPage />,
  },
  {
    key: "reports-custom",
    section: "reports",
    tenantOnly: true,
    path: "reports/custom",
    labelKey: "navigation.reportsCustom",
    descriptionKey: "features.reportsCustom",
    icon: FileCog,
    permission: CUSTOM_PERMISSION,
    element: <CustomReportsPage />,
  },
  {
    key: "reports-exports",
    section: "reports",
    path: "reports/exports",
    labelKey: "navigation.reportsExports",
    descriptionKey: "features.reportsExports",
    icon: FileSpreadsheet,
    element: <SystemExportsPage />,
  },
  {
    key: "reports-data",
    section: "reports",
    path: "reports/data",
    labelKey: "navigation.reportsData",
    descriptionKey: "features.reportsData",
    icon: ArrowDownUp,
    permission: RPT.dioView,
    element: <DataTransferPage />,
  },
  {
    key: "reports-letterhead",
    section: "reports",
    tenantOnly: true,
    path: "reports/letterhead",
    labelKey: "navigation.reportsLetterhead",
    descriptionKey: "features.reportsLetterhead",
    icon: Stamp,
    permission: RPT.print,
    element: <LetterheadPage />,
  },
];
