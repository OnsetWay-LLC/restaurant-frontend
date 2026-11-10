import {
  CalendarClock,
  Gauge,
  PackageX,
  Scale,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  ExpiringAgreementsPage,
  ItemWeightsPage,
  StoredScoresPage,
} from "./gaps/GapsPages";

import {
  ReturnSuggestionDetailPage,
  ReturnSuggestionsPage,
} from "./gaps/ReturnSuggestionsPages";

import {
  PUR_GAPS,
} from "./pur-gaps";

/*
 * ==========================================
 * PURCHASING — GAPS SCREENS (PUR Gaps Addendum 1.0)
 * ==========================================
 *
 * Spread into the registry after the other
 * purchasing screens.
 */
export const PUR_GAPS_FEATURES: FeatureDefinition[] = [
  {
    key: "purchase-return-suggestions",
    section: "purchasing",
    path: "purchasing/return-suggestions",
    labelKey: "navigation.purchaseReturnSuggestions",
    descriptionKey: "features.purchaseReturnSuggestions",
    icon: PackageX,
    permission: PUR_GAPS.suggestionView,
    element: <ReturnSuggestionsPage />,
  },
  {
    key: "purchase-return-suggestion",
    section: "purchasing",
    path: "purchasing/return-suggestions/:suggestionId",
    labelKey: "navigation.purchaseReturnSuggestion",
    icon: PackageX,
    permission: PUR_GAPS.suggestionView,
    hidden: true,
    parentKey: "purchase-return-suggestions",
    element: <ReturnSuggestionDetailPage />,
  },
  {
    key: "supplier-agreements-expiring",
    section: "purchasing",
    path: "purchasing/expiring-agreements",
    labelKey: "navigation.supplierAgreementsExpiring",
    descriptionKey: "features.supplierAgreementsExpiring",
    icon: CalendarClock,
    permission: PUR_GAPS.agreementAlerts,
    element: <ExpiringAgreementsPage />,
  },
  {
    key: "purchase-item-weights",
    section: "purchasing",
    path: "purchasing/item-weights",
    labelKey: "navigation.purchaseItemWeights",
    descriptionKey: "features.purchaseItemWeights",
    icon: Scale,
    permission: PUR_GAPS.landedCostView,
    element: <ItemWeightsPage />,
  },
  {
    key: "supplier-scores-monthly",
    section: "purchasing",
    path: "purchasing/supplier-scores/monthly",
    labelKey: "navigation.supplierScoresMonthly",
    descriptionKey: "features.supplierScoresMonthly",
    icon: Gauge,
    permission: PUR_GAPS.scoreView,
    element: <StoredScoresPage />,
  },
];
