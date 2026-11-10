import {
  CalendarHeart,
  Crown,
  EyeOff,
  History,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  Users,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../feature.types";

import {
  CRM,
} from "./crm-common";

import {
  CrmAuditPage,
} from "./CustomerAudit";

import {
  CrmSettingsPage,
} from "./CrmSettingsPage";

import {
  CustomerDetailPage,
} from "./CustomerDetailPage";

import {
  CustomersListPage,
} from "./CustomersListPage";

import {
  DsarDetailPage,
} from "./DsarDetailPage";

import {
  DsarPage,
} from "./DsarPage";

import {
  RetentionPage,
} from "./RetentionPage";

import {
  SegmentDetailPage,
} from "./SegmentDetailPage";

import {
  SegmentsPage,
} from "./SegmentsPage";

import {
  UpcomingOccasionsPage,
} from "./UpcomingOccasionsPage";

import {
  VipTiersPage,
} from "./VipTiersPage";

/*
 * ==========================================
 * CUSTOMERS (CRM C2 §1) — section "crm"
 * ==========================================
 *
 * Spread into RESTAURANT_FEATURES right after
 * the POS screens. Merge, health recalculation
 * and the profile tabs live inside these pages.
 */
export const CRM_FEATURES: readonly FeatureDefinition[] = [
  {
    key: "crm-customers",
    section: "crm",
    path: "crm/customers",
    labelKey: "navigation.crmCustomers",
    descriptionKey: "features.crmCustomers",
    icon: Users,
    permission: CRM.customerView,
    element: <CustomersListPage />,
  },
  {
    key: "crm-customer",
    section: "crm",
    path: "crm/customers/:id",
    labelKey: "navigation.crmCustomer",
    icon: UserRound,
    permission: CRM.customerView,
    hidden: true,
    parentKey: "crm-customers",
    element: <CustomerDetailPage />,
  },
  {
    key: "crm-occasions",
    section: "crm",
    path: "crm/occasions",
    labelKey: "navigation.crmOccasions",
    descriptionKey: "features.crmOccasions",
    icon: CalendarHeart,
    permission: CRM.occasionView,
    element: <UpcomingOccasionsPage />,
  },
  {
    key: "crm-segments",
    section: "crm",
    path: "crm/segments",
    labelKey: "navigation.crmSegments",
    descriptionKey: "features.crmSegments",
    icon: Layers,
    permission: CRM.segmentView,
    element: <SegmentsPage />,
  },
  {
    key: "crm-segment",
    section: "crm",
    path: "crm/segments/:id",
    labelKey: "navigation.crmSegment",
    icon: Layers,
    permission: CRM.segmentView,
    hidden: true,
    parentKey: "crm-segments",
    element: <SegmentDetailPage />,
  },
  {
    key: "crm-vip-tiers",
    section: "crm",
    path: "crm/vip-tiers",
    labelKey: "navigation.crmVipTiers",
    descriptionKey: "features.crmVipTiers",
    icon: Crown,
    permission: CRM.vipView,
    element: <VipTiersPage />,
  },
  {
    key: "crm-dsar",
    section: "crm",
    path: "crm/dsar",
    labelKey: "navigation.crmDsar",
    descriptionKey: "features.crmDsar",
    icon: ShieldCheck,
    permission: CRM.dsarView,
    element: <DsarPage />,
  },
  {
    key: "crm-dsar-detail",
    section: "crm",
    path: "crm/dsar/:id",
    labelKey: "navigation.crmDsarDetail",
    icon: ShieldCheck,
    permission: CRM.dsarView,
    hidden: true,
    parentKey: "crm-dsar",
    element: <DsarDetailPage />,
  },
  {
    key: "crm-retention",
    section: "crm",
    path: "crm/retention",
    labelKey: "navigation.crmRetention",
    descriptionKey: "features.crmRetention",
    icon: EyeOff,
    permission: CRM.privacyManage,
    element: <RetentionPage />,
  },
  {
    key: "crm-audit",
    section: "crm",
    path: "crm/audit",
    labelKey: "navigation.crmAudit",
    descriptionKey: "features.crmAudit",
    icon: History,
    permission: CRM.auditView,
    element: <CrmAuditPage />,
  },
  {
    key: "crm-settings",
    section: "crm",
    path: "crm/settings",
    labelKey: "navigation.crmSettings",
    descriptionKey: "features.crmSettings",
    icon: SlidersHorizontal,
    permission: CRM.settingsView,
    element: <CrmSettingsPage />,
  },
];
