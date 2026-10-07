import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useDeleteEntry,
  useEntryAction,
} from "../accounting.queries";

import type {
  JournalEntry,
} from "../accounting.types";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

export type EntryDialog =
  | "submit"
  | "approve"
  | "reject"
  | "reverse"
  | "delete";

/*
 * ==========================================
 * ENTRY ACTIONS (§7.6, §7.7)
 * ==========================================
 *
 *   submit   draft → waiting      (create)
 *   approve  waiting → posted     (approve)
 *   reject   waiting → draft      (approve)  reason* ≤500
 *   reverse  posted → new entry   (void)     reason* ≤400, date (today)
 *   delete   draft only           (create)   → back to the list
 *
 * Submit and approve check the whole entry
 * again (an account may have been turned off
 * or a period closed meanwhile) — the
 * server's answer is shown as a toast.
 * After a reversal the NEW entry opens.
 *
 * Mounted per opening.
 */
export function EntryActionDialog({
  entry,
  dialog,
  onOpenChange,
}: {
  entry: JournalEntry;
  dialog: EntryDialog;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const navigate =
    useNavigate();

  const run =
    useEntryAction(entry.id);

  const remove =
    useDeleteEntry(entry.id);

  const showError =
    useAccountingErrorToast();

  const [
    reason,
    setReason,
  ] =
    useState("");

  const [
    date,
    setDate,
  ] =
    useState(todayDay());

  const trimmed =
    reason.trim();

  const needsReason =
    dialog === "reject" ||
    dialog === "reverse";

  const reasonMax =
    dialog === "reverse"
      ? 400
      : 500;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(
        `entries.dialogs.${dialog}.title`,
        {
          number: entry.number,
        },
      )}
      description={t(
        `entries.dialogs.${dialog}.description`,
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        `entries.dialogs.${dialog}.confirm`,
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant={
        dialog === "delete" ||
        dialog === "reject" ||
        dialog === "reverse"
          ? "destructive"
          : "primary"
      }
      confirmDisabled={
        needsReason &&
        (trimmed.length === 0 ||
          trimmed.length > reasonMax)
      }
      onConfirm={async () => {
        if (dialog === "delete") {
          await remove.mutateAsync();

          toast.success(
            t("entries.dialogs.delete.success", {
              number: entry.number,
            }),
          );
          navigate(
            "/accounting/journal-entries",
          );

          return;
        }

        const result =
          await run.mutateAsync({
            action: dialog,
            body:
              dialog === "reject"
                ? { reason: trimmed }
                : dialog === "reverse"
                  ? {
                      reason: trimmed,
                      reversal_date:
                        date || undefined,
                    }
                  : undefined,
          });

        toast.success(
          t(
            `entries.dialogs.${dialog}.success`,
            {
              number: result.number,
            },
          ),
        );

        if (dialog === "reverse") {
          navigate(
            `/accounting/journal-entries/${result.id}`,
          );
        }
      }}
      onConfirmError={showError}
    >
      {needsReason && (
        <div className="space-y-3">
          <FormField
            id="entry-action-reason"
            label={t(
              `entries.dialogs.${dialog}.reason`,
            )}
            required
          >
            <Textarea
              id="entry-action-reason"
              rows={2}
              maxLength={reasonMax}
              autoFocus
              value={reason}
              onChange={(event) =>
                setReason(
                  event.target.value,
                )
              }
            />
          </FormField>

          {dialog === "reverse" && (
            <FormField
              id="entry-reversal-date"
              label={t("entries.dialogs.reverse.date")}
              description={t(
                "entries.dialogs.reverse.dateHint",
              )}
            >
              <Input
                id="entry-reversal-date"
                type="date"
                value={date}
                onChange={(event) =>
                  setDate(
                    event.target.value,
                  )
                }
              />
            </FormField>
          )}
        </div>
      )}
    </ConfirmDialog>
  );
}
