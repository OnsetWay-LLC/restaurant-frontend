import {
  HandCoins,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  InfoBanner,
} from "@onsetway/ui";

import {
  formatDays,
} from "@onsetway/self-service";

/*
 * ==========================================
 * APPROVE A LEAVE / SHORT LEAVE
 * ==========================================
 *
 * HR (first) or the branch manager (final).
 * Above the balance, the approver must agree
 * that the extra days come off the salary:
 * the body then carries
 * confirm_excess_deduction: true (else 422
 * EXCESS_CONFIRMATION_REQUIRED).
 */
export function ApproveLeaveDialog({
  name,
  stage,
  summary,
  excess,
  onApprove,
  onError,
  onOpenChange,
}: {
  name: string;
  stage: "hr" | "manager";
  summary: string;
  excess: number;
  onApprove: () => Promise<void>;
  onError: (error: unknown) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(`decide.${stage}Title`, { name })}
      description={summary}
      cancelLabel={t("decide.cancel")}
      confirmLabel={excess > 0 ? t("decide.approveWithDeduction") : t(`decide.${stage}Confirm`)}
      confirmVariant={excess > 0 ? "destructive" : "primary"}
      onConfirm={onApprove}
      onConfirmError={onError}
    >
      {excess > 0 && (
        <InfoBanner
          tone="warning"
          icon={<HandCoins />}
          title={t("decide.excessTitle", {
            count: excess,
            days: formatDays(excess, locale),
          })}
          description={t("decide.excessDescription")}
        />
      )}
      <p className="type-caption text-fg-muted">
        {t(`decide.${stage}Next`)}
      </p>
    </ConfirmDialog>
  );
}
