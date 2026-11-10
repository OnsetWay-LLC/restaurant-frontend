import {
  BarChart3,
  Settings2,
  Star,
  Undo2,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  ReturnsReportPage,
} from "../pos/ReturnsReportPage";

import {
  RET,
} from "../pos/returns-common";

import {
  RatingDetailPage,
} from "./RatingDetailPage";

import {
  RatingSettingsPage,
} from "./RatingSettingsPage";

import {
  RatingsAnalyticsPage,
} from "./RatingsAnalyticsPage";

import {
  RatingsPage,
} from "./RatingsPage";

import {
  RTG,
} from "./ratings-common";

/*
 * ==========================================
 * RETURNS + RATINGS — SCREENS (N4 RET / RTG)
 * ==========================================
 *
 * The returns report (POS section) and the
 * guest ratings: list and review queue, one
 * rating, the dashboard and the settings.
 * Codes: pos/returns-common.ts, ratings-common.ts.
 */
export const RETURN_FEATURES: FeatureDefinition[] = [
  {
    key: "pos-returns",
    section: "pos",
    path: "pos/returns",
    labelKey: "navigation.posReturns",
    descriptionKey: "features.posReturns",
    icon: Undo2,
    permission: RET.reportView,
    element: <ReturnsReportPage />,
  },
];

export const RATING_FEATURES: FeatureDefinition[] = [
  {
    key: "ratings",
    section: "crm",
    path: "ratings",
    labelKey: "navigation.ratings",
    descriptionKey: "features.ratings",
    icon: Star,
    permission: RTG.view,
    element: <RatingsPage />,
  },
  {
    key: "rating",
    section: "crm",
    path: "ratings/:id",
    labelKey: "navigation.rating",
    icon: Star,
    permission: RTG.view,
    hidden: true,
    parentKey: "ratings",
    element: <RatingDetailPage />,
  },
  {
    key: "ratings-analytics",
    section: "crm",
    path: "ratings/analytics",
    labelKey: "navigation.ratingsAnalytics",
    descriptionKey: "features.ratingsAnalytics",
    icon: BarChart3,
    permission: RTG.report,
    element: <RatingsAnalyticsPage />,
  },
  {
    key: "ratings-settings",
    section: "crm",
    path: "ratings/settings",
    labelKey: "navigation.ratingsSettings",
    descriptionKey: "features.ratingsSettings",
    icon: Settings2,
    permission: RTG.view,
    element: <RatingSettingsPage />,
  },
];
