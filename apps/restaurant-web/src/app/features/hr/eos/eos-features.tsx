import {
  HandCoins,
} from "lucide-react";

import {
  PAY,
} from "@onsetway/self-service";

import type {
  FeatureDefinition,
} from "../../feature.types";

import {
  EosProvisionsPage,
} from "./EosProvisionsPage";

/*
 * Contract 2026-11 §H — monthly end-of-service
 * provision (view: hr.payroll.view; the run
 * button: hr.payroll.approve).
 */
export const EOS_PROVISION_FEATURES: FeatureDefinition[] = [
  {
    key: "hr-eos-provisions",
    section: "hr",
    path: "hr/eos-provisions",
    labelKey: "navigation.eosProvisions",
    descriptionKey: "features.eosProvisions",
    icon: HandCoins,
    permission: PAY.view,
    element: <EosProvisionsPage />,
  },
];
