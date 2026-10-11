import {
  useState,
  type ReactNode,
} from "react";

import {
  Lock,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  InfoBanner,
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

  const close = (open: boolean) => {
    if (!open) setCurrent(null);
  };

  const onError = (error: unknown) => {
    showError(error);
    onDecided?.();
  };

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
        onConfirm={async () => {
          await decide.mutateAsync({ id: current.sheet.id, action: current.stage === "hr" ? "hr" : "manager" });
          toast.success(t(current.stage === "hr" ? "decide.hrDone" : "decide.managerDone", { name: current.sheet.employeeName }));
          setCurrent(null);
          onDecided?.();
        }}
        onConfirmError={onError}
      >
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
    open: (sheet, stage) => setCurrent({ sheet, stage }),
    dialogs,
  };
}
