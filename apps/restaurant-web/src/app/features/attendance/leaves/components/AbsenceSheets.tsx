import {
  useState,
} from "react";

import {
  CircleCheck,
  TriangleAlert,
  UserRoundSearch,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Textarea,
} from "@onsetway/ui";

import {
  absenceRunSchema,
  useRunAbsences,
  type AbsenceRunFormValues,
  type AbsenceRunResultDto,
} from "@onsetway/self-service";

import {
  addDays,
  todayDay,
} from "../../../../lib/calendar-day";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  useOneBranch,
} from "../../components/use-attendance-helpers";

/*
 * ==========================================
 * FIND ABSENCES
 * ==========================================
 *
 * POST /attendance/absences/run
 * (att.absence.run): days with a shift, no
 * punch and no leave become absences (a day
 * off the annual balance, or off the salary).
 * Today and the future never count. The
 * result: how many were added, which were
 * postponed, and who was away several days
 * in a row (worth a call from HR).
 */
export function AbsenceRunSheet({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const today =
    todayDay();

  const {
    branches,
  } =
    useBranchContext();

  const branch =
    useOneBranch(null);

  const run =
    useRunAbsences();

  const [
    result,
    setResult,
  ] =
    useState<AbsenceRunResultDto | null>(null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AbsenceRunFormValues>({
      schema: absenceRunSchema(today),
      defaultValues: {
        branchId: branch,
        from: addDays(today, -7),
        to: addDays(today, -1),
      },
      fieldCodes: {
        PERIOD_LOCKED: "from",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  if (result) {
    return (
      <Sheet
        open
        onOpenChange={onOpenChange}
      >
        <SheetContent
          size="md"
          title={t("absences.resultTitle")}
          closeLabel={t("ledger.close")}
        >
          <SheetBody className="space-y-4">
            <InfoBanner
              tone={result.created > 0 ? "warning" : "success"}
              icon={result.created > 0 ? <TriangleAlert /> : <CircleCheck />}
              title={t("absences.created", { count: result.created })}
              description={
                result.postponed.length > 0
                  ? t("absences.postponed", { count: result.postponed.length })
                  : undefined
              }
            />
            {result.needs_review.length > 0 && (
              <section className="space-y-2">
                <h3 className="type-label text-fg">{t("absences.review")}</h3>
                <p className="type-caption text-fg-secondary">{t("absences.reviewHint")}</p>
                <ul className="space-y-2">
                  {result.needs_review.map((row) => (
                    <li key={row.employee_id}>
                      <Link
                        to={`/hr/employees/${row.employee_id}?tab=leaves`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 hover:border-brand-primary/50"
                      >
                        <span className="inline-flex items-center gap-2 type-body-sm font-medium text-fg">
                          <UserRoundSearch
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t("absences.openEmployee")}
                        </span>
                        <span className="type-caption font-semibold text-danger">
                          {t("absences.inARow", { count: row.consecutive_days })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("absences.runTitle")}
      description={t("absences.runDescription")}
      submitLabel={t("absences.run")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        setResult(
          await run.mutateAsync({
            branch_id: v.branchId,
            date_from: v.from,
            date_to: v.to,
          }),
        );
      })}
      size="sm"
    >
      <Controller
        control={form.control}
        name="branchId"
        render={({ field }) => (
          <FormField
            id="absence-branch"
            label={t("job.branch")}
            required
            error={fieldErrorText(errors.branchId, t)}
          >
            <Select
              aria-label={t("job.branch")}
              dir={i18n.dir()}
              value={field.value || undefined}
              onValueChange={(next) => field.onChange(next ?? "")}
              options={branches.map((entry) => ({ value: entry.id, label: entry.name }))}
            />
          </FormField>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="absence-from"
          label={t("form.from")}
          required
          error={fieldErrorText(errors.from, t)}
        >
          <Input
            id="absence-from"
            type="date"
            max={addDays(today, -1)}
            {...form.register("from")}
          />
        </FormField>
        <FormField
          id="absence-to"
          label={t("form.to")}
          required
          error={fieldErrorText(errors.to, t)}
        >
          <Input
            id="absence-to"
            type="date"
            max={addDays(today, -1)}
            {...form.register("to")}
          />
        </FormField>
      </div>
      <InfoBanner
        tone="neutral"
        title={t("absences.runNote")}
      />
    </FormSheet>
  );
}

/*
 * Excuse an absence: the day goes back to the
 * balance (or the deduction is cancelled).
 * POST /attendance/absences/:id/void
 * (att.absence.void).
 */
export function VoidAbsenceDialog({
  name,
  day,
  onVoid,
  onError,
  onOpenChange,
}: {
  name: string;
  day: string;
  onVoid: (reason: string) => Promise<void>;
  onError: (error: unknown) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("absences.voidTitle", { name })}
      description={t("absences.voidDescription", { day })}
      cancelLabel={t("decide.cancel")}
      confirmLabel={t("absences.voidConfirm")}
      confirmDisabled={!reason.trim()}
      onConfirm={() => onVoid(reason.trim())}
      onConfirmError={onError}
    >
      <FormField
        id="void-reason"
        label={t("absences.voidReason")}
        required
      >
        <Textarea
          id="void-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
