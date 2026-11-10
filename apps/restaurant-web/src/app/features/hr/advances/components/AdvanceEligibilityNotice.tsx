import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EligibilityNotice,
  type Advance,
} from "@onsetway/self-service";

/*
 * ==========================================
 * OUTSIDE THE ADVANCE POLICY (W3 §1)
 * ==========================================
 *
 * For the approver: a "warn" policy let the
 * request through although it's outside the
 * policy (amber), or someone with the right
 * overrode a "block" policy (blue, with their
 * reason). Nothing when it was eligible or not
 * checked.
 */
export function AdvanceEligibilityNotice({
  advance,
}: {
  advance: Pick<Advance, "eligibility">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const {
    eligibility,
  } =
    advance;

  if (eligibility.status === "not_eligible") {
    return (
      <EligibilityNotice
        tone="warning"
        title={t("eligibility.notEligibleTitle")}
        hint={t("eligibility.notEligibleHint")}
        reasons={eligibility.reasons}
      />
    );
  }

  if (eligibility.status === "overridden") {
    return (
      <EligibilityNotice
        tone="info"
        title={t("eligibility.overriddenTitle")}
        hint={eligibility.overrideReason ? t("eligibility.overriddenBecause", { reason: eligibility.overrideReason }) : undefined}
        reasons={eligibility.reasons}
      />
    );
  }

  return null;
}
