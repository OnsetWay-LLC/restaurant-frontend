import {
  GitBranch,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../../feature.types";

import {
  ORG_PERIOD,
} from "./branch-close.api";

import {
  BranchClosePage,
} from "./BranchClosePage";

/*
 * Z2 §4 — month close per branch (children
 * first, head office last).
 */
export const BRANCH_CLOSE_FEATURES: FeatureDefinition[] = [
  {
    key: "branch-period-close",
    section: "accounting",
    path: "accounting/branch-close",
    labelKey: "navigation.branchPeriodClose",
    descriptionKey: "features.branchPeriodClose",
    icon: GitBranch,
    permission: ORG_PERIOD.view,
    element: <BranchClosePage />,
  },
];
