import {
  FileStack,
  Globe2,
} from "lucide-react";

import type {
  FeatureDefinition,
} from "../../feature.types";

import {
  EIN_DOC,
} from "./ein-documents";

import {
  EinCountriesPage,
} from "./EinCountriesPage";

import {
  EinCountryPage,
} from "./EinCountryPage";

import {
  EinDocumentDetailPage,
} from "./EinDocumentDetailPage";

import {
  EinDocumentsPage,
} from "./EinDocumentsPage";

/*
 * ==========================================
 * E-INVOICING — SCREENS (EIN v1.0)
 * ==========================================
 *
 * Documents sent to the tax authority (scoped
 * to the user's branches by the server), and
 * the per-country set-up (head office).
 */
export const EIN_FEATURES: FeatureDefinition[] = [
  {
    key: "einvoicing-documents",
    section: "tax",
    path: "tax/einvoicing/documents",
    labelKey: "navigation.einvoicingDocuments",
    descriptionKey: "features.einvoicingDocuments",
    icon: FileStack,
    permission: EIN_DOC.view,
    element: <EinDocumentsPage />,
  },
  {
    key: "einvoicing-document",
    section: "tax",
    path: "tax/einvoicing/documents/:documentId",
    labelKey: "navigation.einvoicingDocument",
    icon: FileStack,
    permission: EIN_DOC.view,
    hidden: true,
    parentKey: "einvoicing-documents",
    element: <EinDocumentDetailPage />,
  },
  {
    key: "einvoicing-countries",
    section: "tax",
    tenantOnly: true,
    path: "tax/einvoicing/countries",
    labelKey: "navigation.einvoicingCountries",
    descriptionKey: "features.einvoicingCountries",
    icon: Globe2,
    permission: EIN_DOC.settingsView,
    element: <EinCountriesPage />,
  },
  {
    key: "einvoicing-country",
    section: "tax",
    tenantOnly: true,
    path: "tax/einvoicing/countries/:countryCode",
    labelKey: "navigation.einvoicingCountry",
    icon: Globe2,
    permission: EIN_DOC.settingsView,
    hidden: true,
    parentKey: "einvoicing-countries",
    element: <EinCountryPage />,
  },
];
