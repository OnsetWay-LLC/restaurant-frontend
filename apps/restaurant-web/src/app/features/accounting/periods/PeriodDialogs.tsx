import {
  useState,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  formatMonth,
} from "../../../lib/calendar-day";

import {
  useClosePeriod,
  useReopenPeriod,
} from "../accounting.queries";

import type {
  Period,
} from "../accounting.types";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

interface OpenBranch {
  branch_id?: string;
  branch_name?: string | null;
  name?: string | null;
  status?: string | null;
}

interface PendingEntry {
  id: string;
  entry_number: string;
  status: string;
  entry_date: string;
}

/*
 * ==========================================
 * CLOSE A PERIOD (§6.3)
 * ==========================================
 *
 * POST /accounting/periods/:id/actions/close
 * (acc.period.update). Not before the month
 * ends (PERIOD_NOT_ENDED). When drafts or
 * entries waiting for approval are still in
 * it, the server lists them
 * (PERIOD_HAS_PENDING_ENTRIES) — shown here
 * as links to finish them first.
 */
export function ClosePeriodDialog({
  period,
  locale,
  onOpenChange,
}: {
  period: Period;
  locale: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const close =
    useClosePeriod();

  const showError =
    useAccountingErrorToast();

  const [
    pending,
    setPending,
  ] =
    useState<PendingEntry[]>([]);

  /*
   * Z2 §4 (BREAKING): the company period only
   * closes after every branch is closed —
   * 409 PERIOD_BRANCHES_NOT_CLOSED lists them.
   */
  const [
    openBranches,
    setOpenBranches,
  ] =
    useState<OpenBranch[]>([]);

  const month =
    formatMonth(
      period.startDate,
      locale,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("periods.close.title", {
        month,
      })}
      description={t(
        "periods.close.description",
        {
          date: formatDay(
            period.editableUntil,
            locale,
          ),
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "periods.close.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      onConfirm={async () => {
        setPending([]);
        setOpenBranches([]);
        await close.mutateAsync(
          period.id,
        );

        toast.success(
          t("periods.close.success", {
            month,
          }),
        );
      }}
      onConfirmError={(error) => {
        const apiError =
          toApiError(error);

        if (
          apiError.code ===
            "PERIOD_HAS_PENDING_ENTRIES" &&
          Array.isArray(
            apiError.data.entries,
          )
        ) {
          setPending(
            apiError.data
              .entries as PendingEntry[],
          );

          return;
        }

        if (
          apiError.code ===
            "PERIOD_BRANCHES_NOT_CLOSED"
        ) {
          const rows =
            apiError.data.branches;

          setOpenBranches(
            Array.isArray(rows)
              ? (rows as OpenBranch[])
              : [{}],
          );

          return;
        }

        showError(error);
      }}
    >
      {openBranches.length > 0 && (
        <div className="space-y-2 rounded-input border border-warning/30 bg-warning/10 p-3">
          <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
            <TriangleAlert
              aria-hidden="true"
              className="size-4 text-warning"
            />
            {t("branchClose.openBranches")}
          </p>
          <ul className="list-disc space-y-1 ps-5 type-body-sm text-fg">
            {openBranches
              .map((row) => row.branch_name ?? row.name)
              .filter((name): name is string => Boolean(name))
              .map((name) => (
                <li key={name}>{name}</li>
              ))}
          </ul>
          <Link
            to="/accounting/branch-close"
            className="type-body-sm text-brand-primary underline-offset-4 hover:underline"
          >
            {t("branchClose.goTo")}
          </Link>
        </div>
      )}
      {pending.length > 0 && (
        <div className="space-y-2 rounded-input border border-warning/30 bg-warning/10 p-3">
          <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
            <TriangleAlert
              aria-hidden="true"
              className="size-4 text-warning"
            />
            {t("periods.close.pending", {
              count: pending.length,
            })}
          </p>
          <ul className="space-y-1">
            {pending.map(
              (entry) => (
                <li key={entry.id}>
                  <Link
                    to={`/accounting/journal-entries/${entry.id}`}
                    className="type-body-sm text-brand-primary underline-offset-4 hover:underline"
                  >
                    <span dir="ltr">
                      {entry.entry_number}
                    </span>
                    {" · "}
                    {formatDay(
                      entry.entry_date,
                      locale,
                    )}
                    {" · "}
                    {t(
                      `entries.status.${entry.status}`,
                      {
                        defaultValue:
                          entry.status,
                      },
                    )}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </div>
      )}
    </ConfirmDialog>
  );
}

/*
 * ==========================================
 * REOPEN A PERIOD (§6.4)
 * ==========================================
 *
 * POST …/actions/reopen { reason }
 * (acc.period.approve). Only while it's
 * still within its grace time — after
 * editable_until it is locked for good
 * (PERIOD_LOCKED) and corrections go
 * through a reversal in an open period.
 */
export function ReopenPeriodDialog({
  period,
  locale,
  onOpenChange,
}: {
  period: Period;
  locale: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const reopen =
    useReopenPeriod();

  const showError =
    useAccountingErrorToast();

  const [
    reason,
    setReason,
  ] =
    useState("");

  const trimmed =
    reason.trim();

  const month =
    formatMonth(
      period.startDate,
      locale,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("periods.reopen.title", {
        month,
      })}
      description={t(
        "periods.reopen.description",
        {
          date: formatDay(
            period.editableUntil,
            locale,
          ),
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "periods.reopen.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        trimmed.length === 0
      }
      onConfirm={async () => {
        await reopen.mutateAsync({
          periodId: period.id,
          reason: trimmed,
        });

        toast.success(
          t("periods.reopen.success", {
            month,
          }),
        );
      }}
      onConfirmError={showError}
    >
      <FormField
        id="reopen-reason"
        label={t("periods.reopen.reason")}
        required
      >
        <Textarea
          id="reopen-reason"
          rows={2}
          maxLength={500}
          autoFocus
          value={reason}
          onChange={(event) =>
            setReason(
              event.target.value,
            )
          }
        />
      </FormField>
    </ConfirmDialog>
  );
}
