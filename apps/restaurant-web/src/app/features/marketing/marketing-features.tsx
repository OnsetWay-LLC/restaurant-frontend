import {
  Ban,
  BellRing,
  FileText,
  Gift,
  MapPinned,
  Megaphone,
  MessageSquareText,
  Settings2,
  UsersRound,
  WalletCards,
  RadioTower,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
  Workflow,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  AutomationDetailPage,
} from "./AutomationDetailPage";

import {
  AutomationsPage,
} from "./AutomationsPage";

import {
  BudgetsPage,
} from "./BudgetsPage";

import {
  CampaignDetailPage,
} from "./CampaignDetailPage";

import {
  CampaignsPage,
} from "./CampaignsPage";

import {
  ConsentsPage,
} from "./ConsentsPage";

import {
  GEO,
} from "./geo-common";

import {
  GeoMessagingPage,
} from "./GeoMessagingPage";

import {
  GeoOffersPage,
} from "./GeoOffersPage";

import {
  GeoOverviewPage,
} from "./GeoOverviewPage";

import {
  GeoPassesPage,
} from "./GeoPassesPage";

import {
  GeoSettingsPage,
} from "./GeoSettingsPage";

import {
  GeoSubscribersPage,
} from "./GeoSubscribersPage";

import {
  GeoWalletPage,
} from "./GeoWalletPage";

import {
  MKT,
} from "./marketing-common";

import {
  MarketingSettingsPage,
} from "./MarketingSettingsPage";

import {
  ProvidersPage,
} from "./ProvidersPage";

import {
  RoiReportPage,
} from "./RoiReportPage";

import {
  SuppressionsPage,
} from "./SuppressionsPage";

import {
  TemplatesPage,
} from "./TemplatesPage";

/*
 * ==========================================
 * MARKETING & MESSAGING (MKT v1.0) — section "marketing"
 * ==========================================
 *
 * Campaigns, templates, automations, consent,
 * do-not-contact list, budgets, ROI, providers
 * and settings. The guest unsubscribe page lives
 * in apps/customer (/unsubscribe/:token).
 */
export const MARKETING_FEATURES: readonly FeatureDefinition[] = [
  {
    key: "mkt-campaigns",
    section: "marketing",
    path: "marketing/campaigns",
    labelKey: "navigation.mktCampaigns",
    descriptionKey: "features.mktCampaigns",
    icon: Megaphone,
    permission: MKT.campaignView,
    element: <CampaignsPage />,
  },
  {
    key: "mkt-campaign",
    section: "marketing",
    path: "marketing/campaigns/:id",
    labelKey: "navigation.mktCampaign",
    icon: Megaphone,
    permission: MKT.campaignView,
    hidden: true,
    parentKey: "mkt-campaigns",
    element: <CampaignDetailPage />,
  },
  {
    key: "mkt-templates",
    section: "marketing",
    path: "marketing/templates",
    labelKey: "navigation.mktTemplates",
    descriptionKey: "features.mktTemplates",
    icon: FileText,
    permission: MKT.templateView,
    element: <TemplatesPage />,
  },
  {
    key: "mkt-automations",
    section: "marketing",
    path: "marketing/automations",
    labelKey: "navigation.mktAutomations",
    descriptionKey: "features.mktAutomations",
    icon: Workflow,
    permission: MKT.automationView,
    element: <AutomationsPage />,
  },
  {
    key: "mkt-automation",
    section: "marketing",
    path: "marketing/automations/:id",
    labelKey: "navigation.mktAutomation",
    icon: Workflow,
    permission: MKT.automationView,
    hidden: true,
    parentKey: "mkt-automations",
    element: <AutomationDetailPage />,
  },
  {
    key: "mkt-consents",
    section: "marketing",
    path: "marketing/consents",
    labelKey: "navigation.mktConsents",
    descriptionKey: "features.mktConsents",
    icon: BellRing,
    permission: MKT.consentView,
    element: <ConsentsPage />,
  },
  {
    key: "mkt-suppressions",
    section: "marketing",
    path: "marketing/suppressions",
    labelKey: "navigation.mktSuppressions",
    descriptionKey: "features.mktSuppressions",
    icon: Ban,
    permission: MKT.suppressionView,
    element: <SuppressionsPage />,
  },
  {
    key: "mkt-budgets",
    section: "marketing",
    path: "marketing/budgets",
    labelKey: "navigation.mktBudgets",
    descriptionKey: "features.mktBudgets",
    icon: Wallet,
    permission: MKT.budgetManage,
    element: <BudgetsPage />,
  },
  {
    key: "mkt-roi",
    section: "marketing",
    path: "marketing/roi",
    labelKey: "navigation.mktRoi",
    descriptionKey: "features.mktRoi",
    icon: TrendingUp,
    permission: MKT.analyticsMargin,
    element: <RoiReportPage />,
  },
  {
    key: "mkt-providers",
    section: "marketing",
    path: "marketing/providers",
    labelKey: "navigation.mktProviders",
    descriptionKey: "features.mktProviders",
    icon: RadioTower,
    permission: MKT.providerManage,
    element: <ProvidersPage />,
  },
  {
    key: "mkt-settings",
    section: "marketing",
    path: "marketing/settings",
    labelKey: "navigation.mktSettings",
    descriptionKey: "features.mktSettings",
    icon: SlidersHorizontal,
    permission: MKT.settingsView,
    element: <MarketingSettingsPage />,
  },

  // Geo marketing (N2_GEO_MKT + G1): QR consent, wallet passes, location ping.
  {
    key: "geo-overview",
    section: "marketing",
    path: "marketing/geo",
    labelKey: "navigation.geoOverview",
    descriptionKey: "features.geoOverview",
    icon: MapPinned,
    permission: GEO.view,
    element: <GeoOverviewPage />,
  },
  {
    key: "geo-offers",
    section: "marketing",
    path: "marketing/geo/offers",
    labelKey: "navigation.geoOffers",
    descriptionKey: "features.geoOffers",
    icon: Gift,
    permission: GEO.view,
    element: <GeoOffersPage />,
  },
  {
    key: "geo-subscribers",
    section: "marketing",
    path: "marketing/geo/subscribers",
    labelKey: "navigation.geoSubscribers",
    descriptionKey: "features.geoSubscribers",
    icon: UsersRound,
    permission: GEO.subscribers,
    element: <GeoSubscribersPage />,
  },
  {
    key: "geo-wallet",
    section: "marketing",
    path: "marketing/geo/wallet",
    labelKey: "navigation.geoWallet",
    descriptionKey: "features.geoWallet",
    icon: WalletCards,
    permission: GEO.view,
    element: <GeoWalletPage />,
  },
  {
    key: "geo-passes",
    section: "marketing",
    path: "marketing/geo/passes",
    labelKey: "navigation.geoPasses",
    descriptionKey: "features.geoPasses",
    icon: WalletCards,
    permission: GEO.passes,
    element: <GeoPassesPage />,
  },
  {
    key: "geo-messaging",
    section: "marketing",
    path: "marketing/geo/messaging",
    labelKey: "navigation.geoMessaging",
    descriptionKey: "features.geoMessaging",
    icon: MessageSquareText,
    permission: GEO.providerManage,
    element: <GeoMessagingPage />,
  },
  {
    key: "geo-settings",
    section: "marketing",
    path: "marketing/geo/settings",
    labelKey: "navigation.geoSettings",
    descriptionKey: "features.geoSettings",
    icon: Settings2,
    permission: GEO.view,
    element: <GeoSettingsPage />,
  },
];
