import {
  useMemo,
} from "react";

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
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatBranchTime,
  zonedIso,
} from "@onsetway/app-kit";

import {
  addDays,
  todayDay,
} from "@onsetway/app-kit";

import {
  useServerForm,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "@onsetway/app-kit";

import {
  fieldErrorText,
} from "@onsetway/app-kit";

import {
  ATT,
} from "../attendance-permissions";

import {
  CORRECTION_WINDOW_DAYS,
  correctionSchema,
  PUNCH_ORDER,
  toCorrectionRequest,
  type CorrectionFormValues,
} from "../attendance-logic";

import {
  useRequestCorrection,
} from "../attendance.queries";

import type {
  Punch,
} from "../attendance.types";

/*
 * ==========================================
 * ASK FOR A CORRECTION (My services)
 * ==========================================
 *
 * POST /attendance/correction-requests
 * (att.correction.create, v1.0 §10)
 *
 * Punches are never edited: the employee asks,
 * a manager approves, and a new punch is added
 * (the wrong one is voided).
 *
 * - Day (up to 7 days back, not in the future —
 *   unless the user may go further back)
 * - What: in / out / break start / break end
 * - The right time (branch time); "next
 *   morning" for a night shift's check-out
 * - Replace a punch of that day, or add a
 *   missing one
 * - Reason (required)
 */
export function CorrectionRequestSheet({
  zone,
  punches,
  replacing,
  onOpenChange,
}: {
  zone: string;
  punches: readonly Punch[];
  replacing: Punch | null;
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

  const overrideWindow =
    useCan(ATT.correctionOverride);

  const today =
    todayDay();

  const request =
    useRequestCorrection();

  const schema =
    useMemo(
      () =>
        correctionSchema(
          today,
          overrideWindow,
        ),
      [today, overrideWindow],
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<CorrectionFormValues>({
      schema,
      defaultValues: {
        workDate:
          replacing?.workDate ??
          today,
        direction:
          replacing?.direction ??
          "check_out",
        time: replacing
          ? formatBranchTime(replacing.at, zone, "en-GB")
          : "",
        nextDay: false,
        reason: "",
        checkInId:
          replacing?.id ??
          "",
      },
      fieldCodes: {
        CORRECTION_WINDOW_EXPIRED:
          "workDate",
        INVALID_WORK_DATE:
          "workDate",
        INVALID_REQUESTED_TIME:
          "time",
        CHECK_IN_NOT_FOUND:
          "checkInId",
      },
    });

  const values =
    useWatch({
      control: form.control,
    }) as CorrectionFormValues;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const dayPunches =
    punches.filter(
      (punch) =>
        punch.workDate === values.workDate &&
        !punch.voided,
    );

  const onSubmit =
    submit(
      async (form_) => {
        await request.mutateAsync(
          toCorrectionRequest(
            form_,
            (day, time) =>
              zonedIso(day, time, zone),
          ),
        );

        toast.success(
          t("corrections.form.sent"),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("corrections.form.title")}
      description={t(
        "corrections.form.description",
      )}
      submitLabel={t("corrections.form.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="correction-day"
        label={t("corrections.form.day")}
        required
        description={
          overrideWindow
            ? undefined
            : t("corrections.form.dayHint", {
                days: CORRECTION_WINDOW_DAYS,
              })
        }
        error={fieldErrorText(
          errors.workDate,
          t,
        )}
      >
        <Input
          id="correction-day"
          type="date"
          max={today}
          min={
            overrideWindow
              ? undefined
              : addDays(today, -CORRECTION_WINDOW_DAYS)
          }
          isInvalid={Boolean(
            errors.workDate,
          )}
          {...form.register(
            "workDate",
            {
              onChange: () =>
                form.setValue(
                  "checkInId",
                  "",
                ),
            },
          )}
        />
      </FormField>

      <Controller
        control={form.control}
        name="checkInId"
        render={({ field }) => (
          <FormField
            id="correction-punch"
            label={t("corrections.form.which")}
            error={fieldErrorText(
              errors.checkInId,
              t,
            )}
          >
            <Select
              aria-label={t(
                "corrections.form.which",
              )}
              dir={i18n.dir()}
              value={field.value || "missing"}
              onValueChange={(next) => {
                field.onChange(
                  next === "missing"
                    ? ""
                    : (next ?? ""),
                );

                const punch =
                  dayPunches.find(
                    (entry) =>
                      entry.id === next,
                  );

                if (punch) {
                  form.setValue(
                    "direction",
                    punch.direction,
                  );
                }
              }}
              options={[
                {
                  value: "missing",
                  label: t(
                    "corrections.form.missing",
                  ),
                },
                ...dayPunches.map(
                  (punch) => ({
                    value: punch.id,
                    label: t("corrections.form.replaceOption", {
                      direction: t(
                        `directions.${punch.direction}`,
                      ),
                      time: formatBranchTime(punch.at, zone, locale),
                    }),
                  }),
                ),
              ]}
            />
          </FormField>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="direction"
          render={({ field }) => (
            <FormField
              id="correction-direction"
              label={t("corrections.form.direction")}
              required
            >
              <Select
                aria-label={t(
                  "corrections.form.direction",
                )}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={(next) =>
                  field.onChange(next)
                }
                options={PUNCH_ORDER.map(
                  (direction) => ({
                    value: direction,
                    label: t(
                      `directions.${direction}`,
                    ),
                  }),
                )}
              />
            </FormField>
          )}
        />
        <FormField
          id="correction-time"
          label={t("corrections.form.time")}
          required
          error={fieldErrorText(
            errors.time,
            t,
          )}
        >
          <Input
            id="correction-time"
            type="time"
            dir="ltr"
            isInvalid={Boolean(
              errors.time,
            )}
            {...form.register(
              "time",
            )}
          />
        </FormField>
      </div>

      <Controller
        control={form.control}
        name="nextDay"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
            <span>
              <span className="block type-body-sm font-medium text-fg">
                {t("corrections.form.nextDay")}
              </span>
              <span className="block type-caption text-fg-secondary">
                {t("corrections.form.nextDayHint")}
              </span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-label={t(
                "corrections.form.nextDay",
              )}
            />
          </label>
        )}
      />

      <FormField
        id="correction-reason"
        label={t("corrections.form.reason")}
        required
        error={fieldErrorText(
          errors.reason,
          t,
        )}
      >
        <Textarea
          id="correction-reason"
          rows={3}
          maxLength={500}
          placeholder={t(
            "corrections.form.reasonPlaceholder",
          )}
          isInvalid={Boolean(
            errors.reason,
          )}
          {...form.register(
            "reason",
          )}
        />
      </FormField>

      <InfoBanner
        tone="neutral"
        title={t("corrections.form.note")}
      />
    </FormSheet>
  );
}
