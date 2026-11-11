import {
  useState,
  type ReactNode,
} from "react";

import {
  Calculator,
  Check,
  Lock,
  Send,
  Undo2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  formatPay,
  PAY,
  payMonth,
  runActions,
  useCalculateRun,
  usePayLocale,
  useRunAction,
  type PayrollRun,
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
  payrollProblem,
  type PayrollProblem,
} from "../payroll-problems";

import {
  ProblemSheet,
} from "./ProblemSheet";

type Open = "submit" | "approve" | "reject" | "cancel";

/*
 * ==========================================
 * A RUN'S BUTTONS AND THEIR DIALOGS
 * ==========================================
 *
 * - Draft: Calculate (any number of times —
 *   it rebuilds every line from the approved
 *   month), Submit for approval once
 *   calculated, Cancel
 * - Waiting for approval: Approve (posts:
 *   journal entry, installments paid,
 *   payslips out — final) or Send back with a
 *   reason — by someone else than who
 *   submitted; Cancel
 *
 * A refusal that names what's in the way
 * (unapproved sheets, a negative net,
 * missing settings) opens a sheet with it and
 * a link to fix it.
 */
export function useRunDecisions(): {
  actionsFor: (run: PayrollRun) => ReactNode;
  dialogs: ReactNode;
  ownSubmission: (run: PayrollRun) => boolean;
} {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const perms = {
    create: useCan(PAY.create),
    calculate: useCan(PAY.calculate),
    approve: useCan(PAY.approve),
    bankFile: useCan(PAY.bankFile),
  };

  const me =
    useMe();

  const showError =
    useHrErrorToast();

  const calculate =
    useCalculateRun();

  const act =
    useRunAction();

  const [
    open,
    setOpen,
  ] =
    useState<{ kind: Open; run: PayrollRun } | null>(null);

  const [
    problem,
    setProblem,
  ] =
    useState<{ problem: PayrollProblem; period: string } | null>(null);

  const fail = (run: PayrollRun) => (error: unknown) => {
    const found =
      payrollProblem(error, run.period);

    if (found) {
      setOpen(null);
      setProblem({ problem: found, period: run.period });

      return;
    }

    showError(error);
  };

  const onCalculate = async (run: PayrollRun) => {
    try {
      const result =
        await calculate.mutateAsync(run.id);

      if (result.skipped.length > 0) {
        toast.warning(t("decide.calculatedWithSkipped", { count: result.linesCalculated, skipped: result.skipped.length }));

        return;
      }

      toast.success(
        result.warnings.length > 0
          ? t("decide.calculatedWithWarnings", { count: result.linesCalculated, warnings: result.warnings.length })
          : t("decide.calculated", { count: result.linesCalculated }),
      );
    } catch (error) {
      fail(run)(error);
    }
  };

  const actionsFor = (run: PayrollRun) => {
    const can =
      runActions(run, perms, me.userId);

    return (
      <>
        {can.cancel && (
          <Button
            variant="ghost"
            onClick={() => setOpen({ kind: "cancel", run })}
          >
            {t("decide.cancel")}
          </Button>
        )}
        {can.reject && (
          <Button
            variant="outline"
            onClick={() => setOpen({ kind: "reject", run })}
          >
            <Undo2
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.reject")}
          </Button>
        )}
        {can.calculate && (
          <Button
            variant={run.calculatedAt ? "outline" : "primary"}
            isLoading={calculate.isPending}
            onClick={() => {
              void onCalculate(run);
            }}
          >
            <Calculator
              aria-hidden="true"
              className="size-4"
            />
            {t(run.calculatedAt ? "decide.recalculate" : "decide.calculate")}
          </Button>
        )}
        {can.submit && (
          <Button onClick={() => setOpen({ kind: "submit", run })}>
            <Send
              aria-hidden="true"
              className="size-4 rtl:-scale-x-100"
            />
            {t("decide.submit")}
          </Button>
        )}
        {can.approve && (
          <Button onClick={() => setOpen({ kind: "approve", run })}>
            <Check
              aria-hidden="true"
              className="size-4"
            />
            {t("decide.approve")}
          </Button>
        )}
      </>
    );
  };

  let dialogs: ReactNode = null;

  if (open) {
    const { run, kind } = open;
    const month = payMonth(run.period, locale);
    const close = (value: boolean) => {
      if (!value) setOpen(null);
    };

    if (kind === "reject") {
      dialogs = (
        <RejectDialog
          title={t("decide.rejectTitle", { month })}
          description={t("decide.rejectDescription")}
          onReject={async (reason) => {
            await act.mutateAsync({ id: run.id, action: "reject", reason });
            toast.success(t("decide.rejected", { month }));
            setOpen(null);
          }}
          onError={fail(run)}
          onOpenChange={close}
        />
      );
    } else {
      dialogs = (
        <ConfirmDialog
          open
          onOpenChange={close}
          title={t(`decide.${kind}Title`, { month })}
          description={t(`decide.${kind}Description`, { count: run.employeeCount, net: formatPay(run.totalNet, locale, run.currency) })}
          cancelLabel={t("decide.back")}
          confirmLabel={t(`decide.${kind}Confirm`)}
          confirmVariant={kind === "cancel" ? "destructive" : "primary"}
          onConfirm={async () => {
            await act.mutateAsync({ id: run.id, action: kind });
            toast.success(t(`decide.${kind}Done`, { month }));
            setOpen(null);
          }}
          onConfirmError={fail(run)}
        >
          {kind === "approve" && (
            <InfoBanner
              tone="warning"
              icon={<Lock />}
              title={t("decide.lockTitle")}
              description={t("decide.lockDescription")}
            />
          )}
        </ConfirmDialog>
      );
    }
  }

  return {
    actionsFor,
    dialogs: (
      <>
        {dialogs}
        {problem && (
          <ProblemSheet
            problem={problem.problem}
            period={problem.period}
            onOpenChange={(value) => {
              if (!value) setProblem(null);
            }}
          />
        )}
      </>
    ),
    ownSubmission: (run) => runActions(run, perms, me.userId).ownSubmission,
  };
}
