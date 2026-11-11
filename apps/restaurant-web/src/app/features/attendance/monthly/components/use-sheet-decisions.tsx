import {
  useState,
  type ReactNode,
} from "react";

import {
  Lock,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  InfoBanner,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useDecideSheet,
  type MonthlySheet,
} from "@onsetway/self-service";

import {
  useHrErrorToast,
} from "../../../hr/use-hr-error-toast";

import {
  RejectDialog,
} from "../../components/attendance-ui";

import {
  monthName,
} from "./month-name";

type Stage = "manager" | "hr" | "reject";

const ZERO_DAYS = "ZERO_WORKED_DAYS_REASON_REQUIRED";

const REASON_MIN = 3;

const REASON_MAX = 500;

/*
 * ==========================================
 * DECIDE ON ONE MONTHLY SHEET
 * ==========================================
 *
 * - Manager approve: "I checked my branch's
 *   month for this employee"
 *   (POST …/:id/manager-approve)
 * - HR approve: locks the month — nothing in
 *   it can change afterwards (POST …/:id/
 *   hr-approve)
 * - Send back: a reason the manager sees; the
 *   sheet is a draft again (POST …/:id/reject)
 *
 * A refusal (pending items, missing punches,
 * month not over…) keeps the dialog open with
 * the reason, and the sheet is reloaded so its
 * "Before approving" list is current.
 */
export function useSheetDecisions(onDecided?: () => void): {
  open: (sheet: MonthlySheet, stage: Stage) => void;
  dialogs: ReactNode;
} {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const showError =
    useHrErrorToast();

  const decide =
    useDecideSheet();

  const [
    current,
    setCurrent,
  ] =
    useState<{ sheet: MonthlySheet; stage: Stage } | null>(null);

  /*
   * P3 §5: a month with scheduled days but no
   * work, leave or absence needs a reason —
   * the server answers 422
   * ZERO_WORKED_DAYS_REASON_REQUIRED, we ask for
   * it and send again with { reason }.
   */
  const [
    reason,
    setReason,
  ] =
    useState<string | null>(null);

  const close = (open: boolean) => {
    if (!open) {
      setCurrent(null);
      setReason(null);
    }
  };

  const onError = (error: unknown) => {
    showError(error);
    onDecided?.();
  };

  const onApproveError = (error: unknown) => {
    if (toApiError(error).code === ZERO_DAYS && reason === null) {
      setReason("");

      return;
    }

    onError(error);
  };

  const trimmed =
    reason?.trim() ?? "";

  const dialogs = current && (
    current.stage === "reject" ? (
      <RejectDialog
        title={t("decide.rejectTitle", { name: current.sheet.employeeName })}
        description={t("decide.rejectDescription")}
        onReject={async (reason) => {
          await decide.mutateAsync({ id: current.sheet.id, action: "reject", reason });
          toast.success(t("decide.rejected"));
          setCurrent(null);
        }}
        onError={onError}
        onOpenChange={close}
      />
    ) : (
      <ConfirmDialog
        open
        onOpenChange={close}
        title={t(current.stage === "hr" ? "decide.hrTitle" : "decide.managerTitle", {
          name: current.sheet.employeeName,
          month: monthName(current.sheet.period),
        })}
        description={t(current.stage === "hr" ? "decide.hrDescription" : "decide.managerDescription")}
        cancelLabel={t("decide.cancel")}
        confirmLabel={t(current.stage === "hr" ? "decide.hrConfirm" : "decide.managerConfirm")}
        confirmVariant="primary"
        confirmDisabled={reason !== null && trimmed.length < REASON_MIN}
        onConfirm={async () => {
          await decide.mutateAsync({ id: current.sheet.id, action: current.stage === "hr" ? "hr" : "manager", reason: reason === null ? undefined : trimmed });
          toast.success(t(current.stage === "hr" ? "decide.hrDone" : "decide.managerDone", { name: current.sheet.employeeName }));
          setCurrent(null);
          setReason(null);
          onDecided?.();
        }}
        onConfirmError={onApproveError}
      >
        {reason !== null && (
          <>
            <InfoBanner
              tone="warning"
              title={t("decide.zeroDaysTitle")}
              description={t("decide.zeroDaysDescription")}
            />
            <FormField
              id="sheet-zero-reason"
              label={t("decide.zeroDaysReason")}
              required
            >
              <Textarea
                id="sheet-zero-reason"
                dir="auto"
                rows={3}
                maxLength={REASON_MAX}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </FormField>
          </>
        )}
        {current.stage === "hr" && (
          <InfoBanner
            tone="warning"
            icon={<Lock />}
            title={t("decide.lockTitle")}
            description={t("decide.lockDescription")}
          />
        )}
      </ConfirmDialog>
    )
  );

  return {
    open: (sheet, stage) => {
      setReason(null);
      setCurrent({ sheet, stage });
    },
    dialogs,
  };
}
