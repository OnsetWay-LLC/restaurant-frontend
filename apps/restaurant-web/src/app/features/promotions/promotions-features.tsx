import {
  BadgePercent,
  BarChart3,
  FileQuestion,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Ticket,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  CouponsPage,
} from "./CouponsPage";

import {
  ExceptionRequestsPage,
} from "./ExceptionRequestsPage";

import {
  PromotionDetailPage,
} from "./PromotionDetailPage";

import {
  PromotionReportsPage,
} from "./PromotionReportsPage";

import {
  PromotionSettingsPage,
} from "./PromotionSettingsPage";

import {
  PromotionsListPage,
} from "./PromotionsListPage";

import {
  PromotionWizardPage,
} from "./PromotionWizardPage";

import {
  PRM,
} from "./promotions-common";

/*
 * ==========================================
 * PROMOTIONS & COUPONS (PRM v1.0) — section
 * "promotions"
 * ==========================================
 *
 * Writes are head office only (§10): the new /
 * edit screens and the settings are tenantOnly.
 */
export const PROMOTION_FEATURES: readonly FeatureDefinition[] = [
  {
    key: "promotions",
    section: "promotions",
    path: "promotions",
    labelKey: "navigation.promotions",
    descriptionKey: "features.promotions",
    icon: BadgePercent,
    permission: PRM.view,
    element: <PromotionsListPage />,
  },
  {
    key: "promotion-new",
    section: "promotions",
    path: "promotions/new",
    labelKey: "navigation.promotionNew",
    icon: Sparkles,
    permission: PRM.create,
    tenantOnly: true,
    hidden: true,
    parentKey: "promotions",
    element: <PromotionWizardPage />,
  },
  {
    key: "promotion",
    section: "promotions",
    path: "promotions/:id",
    labelKey: "navigation.promotion",
    icon: BadgePercent,
    permission: PRM.view,
    hidden: true,
    parentKey: "promotions",
    element: <PromotionDetailPage />,
  },
  {
    key: "promotion-edit",
    section: "promotions",
    path: "promotions/:id/edit",
    labelKey: "navigation.promotionEdit",
    icon: Pencil,
    permission: PRM.update,
    tenantOnly: true,
    hidden: true,
    parentKey: "promotion",
    element: <PromotionWizardPage />,
  },
  {
    key: "promotion-coupons",
    section: "promotions",
    path: "promotions/coupons",
    labelKey: "navigation.promotionCoupons",
    descriptionKey: "features.promotionCoupons",
    icon: Ticket,
    permission: PRM.couponView,
    element: <CouponsPage />,
  },
  {
    key: "promotion-exceptions",
    section: "promotions",
    path: "promotions/exception-requests",
    labelKey: "navigation.promotionExceptions",
    descriptionKey: "features.promotionExceptions",
    icon: FileQuestion,
    permission: PRM.exceptionRequest,
    element: <ExceptionRequestsPage />,
  },
  {
    key: "promotion-reports",
    section: "promotions",
    path: "promotions/reports",
    labelKey: "navigation.promotionReports",
    descriptionKey: "features.promotionReports",
    icon: BarChart3,
    permission: PRM.reportView,
    element: <PromotionReportsPage />,
  },
  {
    key: "promotion-settings",
    section: "promotions",
    path: "promotions/settings",
    labelKey: "navigation.promotionSettings",
    descriptionKey: "features.promotionSettings",
    icon: SlidersHorizontal,
    permission: PRM.view,
    tenantOnly: true,
    element: <PromotionSettingsPage />,
  },
];
