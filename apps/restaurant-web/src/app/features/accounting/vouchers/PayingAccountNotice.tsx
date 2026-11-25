import {
  BookX,
  Lock,
  RefreshCw,
  TriangleAlert,
  Wallet,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
} from "@onsetway/ui";

import {
  accountHintKey,
  type CashListProblem,
  type MoneyDirection,
} from "./method-accounts";

/*
 * Why the "pay from" list is empty, in plain
 * words (2026-11-23 testing note: «no cash or
 * bank accounts» showed even when the real
 * reason was a branch whose books aren't set
 * up).
 */
export function PayingAccountNotice({
  problem,
  method,
  direction,
  onRetry,
}: {
  problem: CashListProblem;
  method: string | null | undefined;
  direction: MoneyDirection;
  onRetry?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  if (!problem || problem === "loading") {
    return null;
  }

  if (problem === "noneForMethod") {
    return (
      <InfoBanner
        tone="warning"
        icon={<Wallet />}
        title={t("vouchers.payFrom.noneForMethod", { method: t(`vouchers.methods.${method ?? "cash"}`) })}
        description={t(`vouchers.payFrom.noneForMethodHint.${accountHintKey(method, direction)}`)}
      />
    );
  }

  const icon =
    problem === "noBook" ? <BookX /> : problem === "noAccess" ? <Lock /> : problem === "error" ? <TriangleAlert /> : <Wallet />;

  return (
    <InfoBanner
      tone={problem === "error" ? "danger" : "warning"}
      icon={icon}
      title={t(`vouchers.payFrom.problems.${problem}.title`)}
      description={t(`vouchers.payFrom.problems.${problem}.description`)}
      action={
        problem === "error" && onRetry ? (
          <Button
            size="sm"
            variant="outline"
            onClick={onRetry}
          >
            <RefreshCw
              aria-hidden="true"
              className="size-4"
            />
            {t("vouchers.payFrom.retry")}
          </Button>
        ) : undefined
      }
    />
  );
}
