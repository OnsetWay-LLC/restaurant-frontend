import {
  CreditCard,
  FileSpreadsheet,
  KeyRound,
  Percent,
  Plug,
  Scale,
  ScrollText,
  ShieldAlert,
  Weight,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  ConnectorDetailPage,
} from "./ConnectorDetailPage";

import {
  ConnectorLogsPage,
} from "./ConnectorLogsPage";

import {
  ConnectorsPage,
} from "./ConnectorsPage";

import {
  DisputesPage,
} from "./DisputesPage";

import {
  FeesPage,
} from "./FeesPage";

import {
  PAY,
  CNX,
  SCL,
} from "./payments-api";

import {
  PaymentDetailPage,
} from "./PaymentDetailPage";

import {
  PaymentsPage,
} from "./PaymentsPage";

import {
  ProvidersPage,
} from "./ProvidersPage";

import {
  ReconciliationDetailPage,
} from "./ReconciliationDetailPage";

import {
  ReconciliationsPage,
} from "./ReconciliationsPage";

import {
  ScaleDetailPage,
} from "./ScaleDetailPage";

import {
  ScaleItemsPage,
} from "./ScaleItemsPage";

import {
  ScalesPage,
} from "./ScalesPage";

/*
 * ==========================================
 * PAYMENTS — SCREENS (N1_PAY)
 * ==========================================
 *
 * Card payments and their providers / fees,
 * provider reconciliation and disputes, API
 * connectors and their log, weighing scales.
 * Codes: payments-api.ts.
 */
export const PAYMENTS_FEATURES: FeatureDefinition[] = [
  {
    key: "payments-intents",
    section: "payments",
    path: "payments/intents",
    labelKey: "navigation.paymentsIntents",
    descriptionKey: "features.paymentsIntents",
    icon: CreditCard,
    permission: PAY.intentView,
    element: <PaymentsPage />,
  },
  {
    key: "payments-intent",
    section: "payments",
    path: "payments/intents/:id",
    labelKey: "navigation.paymentsIntent",
    icon: CreditCard,
    permission: PAY.intentView,
    hidden: true,
    parentKey: "payments-intents",
    element: <PaymentDetailPage />,
  },
  {
    key: "payments-providers",
    section: "payments",
    path: "payments/providers",
    labelKey: "navigation.paymentsProviders",
    descriptionKey: "features.paymentsProviders",
    icon: KeyRound,
    permission: PAY.providerView,
    tenantOnly: true,
    element: <ProvidersPage />,
  },
  {
    key: "payments-fees",
    section: "payments",
    path: "payments/fees",
    labelKey: "navigation.paymentsFees",
    descriptionKey: "features.paymentsFees",
    icon: Percent,
    permission: PAY.providerView,
    tenantOnly: true,
    element: <FeesPage />,
  },
  {
    key: "payments-reconciliations",
    section: "payments",
    path: "payments/reconciliations",
    labelKey: "navigation.paymentsReconciliations",
    descriptionKey: "features.paymentsReconciliations",
    icon: FileSpreadsheet,
    permission: PAY.reconcileView,
    element: <ReconciliationsPage />,
  },
  {
    key: "payments-reconciliation",
    section: "payments",
    path: "payments/reconciliations/:id",
    labelKey: "navigation.paymentsReconciliation",
    icon: FileSpreadsheet,
    permission: PAY.reconcileView,
    hidden: true,
    parentKey: "payments-reconciliations",
    element: <ReconciliationDetailPage />,
  },
  {
    key: "payments-disputes",
    section: "payments",
    path: "payments/disputes",
    labelKey: "navigation.paymentsDisputes",
    descriptionKey: "features.paymentsDisputes",
    icon: ShieldAlert,
    permission: PAY.disputeView,
    element: <DisputesPage />,
  },
  {
    key: "payments-connectors",
    section: "payments",
    path: "payments/connectors",
    labelKey: "navigation.paymentsConnectors",
    descriptionKey: "features.paymentsConnectors",
    icon: Plug,
    permission: CNX.view,
    tenantOnly: true,
    element: <ConnectorsPage />,
  },
  {
    key: "payments-connector",
    section: "payments",
    path: "payments/connectors/:id",
    labelKey: "navigation.paymentsConnector",
    icon: Plug,
    permission: CNX.view,
    tenantOnly: true,
    hidden: true,
    parentKey: "payments-connectors",
    element: <ConnectorDetailPage />,
  },
  {
    key: "payments-connector-logs",
    section: "payments",
    path: "payments/connector-logs",
    labelKey: "navigation.paymentsConnectorLogs",
    descriptionKey: "features.paymentsConnectorLogs",
    icon: ScrollText,
    permission: CNX.logView,
    tenantOnly: true,
    element: <ConnectorLogsPage />,
  },
  {
    key: "payments-scales",
    section: "payments",
    path: "payments/scales",
    labelKey: "navigation.paymentsScales",
    descriptionKey: "features.paymentsScales",
    icon: Scale,
    permission: SCL.view,
    element: <ScalesPage />,
  },
  {
    key: "payments-scale",
    section: "payments",
    path: "payments/scales/:id",
    labelKey: "navigation.paymentsScale",
    icon: Scale,
    permission: SCL.view,
    hidden: true,
    parentKey: "payments-scales",
    element: <ScaleDetailPage />,
  },
  {
    key: "payments-scale-items",
    section: "payments",
    path: "payments/scale-items",
    labelKey: "navigation.paymentsScaleItems",
    descriptionKey: "features.paymentsScaleItems",
    icon: Weight,
    permission: SCL.view,
    element: <ScaleItemsPage />,
  },
];
