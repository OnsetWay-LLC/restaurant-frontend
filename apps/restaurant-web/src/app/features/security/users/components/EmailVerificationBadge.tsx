import {
  MailCheck,
  MailWarning,
} from "lucide-react";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
} from "@onsetway/ui";

/*
 * ==========================================
 * EMAIL VERIFICATION BADGE (v1.3 §1.2)
 * ==========================================
 *
 * ✅ Verified (date in the tooltip) or
 * ⏳ Pending verification. Lists only show
 * the pending one (verified is the normal
 * case, no need for noise).
 */
export function EmailVerificationBadge({
  verified,
  verifiedAt,
  showVerified = true,
}: {
  verified: boolean;
  verifiedAt?: string | null;
  showVerified?: boolean;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/users",
    );

  if (verified) {
    if (!showVerified) {
      return null;
    }

    return (
      <Badge
        variant="success"
        title={
          verifiedAt
            ? formatDateTime(
                verifiedAt,
                i18n.resolvedLanguage ?? "en",
              )
            : undefined
        }
      >
        <MailCheck
          aria-hidden="true"
          className="size-3.5"
        />
        {t("verification.verified")}
      </Badge>
    );
  }

  return (
    <Badge variant="warning">
      <MailWarning
        aria-hidden="true"
        className="size-3.5"
      />
      {t("verification.pending")}
    </Badge>
  );
}
