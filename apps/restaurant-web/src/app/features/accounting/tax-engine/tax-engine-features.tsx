import {
  FileCog,
  Globe2,
  Lock,
  PackageSearch,
  ReceiptText,
  Scale,
  Tags,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../../feature.types";

import {
  TAXE,
} from "./tax-engine.api";

import {
  OutputTaxLedgerPage,
} from "./OutputTaxLedgerPage";

import {
  TaxAdjustmentsPage,
} from "./TaxAdjustmentsPage";

import {
  TaxCustomsPage,
} from "./TaxCustomsPage";

import {
  TaxLocksPage,
} from "./TaxLocksPage";

import {
  TaxRegimesPage,
} from "./TaxRegimesPage";

import {
  TaxReturnSetupPage,
} from "./TaxReturnSetupPage";

import {
  TaxTemplateDetailPage,
} from "./TaxTemplateDetailPage";

import {
  TaxTemplatesPage,
} from "./TaxTemplatesPage";

/*
 * ==========================================
 * TAX ENGINE — SCREENS (ACC Output Tax + T2)
 * ==========================================
 *
 * Head office accounting (tenantOnly): T2 §1
 * — template / set-up / lock changes need a
 * role over the whole restaurant (403
 * SCOPE_OUT_OF_BOUNDS otherwise).
 */
export const TAX_ENGINE_FEATURES: FeatureDefinition[] = [
  { key: "output-tax-ledger", section: "accounting", path: "accounting/output-tax", labelKey: "navigation.outputTaxLedger", descriptionKey: "features.outputTaxLedger", icon: ReceiptText, permission: TAXE.ledgerView, element: <OutputTaxLedgerPage /> },
  { key: "tax-templates", section: "accounting", tenantOnly: true, path: "accounting/tax-templates", labelKey: "navigation.taxTemplates", descriptionKey: "features.taxTemplates", icon: FileCog, permission: TAXE.templateView, element: <TaxTemplatesPage /> },
  { key: "tax-template", section: "accounting", tenantOnly: true, path: "accounting/tax-templates/:id", labelKey: "navigation.taxTemplate", icon: FileCog, permission: TAXE.templateView, hidden: true, parentKey: "tax-templates", element: <TaxTemplateDetailPage /> },
  { key: "tax-regimes", section: "accounting", tenantOnly: true, path: "accounting/tax-regimes", labelKey: "navigation.taxRegimes", descriptionKey: "features.taxRegimes", icon: Globe2, permission: TAXE.templateView, element: <TaxRegimesPage /> },
  { key: "tax-adjustments", section: "accounting", path: "accounting/tax-adjustments", labelKey: "navigation.taxAdjustments", descriptionKey: "features.taxAdjustments", icon: Scale, permission: TAXE.ledgerView, element: <TaxAdjustmentsPage /> },
  { key: "tax-customs", section: "accounting", path: "accounting/tax-customs", labelKey: "navigation.taxCustoms", descriptionKey: "features.taxCustoms", icon: PackageSearch, permission: TAXE.customsView, element: <TaxCustomsPage /> },
  { key: "tax-return-setup", section: "accounting", tenantOnly: true, path: "accounting/tax-return-setup", labelKey: "navigation.taxReturnSetup", descriptionKey: "features.taxReturnSetup", icon: Tags, permission: TAXE.ledgerView, element: <TaxReturnSetupPage /> },
  { key: "tax-locks", section: "accounting", path: "accounting/tax-locks", labelKey: "navigation.taxLocks", descriptionKey: "features.taxLocks", icon: Lock, permission: TAXE.ledgerView, element: <TaxLocksPage /> },
];
