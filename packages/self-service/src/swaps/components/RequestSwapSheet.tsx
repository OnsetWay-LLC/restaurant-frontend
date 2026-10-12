import {
  TriangleAlert,
  UsersRound,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Select,
  SelectableCardGroup,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  addDays,
  fieldErrorText,
  formatBranchTime,
  formatDay,
  FormSheet,
  mapServerError,
  todayDay,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useMyAssignments,
} from "../../attendance/attendance.queries";

import type {
  ShiftAssignment,
} from "../../attendance/attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

import {
  candidateOptions,
  clashesWithMine,
  exchangeShifts,
  swapFormSchema,
  toSwapRequest,
  type SwapFormValues,
} from "../swap-logic";

import {
  useCreateSwap,
  useSwapCandidates,
} from "../swaps.queries";

/*
 * ==========================================
 * ASK TO SWAP A SHIFT (My services)
 * ==========================================
 *
 * POST /hr/shift-swap-requests
 * (hr.shift_swap.create, v1.2 §4)
 *
 * - Cover (a colleague takes my shift) or
 *   exchange (I take one of theirs)
 * - Colleague: GET /hr/shift-swap-requests/
 *   candidates?shift_assignment_id= — my
 *   shift's branch, active or on leave, never
 *   me. One busy at my shift's time can't
 *   cover (shown, disabled, with why)
 * - Their shift (exchange only): from the same
 *   answer — their next 14 days; one at a time
 *   I already work (my own schedule) is shown
 *   disabled (SHIFT_CONFLICT)
 * - Reason (optional)
 *
 * The colleague answers first, then the
 * manager; 48 h without an answer → expired.
 */
export function RequestSwapSheet({
  shift,
  onOpenChange,
}: {
  shift: ShiftAssignment;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(shift.branchId);

  const create =
    useCreateSwap();

  const candidates =
    useSwapCandidates(shift.id);

  const today =
    todayDay();

  const myShifts =
    useMyAssignments({
      from: today,
      to: addDays(today, 13),
    });

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<SwapFormValues>({
      schema:
        swapFormSchema,
      defaultValues: {
        kind: "cover",
        targetId: "",
        targetShiftId: "",
        reason: "",
      },
      fieldCodes: {
        TARGET_IS_REQUESTER: "targetId",
        TARGET_NOT_ACTIVE: "targetId",
        TARGET_OTHER_BRANCH: "targetId",
        SHIFT_CONFLICT: "targetId",
        TARGET_SHIFT_MISMATCH: "targetShiftId",
        SAME_SHIFT_TIME: "targetShiftId",
      },
    });

  const values =
    useWatch({
      control: form.control,
    }) as SwapFormValues;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const options =
    candidateOptions(
      candidates.data ?? [],
      values.kind,
    );

  const target =
    candidates.data?.find(
      (candidate) =>
        candidate.id === values.targetId,
    );

  const offerable =
    exchangeShifts(target, shift);

  const loadError =
    candidates.isError
      ? mapServerError(candidates.error).alert?.messageKey ?? "server.GENERIC"
      : null;

  const nobody =
    candidates.isSuccess &&
    candidates.data.length === 0;

  const onSubmit =
    submit(
      async (form_) => {
        await create.mutateAsync(
          toSwapRequest(
            shift.id,
            form_,
          ),
        );

        toast.success(
          t("swaps.form.sent"),
        );

        onOpenChange(false);
      },
    );

  const shiftLabel = (entry: { workDate: string; name: string; startAt: string; endAt: string }) =>
    `${formatDay(entry.workDate, locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
    })} · ${entry.name} · ${formatBranchTime(entry.startAt, zone, locale)}–${formatBranchTime(entry.endAt, zone, locale)}`;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("swaps.form.title")}
      description={shiftLabel({ ...shift, name: shift.templateName })}
      submitLabel={t("swaps.form.submit")}
      submitDisabled={!candidates.isSuccess || nobody}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="kind"
        render={({ field }) => (
          <fieldset className="space-y-2">
            <legend className="type-label text-fg">
              {t("swaps.form.kind")}
            </legend>
            <SelectableCardGroup
              aria-label={t("swaps.form.kind")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next);
                form.setValue(
                  "targetShiftId",
                  "",
                );

                /*
                 * A busy colleague can't cover:
                 * going back to "cover" clears them.
                 */
                if (next === "cover" && target?.busy) {
                  form.setValue(
                    "targetId",
                    "",
                  );
                }
              }}
              className="sm:grid-cols-2"
              options={[
                {
                  value: "cover",
                  title: t("swaps.kinds.cover"),
                  description: t("swaps.form.coverHint"),
                },
                {
                  value: "exchange",
                  title: t("swaps.kinds.exchange"),
                  description: t("swaps.form.exchangeHint"),
                },
              ]}
            />
          </fieldset>
        )}
      />

      {candidates.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : loadError ? (
        <InfoBanner
          tone="danger"
          icon={<TriangleAlert />}
          title={tErrors(loadError)}
        />
      ) : nobody ? (
        <InfoBanner
          tone="neutral"
          icon={<UsersRound />}
          title={t("swaps.form.noColleagues")}
          description={t("swaps.form.noColleaguesHint")}
        />
      ) : (
        <Controller
          control={form.control}
          name="targetId"
          render={({ field }) => (
            <FormField
              id="swap-target"
              label={t("swaps.form.colleague")}
              required
              description={
                values.kind === "cover" && options.some((option) => option.disabled)
                  ? t("swaps.form.busyHint")
                  : undefined
              }
              error={fieldErrorText(
                errors.targetId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "swaps.form.colleague",
                )}
                dir={i18n.dir()}
                value={field.value || undefined}
                placeholder={t("swaps.form.colleaguePlaceholder")}
                onValueChange={(next) => {
                  field.onChange(next ?? "");
                  form.setValue(
                    "targetShiftId",
                    "",
                  );
                }}
                options={options.map(
                  ({ candidate, disabled }) => ({
                    value: candidate.id,
                    disabled,
                    label: (
                      <span className="flex min-w-0 flex-col text-start">
                        <bdi className="truncate">{candidate.name}</bdi>
                        {(candidate.position || candidate.busy) && (
                          <span className="truncate type-caption text-fg-muted">
                            {[
                              candidate.position,
                              candidate.busy ? t("swaps.form.busy") : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </span>
                    ),
                  }),
                )}
              />
            </FormField>
          )}
        />
      )}

      {values.kind === "exchange" &&
        candidates.isSuccess &&
        !nobody && (
          <Controller
            control={form.control}
            name="targetShiftId"
            render={({ field }) => (
              <FormField
                id="swap-target-shift"
                label={t("swaps.form.theirShift")}
                required
                description={
                  target && offerable.length === 0
                    ? t("swaps.form.noTheirShifts")
                    : undefined
                }
                error={fieldErrorText(
                  errors.targetShiftId,
                  t,
                )}
              >
                <Select
                  aria-label={t(
                    "swaps.form.theirShift",
                  )}
                  dir={i18n.dir()}
                  value={field.value || undefined}
                  disabled={!target || offerable.length === 0}
                  placeholder={t("swaps.form.theirShiftPlaceholder")}
                  onValueChange={(next) =>
                    field.onChange(next ?? "")
                  }
                  options={offerable.map(
                    (entry) => {
                      const clash =
                        clashesWithMine(entry, myShifts.data ?? [], shift.id);

                      return {
                        value: entry.assignmentId,
                        disabled: clash,
                        label: clash ? (
                          <span className="flex min-w-0 flex-col text-start">
                            <span className="truncate">{shiftLabel(entry)}</span>
                            <span className="truncate type-caption text-fg-muted">{t("swaps.form.youWork")}</span>
                          </span>
                        ) : (
                          shiftLabel(entry)
                        ),
                      };
                    },
                  )}
                />
              </FormField>
            )}
          />
        )}

      <FormField
        id="swap-reason"
        label={t("swaps.form.reason")}
        error={fieldErrorText(
          errors.reason,
          t,
        )}
      >
        <Textarea
          id="swap-reason"
          rows={2}
          maxLength={500}
          placeholder={t(
            "swaps.form.reasonPlaceholder",
          )}
          {...form.register(
            "reason",
          )}
        />
      </FormField>

      <InfoBanner
        tone="neutral"
        title={t("swaps.form.flow")}
      />
    </FormSheet>
  );
}
