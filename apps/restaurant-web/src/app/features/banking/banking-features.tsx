import {
  Banknote,
  BellRing,
  Combine,
  CreditCard,
  FileSignature,
  FileSpreadsheet,
  FileWarning,
  Landmark,
  NotebookTabs,
  Scale,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  BNK,
  CHQ,
} from "./banking-api";

import {
  BankAccountDetailPage,
} from "./BankAccountDetailPage";

import {
  BankAccountsPage,
} from "./BankAccountsPage";

import {
  CashDepositDetailPage,
} from "./CashDepositDetailPage";

import {
  CashDepositsPage,
} from "./CashDepositsPage";

import {
  ChequeAlertsPage,
} from "./ChequeAlertsPage";

import {
  ChequeBooksPage,
} from "./ChequeBooksPage";

import {
  GatewaysPage,
} from "./GatewaysPage";

import {
  IssuedChequeDetailPage,
} from "./IssuedChequeDetailPage";

import {
  IssuedChequesPage,
} from "./IssuedChequesPage";

import {
  MatchesPage,
} from "./MatchesPage";

import {
  ReconciliationReportDetailPage,
} from "./ReconciliationReportDetailPage";

import {
  ReconciliationReportsPage,
} from "./ReconciliationReportsPage";

import {
  StatementImportDetailPage,
} from "./StatementImportDetailPage";

import {
  StatementImportsPage,
} from "./StatementImportsPage";

import {
  UnmatchedItemsPage,
} from "./UnmatchedItemsPage";

/*
 * ==========================================
 * BANKING — SCREENS (W1 BNK + CHQ)
 * ==========================================
 *
 * Bank accounts and gateways, cash deposits,
 * statements and matching, unmatched lines,
 * reconciliation (period lock), cheque books
 * and issued cheques. Codes: banking-api.ts.
 */
export const BANKING_FEATURES: FeatureDefinition[] = [
  {
    key: "banking-accounts",
    section: "banking",
    path: "banking/accounts",
    labelKey: "navigation.bankingAccounts",
    descriptionKey: "features.bankingAccounts",
    icon: Landmark,
    permission: BNK.accountView,
    element: <BankAccountsPage />,
  },
  {
    key: "banking-account",
    section: "banking",
    path: "banking/accounts/:id",
    labelKey: "navigation.bankingAccount",
    icon: Landmark,
    permission: BNK.accountView,
    hidden: true,
    parentKey: "banking-accounts",
    element: <BankAccountDetailPage />,
  },
  {
    key: "banking-gateways",
    section: "banking",
    path: "banking/gateways",
    labelKey: "navigation.bankingGateways",
    descriptionKey: "features.bankingGateways",
    icon: CreditCard,
    permission: BNK.accountView,
    element: <GatewaysPage />,
  },
  {
    key: "banking-deposits",
    section: "banking",
    path: "banking/deposits",
    labelKey: "navigation.bankingDeposits",
    descriptionKey: "features.bankingDeposits",
    icon: Banknote,
    permission: BNK.depositView,
    element: <CashDepositsPage />,
  },
  {
    key: "banking-deposit",
    section: "banking",
    path: "banking/deposits/:id",
    labelKey: "navigation.bankingDeposit",
    icon: Banknote,
    permission: BNK.depositView,
    hidden: true,
    parentKey: "banking-deposits",
    element: <CashDepositDetailPage />,
  },
  {
    key: "banking-statements",
    section: "banking",
    path: "banking/statements",
    labelKey: "navigation.bankingStatements",
    descriptionKey: "features.bankingStatements",
    icon: FileSpreadsheet,
    permission: BNK.importView,
    element: <StatementImportsPage />,
  },
  {
    key: "banking-statement",
    section: "banking",
    path: "banking/statements/:id",
    labelKey: "navigation.bankingStatement",
    icon: FileSpreadsheet,
    permission: BNK.importView,
    hidden: true,
    parentKey: "banking-statements",
    element: <StatementImportDetailPage />,
  },
  {
    key: "banking-matches",
    section: "banking",
    path: "banking/matches",
    labelKey: "navigation.bankingMatches",
    descriptionKey: "features.bankingMatches",
    icon: Combine,
    permission: BNK.reconView,
    element: <MatchesPage />,
  },
  {
    key: "banking-unmatched",
    section: "banking",
    path: "banking/unmatched",
    labelKey: "navigation.bankingUnmatched",
    descriptionKey: "features.bankingUnmatched",
    icon: FileWarning,
    permission: BNK.itemView,
    element: <UnmatchedItemsPage />,
  },
  {
    key: "banking-reconciliation",
    section: "banking",
    path: "banking/reconciliation",
    labelKey: "navigation.bankingReconciliation",
    descriptionKey: "features.bankingReconciliation",
    icon: Scale,
    permission: BNK.reportView,
    element: <ReconciliationReportsPage />,
  },
  {
    key: "banking-reconciliation-report",
    section: "banking",
    path: "banking/reconciliation/:id",
    labelKey: "navigation.bankingReconciliationReport",
    icon: Scale,
    permission: BNK.reportView,
    hidden: true,
    parentKey: "banking-reconciliation",
    element: <ReconciliationReportDetailPage />,
  },
  {
    key: "banking-cheque-books",
    section: "banking",
    path: "banking/cheque-books",
    labelKey: "navigation.bankingChequeBooks",
    descriptionKey: "features.bankingChequeBooks",
    icon: NotebookTabs,
    permission: CHQ.bookView,
    element: <ChequeBooksPage />,
  },
  {
    key: "banking-cheques",
    section: "banking",
    path: "banking/cheques",
    labelKey: "navigation.bankingCheques",
    descriptionKey: "features.bankingCheques",
    icon: FileSignature,
    permission: CHQ.view,
    element: <IssuedChequesPage />,
  },
  {
    key: "banking-cheque",
    section: "banking",
    path: "banking/cheques/:id",
    labelKey: "navigation.bankingCheque",
    icon: FileSignature,
    permission: CHQ.view,
    hidden: true,
    parentKey: "banking-cheques",
    element: <IssuedChequeDetailPage />,
  },
  /*
   * Z2 §3 — cheque alert log with the real
   * e-mail outcome.
   */
  {
    key: "banking-cheque-alerts",
    section: "banking",
    path: "banking/cheque-alerts",
    labelKey: "navigation.bankingChequeAlerts",
    descriptionKey: "features.bankingChequeAlerts",
    icon: BellRing,
    permission: CHQ.view,
    element: <ChequeAlertsPage />,
  },
];
