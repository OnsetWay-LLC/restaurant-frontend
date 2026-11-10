import {
  useState,
  type ReactNode,
} from "react";

import {
  Banknote,
  CalendarCog,
  Check,
  HandCoins,
  X,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  ADV,
  advanceActions,
  formatAdvanceAmount,
  useDecideAdvance,
  type Advance,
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

import {
  HrApproveSheet,
} from "./HrApproveSheet";

import {
  DisburseSheet,
  RepaymentSheet,
} from "./PaymentSheets";

import {
  RescheduleSheet,
} from "./PlanChangeSheets";

import {
  canReschedule,
} from "../advance-admin-logic";

type Open =
  | { kind: "manager"; advance: Advance }
  | { kind: "hr"; advance: Advance }
  | { kind: "reject"; advance: Advance }
  | { kind: "cancel"; advance: Advance }
  | { kind: "disburse"; advance: Advance }
  | { kind: "repay"; advance: Advance }
  | { kind: "reschedule"; advance: Advance };

/*
 * ==========================================
 * DECIDE ON AN ADVANCE
 * ==========================================
 *
 * The buttons an advance shows for its status
 * and your permissions, and their dialogs —
 * shared by the list, the advance page and
 * the employee file:
 *
 * - Waiting for the manager → approve (with
 *   a note) / reject
 * - Waiting for HR → approve with the
 *   repayment plan / reject
 * - Approved → pay out (accountant) / cancel
 *   (HR)
 * - Paid out → record a cash repayment;
 *   change the plan for what's left (W3 §4)
 *
 * Not on your own advance.
 */
export function useAdvanceDecisions(): {
  actionsFor: (advance: Advance, size?: "sm" | "md") => ReactNode;
  dialogs: ReactNode;
  openReschedule: (advance: Advance) => void;
  isOwn: (advance: Advance) => boolean;
} {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const perms = {
    managerApprove: useCan(ADV.managerApprove),
    hrApprove: useCan(ADV.hrApprove),
    disburse: useCan(ADV.disburse),
    repay: useCan(ADV.repay),
  };

  const planPerms = {
    planAmend: useCan(ADV.planAmend),
    installmentDefer: useCan(ADV.installmentDefer),
  };

  const me =
    useMe();

  const isOwn = (advance: Advance) =>
    Boolean(me.employeeId) && me.employeeId === advance.employeeId;

  const showError =
    useHrErrorToast();

  const decide =
    useDecideAdvance();

  const [
    open,
    setOpen,
  ] =
    useState<Open | null>(null);

  const [
    note,
    setNote,
  ] =
    useState("");

  const close = (value: boolean) => {
    if (!value) {
      setOpen(null);
      setNote("");
    }
  };

  const actionsFor = (advance: Advance, size: "sm" | "md" = "sm") => {
    const can = {
      ...advanceActions(advance, perms, isOwn(advance)),
      reschedule: canReschedule(advance, planPerms, isOwn(advance)),
    };

    if (!Object.values(can).some(Boolean)) return null;

    return (
      <>
        {can.cancel && (
          <Button
            size={size}
            variant="ghost"
            onClick={() => setOpen({ kind: "cancel", advance })}
          >
            {t("decide.cancel")}
          </Button>
        )}
        {can.reject && (
          <Button
            size={size}
            variant="outline"
            onClick={() => setOpen({ kind: "reject", advance })}
          >
            <X
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.reject")}
          </Button>
        )}
        {can.managerApprove && (
          <Button
            size={size}
            onClick={() => setOpen({ kind: "manager", advance })}
          >
            <Check
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.managerApprove")}
          </Button>
        )}
        {can.hrApprove && (
          <Button
            size={size}
            onClick={() => setOpen({ kind: "hr", advance })}
          >
            <Check
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.hrApprove")}
          </Button>
        )}
        {can.disburse && (
          <Button
            size={size}
            onClick={() => setOpen({ kind: "disburse", advance })}
          >
            <Banknote
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.disburse")}
          </Button>
        )}
        {can.reschedule && (
          <Button
            size={size}
            variant="outline"
            onClick={() => setOpen({ kind: "reschedule", advance })}
          >
            <CalendarCog
              aria-hidden="true"
              className="size-4"
            />
            {t("reschedule.open")}
          </Button>
        )}
        {can.repay && (
          <Button
            size={size}
            variant="outline"
            onClick={() => setOpen({ kind: "repay", advance })}
          >
            <HandCoins
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.repay")}
          </Button>
        )}
      </>
    );
  };

  let dialogs: ReactNode = null;

  if (open?.kind === "manager") {
    const { advance } = open;

    dialogs = (
      <ConfirmDialog
        open
        onOpenChange={close}
        title={t("decide.managerTitle", { number: advance.number })}
        description={t("decide.managerDescription", {
          name: advance.employeeName,
          amount: formatAdvanceAmount(advance.amount, locale),
        })}
        cancelLabel={t("decide.back")}
        confirmLabel={t("decide.managerApprove")}
        confirmVariant="primary"
        onConfirm={async () => {
          await decide.mutateAsync({ id: advance.id, action: "manager", note: note.trim() || undefined });
          toast.success(t("decide.managerDone", { number: advance.number }));
          close(false);
        }}
        onConfirmError={showError}
      >
        <FormField
          id="advance-manager-note"
          label={t("decide.note")}
        >
          <Textarea
            id="advance-manager-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </FormField>
      </ConfirmDialog>
    );
  }

  if (open?.kind === "reject") {
    const { advance } = open;

    dialogs = (
      <RejectDialog
        title={t("decide.rejectTitle", { number: advance.number })}
        description={t("decide.rejectDescription", { name: advance.employeeName })}
        onReject={async (reason) => {
          await decide.mutateAsync({ id: advance.id, action: "reject", reason });
          toast.success(t("decide.rejected"));
          close(false);
        }}
        onError={showError}
        onOpenChange={close}
      />
    );
  }

  if (open?.kind === "cancel") {
    const { advance } = open;

    dialogs = (
      <ConfirmDialog
        open
        onOpenChange={close}
        title={t("decide.cancelTitle", { number: advance.number })}
        description={t("decide.cancelDescription")}
        cancelLabel={t("decide.back")}
        confirmLabel={t("decide.cancel")}
        confirmVariant="destructive"
        onConfirm={async () => {
          await decide.mutateAsync({ id: advance.id, action: "cancel" });
          toast.success(t("decide.cancelled"));
          close(false);
        }}
        onConfirmError={showError}
      />
    );
  }

  if (open?.kind === "hr") {
    dialogs = (
      <HrApproveSheet
        advance={open.advance}
        onOpenChange={close}
      />
    );
  }

  if (open?.kind === "disburse") {
    dialogs = (
      <DisburseSheet
        advance={open.advance}
        onOpenChange={close}
      />
    );
  }

  if (open?.kind === "repay") {
    dialogs = (
      <RepaymentSheet
        advance={open.advance}
        onOpenChange={close}
      />
    );
  }

  if (open?.kind === "reschedule") {
    dialogs = (
      <RescheduleSheet
        advance={open.advance}
        onOpenChange={close}
      />
    );
  }

  return {
    actionsFor,
    dialogs,
    openReschedule: (advance: Advance) => setOpen({ kind: "reschedule", advance }),
    isOwn,
  };
}
