import {
  Clock3,
  Globe,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
} from "@onsetway/ui";

import type {
  LineFx,
} from "../accounting.types";

import {
  fxLineAmount,
} from "./fx-logic";

/*
 * ACC-FX §3: under a converted amount — what
 * it was and at what rate ("53.70 SAR ×
 * 0.18906665"), marked when the rate was an
 * older one.
 */
export function FxLineNote({
  fx,
  side,
}: {
  fx: LineFx | null;
  side: "debit" | "credit";
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  if (!fx) {
    return null;
  }

  const original =
    side === "debit" ? fx.originalDebit : fx.originalCredit;

  if (!Number(original)) {
    return null;
  }

  return (
    <span className="block type-caption font-normal text-fg-muted">
      <bdi dir="ltr">{fxLineAmount(original, fx.currency, fx.rate, i18n.resolvedLanguage ?? "en")}</bdi>
      {fx.isStale && <span className="ms-1 text-warning">· {t("fx.badges.stale")}</span>}
    </span>
  );
}

/*
 * On an entry: "Foreign currency" and, when
 * a day had no rate, "Older rate".
 */
export function FxEntryBadges({
  hasFx,
  isStale,
}: {
  hasFx: boolean;
  isStale: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  if (!hasFx) {
    return null;
  }

  return (
    <>
      <Badge variant="info">
        <Globe
          aria-hidden="true"
          className="size-3"
        />
        {t("fx.badges.foreign")}
      </Badge>
      {isStale && (
        <Badge variant="warning">
          <Clock3
            aria-hidden="true"
            className="size-3"
          />
          {t("fx.badges.stale")}
        </Badge>
      )}
    </>
  );
}
