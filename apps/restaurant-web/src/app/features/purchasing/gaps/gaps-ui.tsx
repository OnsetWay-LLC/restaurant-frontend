import {
  Link,
} from "react-router-dom";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  blockedDeclaredDiff,
  futureReceiptDate,
  idempotencyState,
  missingWeights,
  postingError,
  rateMissing,
} from "../pur-gaps";

/*
 * ==========================================
 * PURCHASING — ERRORS THAT NEED MORE THAN A LINE
 * ==========================================
 *
 * ITEM_WEIGHT_MISSING → a link to the weights;
 * FX_RATE_MISSING → which currencies and day;
 * IDEMPOTENCY_IN_PROGRESS / _KEY_REUSED (Z2 §5)
 * → what to do. The rest: the shared toast.
 */
export function usePurErrorToast() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const fallback =
    useErrorToast();

  return (error: unknown) => {
    const weights = missingWeights(error);

    if (weights !== null) {
      toast.error(t("gaps.weights.missing", { count: weights }), {
        description: (
          <Link
            to="/purchasing/item-weights"
            className="text-brand-primary underline-offset-4 hover:underline"
          >
            {t("gaps.weights.open")}
          </Link>
        ),
        duration: 8_000,
      });

      return;
    }

    const rate = rateMissing(error);

    if (rate) {
      toast.error(t("gaps.fx.rateMissing", { from: rate.from, to: rate.to, date: rate.date ? formatDate(rate.date, i18n.resolvedLanguage ?? "en") : "—" }), {
        description: t("gaps.fx.rateMissingHint"),
      });

      return;
    }

    const future = futureReceiptDate(error);

    if (future) {
      const locale = i18n.resolvedLanguage ?? "en";

      toast.error(t("gaps.futureReceipt.title", { date: future.receiptDate ? formatDate(future.receiptDate, locale) : "—", today: future.today ? formatDate(future.today, locale) : "—" }), {
        description: (
          <Link
            to="/purchasing/settings"
            className="text-brand-primary underline-offset-4 hover:underline"
          >
            {t("gaps.futureReceipt.hint")}
          </Link>
        ),
        duration: 8_000,
      });

      return;
    }

    const declaredDiff = blockedDeclaredDiff(error);

    if (declaredDiff !== null) {
      toast.error(t("gaps.blockedDeclared.title"), { description: t("gaps.blockedDeclared.hint", { diff: `${declaredDiff > 0 ? "+" : ""}${declaredDiff}` }), duration: 8_000 });

      return;
    }

    const state = idempotencyState(error);

    if (state === "in_progress") {
      toast.warning(t("gaps.payments.inProgress"), { description: t("gaps.payments.inProgressHint") });

      return;
    }

    if (state === "reused") {
      toast.error(t("gaps.payments.reused"), {
        description: (
          <Link
            to="/purchasing/payments"
            className="text-brand-primary underline-offset-4 hover:underline"
          >
            {t("gaps.payments.checkList")}
          </Link>
        ),
        duration: 8_000,
      });

      return;
    }

    const posting = postingError(error);

    if (posting) {
      toast.error(t(posting.key, posting.values), { duration: 8_000 });

      return;
    }

    fallback(error);
  };
}
