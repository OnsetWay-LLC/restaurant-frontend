import {
  BarChart3,
  ClipboardCheck,
  CreditCard,
  Gift,
  Layers,
  Settings2,
  SlidersHorizontal,
  Store,
  Tags,
  Ticket,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  GiftCardBatchesPage,
} from "./GiftCardBatchesPage";

import {
  GiftCardDetailPage,
} from "./GiftCardDetailPage";

import {
  GiftCardsPage,
} from "./GiftCardsPage";

import {
  GiftCardTypesPage,
} from "./GiftCardTypesPage";

import {
  LOY,
} from "./loyalty-common";

import {
  LoyaltyApprovalsPage,
} from "./LoyaltyApprovalsPage";

import {
  LoyaltyBranchesPage,
} from "./LoyaltyBranchesPage";

import {
  LoyaltyRedemptionsPage,
} from "./LoyaltyRedemptionsPage";

import {
  LoyaltyReportsPage,
} from "./LoyaltyReportsPage";

import {
  LoyaltyRewardsPage,
} from "./LoyaltyRewardsPage";

import {
  LoyaltyRulesPage,
} from "./LoyaltyRulesPage";

import {
  LoyaltySettingsPage,
} from "./LoyaltySettingsPage";

/*
 * ==========================================
 * LOYALTY & GIFT CARDS (LOY v1.0) — section "loyalty"
 * ==========================================
 *
 * Spread into RESTAURANT_FEATURES right after
 * the CRM screens.
 */
export const LOYALTY_FEATURES: readonly FeatureDefinition[] = [
  {
    key: "loyalty-settings",
    section: "loyalty",
    path: "loyalty/settings",
    labelKey: "navigation.loyaltySettings",
    descriptionKey: "features.loyaltySettings",
    icon: Settings2,
    permission: LOY.view,
    element: <LoyaltySettingsPage />,
  },
  {
    key: "loyalty-rules",
    section: "loyalty",
    path: "loyalty/rules",
    labelKey: "navigation.loyaltyRules",
    descriptionKey: "features.loyaltyRules",
    icon: SlidersHorizontal,
    permission: LOY.view,
    element: <LoyaltyRulesPage />,
  },
  {
    key: "loyalty-branches",
    section: "loyalty",
    path: "loyalty/branches",
    labelKey: "navigation.loyaltyBranches",
    descriptionKey: "features.loyaltyBranches",
    icon: Store,
    permission: LOY.settings,
    element: <LoyaltyBranchesPage />,
  },
  {
    key: "loyalty-rewards",
    section: "loyalty",
    path: "loyalty/rewards",
    labelKey: "navigation.loyaltyRewards",
    descriptionKey: "features.loyaltyRewards",
    icon: Gift,
    permission: LOY.view,
    element: <LoyaltyRewardsPage />,
  },
  {
    key: "loyalty-redemptions",
    section: "loyalty",
    path: "loyalty/redemptions",
    labelKey: "navigation.loyaltyRedemptions",
    descriptionKey: "features.loyaltyRedemptions",
    icon: Ticket,
    permission: LOY.view,
    element: <LoyaltyRedemptionsPage />,
  },
  {
    key: "loyalty-approvals",
    section: "loyalty",
    path: "loyalty/approvals",
    labelKey: "navigation.loyaltyApprovals",
    descriptionKey: "features.loyaltyApprovals",
    icon: ClipboardCheck,
    permission: LOY.adjust,
    element: <LoyaltyApprovalsPage />,
  },
  {
    key: "loyalty-reports",
    section: "loyalty",
    path: "loyalty/reports",
    labelKey: "navigation.loyaltyReports",
    descriptionKey: "features.loyaltyReports",
    icon: BarChart3,
    permission: LOY.reports,
    element: <LoyaltyReportsPage />,
  },
  {
    key: "loyalty-gift-cards",
    section: "loyalty",
    path: "loyalty/gift-cards",
    labelKey: "navigation.loyaltyGiftCards",
    descriptionKey: "features.loyaltyGiftCards",
    icon: CreditCard,
    permission: LOY.cardView,
    element: <GiftCardsPage />,
  },
  {
    key: "loyalty-gift-card",
    section: "loyalty",
    path: "loyalty/gift-cards/:id",
    labelKey: "navigation.loyaltyGiftCard",
    icon: CreditCard,
    permission: LOY.cardView,
    hidden: true,
    parentKey: "loyalty-gift-cards",
    element: <GiftCardDetailPage />,
  },
  {
    key: "loyalty-gift-card-types",
    section: "loyalty",
    path: "loyalty/gift-card-types",
    labelKey: "navigation.loyaltyGiftCardTypes",
    descriptionKey: "features.loyaltyGiftCardTypes",
    icon: Tags,
    permission: LOY.cardView,
    element: <GiftCardTypesPage />,
  },
  {
    key: "loyalty-gift-card-batches",
    section: "loyalty",
    path: "loyalty/gift-card-batches",
    labelKey: "navigation.loyaltyGiftCardBatches",
    descriptionKey: "features.loyaltyGiftCardBatches",
    icon: Layers,
    permission: LOY.cardBatch,
    element: <GiftCardBatchesPage />,
  },
];
