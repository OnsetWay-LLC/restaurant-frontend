import {
  ArrowLeftRight,
  BadgeCheck,
  Combine,
  FilePlus2,
  GitFork,
  BarChart3,
  HandCoins,
  Layers,
  Network,
  Power,
  ScrollText,
  SlidersHorizontal,
  Tags,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../../feature.types";

import {
  AccountRequestsPage,
} from "./AccountRequestsPage";

import {
  ActivationsPage,
} from "./ActivationsPage";

import {
  ConsolidationPage,
} from "./ConsolidationPage";

import {
  ConsolidationRunPage,
} from "./ConsolidationRunPage";

import {
  DimensionsPage,
} from "./DimensionsPage";

import {
  DimensionTagsPage,
} from "./DimensionTagsPage";

import {
  DimensionReportPage,
} from "./DimensionReportPage";

import {
  FranchiseFeesPage,
} from "../franchise/FranchiseFeesPage";

import {
  FRN,
} from "../franchise/franchise.types";

import {
  ORG,
} from "./governance-api";

import {
  HierarchyPage,
} from "./HierarchyPage";

import {
  IntercompanyPage,
} from "./IntercompanyPage";

import {
  OrgCostCentersPage,
} from "./OrgCostCentersPage";

import {
  OrgSettingsPage,
} from "./OrgSettingsPage";

import {
  PoliciesPage,
} from "./PoliciesPage";

import {
  PolicyDetailPage,
} from "./PolicyDetailPage";

import {
  TaxIdentitiesPage,
} from "./TaxIdentitiesPage";

/*
 * ==========================================
 * ORGANISATION GOVERNANCE — SCREENS (N6)
 * ==========================================
 *
 * Account requests, inherited policies, cost
 * centers, dimensions, intercompany,
 * consolidation, module activations, branch
 * hierarchy, tax identities and settings.
 * Codes: governance-api.ts (ORG).
 */
export const ORG_GOVERNANCE_FEATURES: FeatureDefinition[] = [
  {
    key: "org-account-requests",
    section: "organization",
    path: "organization/account-requests",
    labelKey: "navigation.orgAccountRequests",
    descriptionKey: "features.orgAccountRequests",
    icon: FilePlus2,
    permission: ORG.accountRequestView,
    element: <AccountRequestsPage />,
  },
  {
    key: "org-policies",
    section: "organization",
    path: "organization/policies",
    labelKey: "navigation.orgPolicies",
    descriptionKey: "features.orgPolicies",
    icon: ScrollText,
    permission: ORG.policyConfigure,
    tenantOnly: true,
    element: <PoliciesPage />,
  },
  {
    key: "org-policy",
    section: "organization",
    path: "organization/policies/:id",
    labelKey: "navigation.orgPolicy",
    icon: ScrollText,
    permission: ORG.policyConfigure,
    tenantOnly: true,
    hidden: true,
    parentKey: "org-policies",
    element: <PolicyDetailPage />,
  },
  {
    key: "org-cost-centers",
    section: "organization",
    path: "organization/cost-centers",
    labelKey: "navigation.orgCostCenters",
    descriptionKey: "features.orgCostCenters",
    icon: Network,
    permission: ORG.costCenterManage,
    tenantOnly: true,
    element: <OrgCostCentersPage />,
  },
  {
    key: "org-dimensions",
    section: "organization",
    path: "organization/dimensions",
    labelKey: "navigation.orgDimensions",
    descriptionKey: "features.orgDimensions",
    icon: Layers,
    permission: ORG.dimensionManage,
    tenantOnly: true,
    element: <DimensionsPage />,
  },
  {
    key: "org-dimension-tags",
    section: "organization",
    path: "organization/dimension-tags",
    labelKey: "navigation.orgDimensionTags",
    descriptionKey: "features.orgDimensionTags",
    icon: Tags,
    permission: ORG.dimensionManage,
    tenantOnly: true,
    element: <DimensionTagsPage />,
  },
  {
    key: "org-dimension-report",
    section: "organization",
    path: "organization/dimension-report",
    labelKey: "navigation.orgDimensionReport",
    descriptionKey: "features.orgDimensionReport",
    icon: BarChart3,
    permission: ORG.dimensionManage,
    tenantOnly: true,
    element: <DimensionReportPage />,
  },
  {
    key: "org-franchise-fees",
    section: "organization",
    path: "organization/franchise-fees",
    labelKey: "navigation.orgFranchiseFees",
    descriptionKey: "features.orgFranchiseFees",
    icon: HandCoins,
    permission: FRN.view,
    tenantOnly: true,
    element: <FranchiseFeesPage />,
  },
  {
    key: "org-intercompany",
    section: "organization",
    path: "organization/intercompany",
    labelKey: "navigation.orgIntercompany",
    descriptionKey: "features.orgIntercompany",
    icon: ArrowLeftRight,
    permission: ORG.intercompanyCreate,
    tenantOnly: true,
    element: <IntercompanyPage />,
  },
  {
    key: "org-consolidation",
    section: "organization",
    path: "organization/consolidation",
    labelKey: "navigation.orgConsolidation",
    descriptionKey: "features.orgConsolidation",
    icon: Combine,
    permission: ORG.consolidationGenerate,
    tenantOnly: true,
    element: <ConsolidationPage />,
  },
  {
    key: "org-consolidation-run",
    section: "organization",
    path: "organization/consolidation/:id",
    labelKey: "navigation.orgConsolidationRun",
    icon: Combine,
    permission: ORG.consolidationGenerate,
    tenantOnly: true,
    hidden: true,
    parentKey: "org-consolidation",
    element: <ConsolidationRunPage />,
  },
  {
    key: "org-activations",
    section: "organization",
    path: "organization/activations",
    labelKey: "navigation.orgActivations",
    descriptionKey: "features.orgActivations",
    icon: Power,
    permission: ORG.activationConfigure,
    tenantOnly: true,
    element: <ActivationsPage />,
  },
  {
    key: "org-hierarchy",
    section: "organization",
    path: "organization/hierarchy",
    labelKey: "navigation.orgHierarchy",
    descriptionKey: "features.orgHierarchy",
    icon: GitFork,
    permission: ORG.branchRestructure,
    tenantOnly: true,
    element: <HierarchyPage />,
  },
  {
    key: "org-tax-identities",
    section: "organization",
    path: "organization/tax-identities",
    labelKey: "navigation.orgTaxIdentities",
    descriptionKey: "features.orgTaxIdentities",
    icon: BadgeCheck,
    permission: ORG.taxIdentityManage,
    tenantOnly: true,
    element: <TaxIdentitiesPage />,
  },
  {
    key: "org-settings",
    section: "organization",
    path: "organization/settings",
    labelKey: "navigation.orgSettings",
    descriptionKey: "features.orgSettings",
    icon: SlidersHorizontal,
    permission: ORG.settingsManage,
    tenantOnly: true,
    element: <OrgSettingsPage />,
  },
];
