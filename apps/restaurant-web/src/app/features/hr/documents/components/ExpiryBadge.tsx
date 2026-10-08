import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  expiryTone,
} from "../document-logic";

import type {
  ExpiryStatus,
} from "../documents.types";

/*
 * Valid · Expires in 20 days · Expires in 3
 * days · Expired 5 days ago. Nothing when the
 * document has no expiry date.
 */
export function ExpiryBadge({
  status,
  days,
}: {
  status: ExpiryStatus | null;
  days: number | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const tone =
    expiryTone(status);

  if (!tone || !status) {
    return null;
  }

  const count =
    Math.abs(days ?? 0);

  return (
    <StatusBadge status={tone}>
      {status === "valid"
        ? t("documents.expiry.valid")
        : status === "expired"
          ? count === 0
            ? t("documents.expiry.expiredToday")
            : t("documents.expiry.expiredAgo", {
                count,
              })
          : count === 0
            ? t("documents.expiry.today")
            : t("documents.expiry.inDays", {
                count,
              })}
    </StatusBadge>
  );
}
