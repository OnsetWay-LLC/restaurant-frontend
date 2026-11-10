import {
  Building2,
  ClipboardList,
  LineChart,
  ListChecks,
  Network,
  PieChart,
  Route,
  Shapes,
  TrendingDown,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  CostCenterDefaultsPage,
} from "./cost-centers/CostCenterDefaultsPage";

import {
  CostCenterReportPage,
} from "./cost-centers/CostCenterReportPage";

import {
  CostCentersPage,
} from "./cost-centers/CostCentersPage";

import {
  AssetCategoriesPage,
} from "./fixed-assets/AssetCategoriesPage";

import {
  DepreciationRunsPage,
} from "./fixed-assets/DepreciationRunsPage";

import {
  DisposalsPage,
} from "./fixed-assets/DisposalsPage";

import {
  FixedAssetDetailPage,
} from "./fixed-assets/FixedAssetDetailPage";

import {
  FixedAssetReportsPage,
} from "./fixed-assets/FixedAssetReportsPage";

import {
  FixedAssetsPage,
} from "./fixed-assets/FixedAssetsPage";

import {
  N7,
} from "./n7-common";

import {
  PostingRulesPage,
} from "./posting-rules/PostingRulesPage";

/*
 * ==========================================
 * N7_ACC — SCREENS
 * ==========================================
 *
 * Fixed assets, posting rules and cost
 * centers. Branch managers and auditors see
 * them too (N7 §1), so none is head-office
 * only; writes are checked per book by the
 * server (ACC_BOOK_READ_ONLY).
 */
export const N7_FEATURES: FeatureDefinition[] = [
  {
    key: "fixed-assets",
    section: "accounting",
    path: "accounting/fixed-assets",
    labelKey: "navigation.fixedAssets",
    descriptionKey: "features.fixedAssets",
    icon: Building2,
    permission: N7.assetView,
    element: <FixedAssetsPage />,
  },
  {
    key: "fixed-asset-depreciation",
    section: "accounting",
    path: "accounting/fixed-assets/depreciation",
    labelKey: "navigation.fixedAssetDepreciation",
    icon: TrendingDown,
    permission: N7.assetView,
    hidden: true,
    parentKey: "fixed-assets",
    element: <DepreciationRunsPage />,
  },
  {
    key: "fixed-asset-disposals",
    section: "accounting",
    path: "accounting/fixed-assets/disposals",
    labelKey: "navigation.fixedAssetDisposals",
    icon: ClipboardList,
    permission: N7.assetView,
    hidden: true,
    parentKey: "fixed-assets",
    element: <DisposalsPage />,
  },
  {
    key: "fixed-asset-categories",
    section: "accounting",
    path: "accounting/fixed-assets/categories",
    labelKey: "navigation.fixedAssetCategories",
    icon: Shapes,
    permission: N7.assetView,
    hidden: true,
    parentKey: "fixed-assets",
    element: <AssetCategoriesPage />,
  },
  {
    key: "fixed-asset-reports",
    section: "accounting",
    path: "accounting/fixed-assets/reports",
    labelKey: "navigation.fixedAssetReports",
    icon: LineChart,
    permission: N7.assetView,
    hidden: true,
    parentKey: "fixed-assets",
    element: <FixedAssetReportsPage />,
  },
  {
    key: "fixed-asset",
    section: "accounting",
    path: "accounting/fixed-assets/:assetId",
    labelKey: "navigation.fixedAsset",
    icon: Building2,
    permission: N7.assetView,
    hidden: true,
    parentKey: "fixed-assets",
    element: <FixedAssetDetailPage />,
  },
  {
    key: "posting-rules",
    section: "accounting",
    path: "accounting/posting-rules",
    labelKey: "navigation.postingRules",
    descriptionKey: "features.postingRules",
    icon: Route,
    permission: N7.rulesView,
    element: <PostingRulesPage />,
  },
  {
    key: "cost-centers",
    section: "accounting",
    path: "accounting/cost-centers",
    labelKey: "navigation.costCenters",
    descriptionKey: "features.costCenters",
    icon: Network,
    permission: N7.centerView,
    element: <CostCentersPage />,
  },
  {
    key: "cost-center-report",
    section: "accounting",
    path: "accounting/cost-centers/report",
    labelKey: "navigation.costCenterReport",
    icon: PieChart,
    permission: N7.centerReport,
    hidden: true,
    parentKey: "cost-centers",
    element: <CostCenterReportPage />,
  },
  {
    key: "cost-center-defaults",
    section: "accounting",
    path: "accounting/cost-centers/defaults",
    labelKey: "navigation.costCenterDefaults",
    icon: ListChecks,
    permission: N7.centerView,
    hidden: true,
    parentKey: "cost-centers",
    element: <CostCenterDefaultsPage />,
  },
];
