import {
  ShieldCheck,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../../feature.types";

import {
  ACC,
} from "../accounting-permissions";

import {
  IntegrityCheckPage,
} from "./IntegrityCheckPage";

/*
 * Contract 2026-11 §A — accounting integrity
 * check (read-only, acc.general-ledger.view).
 */
export const INTEGRITY_FEATURES: FeatureDefinition[] = [
  {
    key: "accounting-integrity-check",
    section: "accounting",
    path: "accounting/integrity-check",
    labelKey: "navigation.integrityCheck",
    descriptionKey: "features.integrityCheck",
    icon: ShieldCheck,
    permission: ACC.ledgerView,
    element: <IntegrityCheckPage />,
  },
];
