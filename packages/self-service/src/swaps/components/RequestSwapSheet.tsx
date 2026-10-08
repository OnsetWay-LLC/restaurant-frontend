import {
  PlugZap,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Select,
  SelectableCardGroup,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatBranchTime,
} from "@onsetway/app-kit";

import {
  addDays,
  formatDay,
  todayDay,
} from "@onsetway/app-kit";

import {
  useServerForm,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "@onsetway/app-kit";

import {
  HR,
} from "../../self-permissions";

import {
  useColleagues,
} from "../../colleagues";

import {
  fieldErrorText,
} from "@onsetway/app-kit";

import {
  ATT,
} from "../../attendance/attendance-permissions";

import {
  useAssignments,
} from "../../attendance/attendance.queries";

import type {
  ShiftAssignment,
} from "../../attendance/attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

import {
  canOfferShift,
  swapFormSchema,
  toSwapRequest,
  type SwapFormValues,
} from "../swap-logic";

import {
  useCreateSwap,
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
 * - Colleague: same branch, active, not me
 * - Their shift (exchange only), within the
 *   next 14 days
 * - Reason (optional)
 *
 * The colleague answers first, then the
 * manager; 48 h without an answer → expired.
 *
 * Colleagues and their shifts come from
 * endpoints staff can't read yet
 * (hr.employee.view / att.shift.view): without
 * them the sheet says so instead of guessing.
 */
export function RequestSwapSheet({
  shift,
  myEmployeeId,
  onOpenChange,
}: {
  shift: ShiftAssignment;
  myEmployeeId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const zone =
    useBranchZone(shift.branchId);

  const canListColleagues =
    useCan(HR.employeeView);

  const canSeeShifts =
    useCan(ATT.shiftView);

  const create =
    useCreateSwap();

  const colleagues =
    useColleagues(
      shift.branchId,
      canListColleagues,
    );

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

  const today =
    todayDay();

  const theirShifts =
    useAssignments(
      {
        employeeId: values.targetId,
        from: today,
        to: addDays(today, 13),
      },
      canSeeShifts &&
        values.kind === "exchange" &&
        Boolean(values.targetId),
    );

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const people =
    (colleagues.data ?? []).filter(
      (employee) =>
        employee.id !== myEmployeeId,
    );

  const offerable =
    (theirShifts.data ?? []).filter(
      (entry) =>
        entry.employeeId === values.targetId &&
        canOfferShift(entry.startAt),
    );

  const blocked =
    !canListColleagues ||
    (values.kind === "exchange" && !canSeeShifts);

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

  const shiftLabel = (entry: ShiftAssignment) =>
    `${formatDay(entry.workDate, locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
    })} · ${entry.templateName} · ${formatBranchTime(entry.startAt, zone, locale)}–${formatBranchTime(entry.endAt, zone, locale)}`;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("swaps.form.title")}
      description={shiftLabel(shift)}
      submitLabel={t("swaps.form.submit")}
      submitDisabled={blocked}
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

      {!canListColleagues ? (
        <InfoBanner
          tone="neutral"
          icon={<PlugZap />}
          title={t("swaps.form.colleaguesNotConnected")}
          description={t(
            "swaps.form.colleaguesNotConnectedHint",
          )}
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
                options={people.map(
                  (employee) => ({
                    value: employee.id,
                    label: employee.fullName,
                  }),
                )}
              />
            </FormField>
          )}
        />
      )}

      {values.kind === "exchange" &&
        canListColleagues &&
        (!canSeeShifts ? (
          <InfoBanner
            tone="neutral"
            icon={<PlugZap />}
            title={t("swaps.form.shiftsNotConnected")}
          />
        ) : (
          <Controller
            control={form.control}
            name="targetShiftId"
            render={({ field }) => (
              <FormField
                id="swap-target-shift"
                label={t("swaps.form.theirShift")}
                required
                description={
                  values.targetId &&
                  theirShifts.isSuccess &&
                  offerable.length === 0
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
                  disabled={!values.targetId}
                  placeholder={t("swaps.form.theirShiftPlaceholder")}
                  onValueChange={(next) =>
                    field.onChange(next ?? "")
                  }
                  options={offerable.map(
                    (entry) => ({
                      value: entry.id,
                      label: shiftLabel(entry),
                    }),
                  )}
                />
              </FormField>
            )}
          />
        ))}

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
