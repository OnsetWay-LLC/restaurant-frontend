import {
  useState,
  type ReactNode,
} from "react";

import {
  Check,
  X,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  toast,
} from "@onsetway/ui";

import {
  DISC,
  DisciplineValue,
  disciplineActions,
  periodText,
  useCancelDiscipline,
  useDecideDiscipline,
  type Discipline,
} from "@onsetway/self-service";

import {
  RejectDialog,
} from "../../../attendance/components/attendance-ui";

import {
  useMe,
} from "../../../attendance/decisions/use-my-employee";

import {
  useHrErrorToast,
} from "../../use-hr-error-toast";

/*
 * ==========================================
 * DECIDE ON A PENALTY / INCENTIVE
 * ==========================================
 *
 * The buttons of one row and their dialogs,
 * shared by the list and the employee file:
 *
 * - Approve (hr.disciplinary_action.approve):
 *   confirm what goes on which payroll month
 * - Reject: a reason the employee will see
 * - Withdraw (…create): while still waiting
 *
 * POST /hr/disciplinary-actions/:id/decision
 * and …/:id/cancel. Not on your own record.
 */
export function useDisciplineDecisions(): {
  actionsFor: (row: Discipline) => ReactNode;
  dialogs: ReactNode;
} {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const perms = {
    approve: useCan(DISC.approve),
    create: useCan(DISC.create),
  };

  const me =
    useMe();

  const showError =
    useHrErrorToast();

  const decide =
    useDecideDiscipline();

  /*
   * P3 §5: whoever wrote the action can't
   * approve it (403 SELF_APPROVAL_NOT_ALLOWED);
   * rejecting is allowed.
   */
  const approveError = (error: unknown) => {
    if (toApiError(error).code === "SELF_APPROVAL_NOT_ALLOWED") {
      toast.error(t("decide.selfApproval"));

      return;
    }

    showError(error);
  };

  const cancel =
    useCancelDiscipline();

  const [
    approving,
    setApproving,
  ] =
    useState<Discipline | null>(null);

  const [
    rejecting,
    setRejecting,
  ] =
    useState<Discipline | null>(null);

  const [
    withdrawing,
    setWithdrawing,
  ] =
    useState<Discipline | null>(null);

  const summaryOf = (row: Discipline) =>
    t("decide.summary", {
      what: t(`categories.${row.category}`),
      month: periodText(row.period, locale),
    });

  const actionsFor = (row: Discipline) => {
    const can =
      disciplineActions(row, perms, me.employeeId);

    if (!can.decide && !can.cancel) return null;

    return (
      <>
        {can.cancel && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setWithdrawing(row)}
          >
            {t("decide.withdraw")}
          </Button>
        )}
        {can.decide && (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setRejecting(row)}
            >
              <X
                aria-hidden="true"
                className="size-4"
              />
              {t("decide.reject")}
            </Button>
            <Button
              size="sm"
              onClick={() => setApproving(row)}
            >
              <Check
                aria-hidden="true"
                className="size-4"
              />
              {t("decide.approve")}
            </Button>
          </>
        )}
      </>
    );
  };

  const dialogs = (
    <>
      {approving && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setApproving(null);
          }}
          title={t("decide.approveTitle", { name: approving.employeeName })}
          description={summaryOf(approving)}
          cancelLabel={t("decide.cancel")}
          confirmLabel={t("decide.approve")}
          confirmVariant="primary"
          onConfirm={async () => {
            await decide.mutateAsync({ id: approving.id, body: { decision: "approve" } });
            toast.success(t("decide.approved", { name: approving.employeeName }));
            setApproving(null);
          }}
          onConfirmError={approveError}
        >
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface-muted px-3 py-2">
            <span className="type-body-sm font-medium text-fg">{t(`categories.${approving.category}`)}</span>
            <DisciplineValue row={approving} />
          </div>
          <p className="type-caption text-fg-muted">{t("decide.approveNote")}</p>
        </ConfirmDialog>
      )}

      {rejecting && (
        <RejectDialog
          title={t("decide.rejectTitle", { name: rejecting.employeeName })}
          description={summaryOf(rejecting)}
          onReject={async (reason) => {
            await decide.mutateAsync({ id: rejecting.id, body: { decision: "reject", reason } });
            toast.success(t("decide.rejected"));
            setRejecting(null);
          }}
          onError={showError}
          onOpenChange={(open) => {
            if (!open) setRejecting(null);
          }}
        />
      )}

      {withdrawing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setWithdrawing(null);
          }}
          title={t("decide.withdrawTitle", { name: withdrawing.employeeName })}
          description={t("decide.withdrawDescription")}
          cancelLabel={t("decide.keep")}
          confirmLabel={t("decide.withdraw")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await cancel.mutateAsync(withdrawing.id);
            toast.success(t("decide.withdrawn"));
            setWithdrawing(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );

  return {
    actionsFor,
    dialogs,
  };
}
