import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  Archive,
  BellRing,
  CalendarClock,
  Clock3,
  FileClock,
  Fingerprint,
  Info,
  Landmark,
  Play,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  toast,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  buildNotificationSettingsPatch,
  formatHour,
  notificationSettingsSchema,
  settingsToValues,
  type NotificationSettingsValues,
} from "./notification-settings-logic";

import {
  useNotificationSettings,
  useRunNotificationJob,
  useUpdateNotificationSettings,
} from "./notification-settings.queries";

import {
  SETTING_LIMITS,
  type NotificationJobDto,
  type SettingField,
} from "./notification-settings.types";

type Unit = "minutes" | "hours" | "days";

/*
 * The numbers, in cards by what they are for.
 * `off`: 0 turns that reminder off.
 */
const GROUPS: {
  key: string;
  icon: ReactNode;
  fields: { field: SettingField; unit: Unit; off?: boolean }[];
}[] = [
  {
    key: "attendance",
    icon: <Fingerprint className="size-4" />,
    fields: [
      { field: "shift_reminder_minutes", unit: "minutes", off: true },
      { field: "absent_after_minutes", unit: "minutes", off: true },
      { field: "missing_checkout_minutes", unit: "minutes", off: true },
    ],
  },
  {
    key: "documents",
    icon: <FileClock className="size-4" />,
    fields: [
      { field: "document_expiry_days", unit: "days", off: true },
      { field: "contract_ending_days", unit: "days", off: true },
      { field: "probation_ending_days", unit: "days", off: true },
    ],
  },
  {
    key: "work",
    icon: <Landmark className="size-4" />,
    fields: [
      { field: "period_closing_days", unit: "days", off: true },
      { field: "overdue_approval_hours", unit: "hours", off: true },
    ],
  },
  {
    key: "retention",
    icon: <Archive className="size-4" />,
    fields: [
      { field: "retention_read_days", unit: "days" },
      { field: "retention_all_days", unit: "days" },
    ],
  },
];

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

const JOB_STATUS: Record<string, StatusBadgeStatus> = {
  ok: "success",
  error: "error",
  running: "info",
};

/*
 * ==========================================
 * SETTINGS — NOTIFICATIONS (/settings/notifications)
 * ==========================================
 *
 * GET / PUT /notifications/settings and
 * POST /notifications/jobs/:code/run
 * (ntf.settings.configure, contract N-5 §2):
 *
 * - Automatic reminders on / off (all of them).
 * - The hour the daily jobs run (restaurant
 *   time).
 * - When each reminder goes out: before a
 *   shift, after a missing punch, before a
 *   document / contract / probation ends, a
 *   period closes, how long approvals may wait
 *   (0 turns that one off).
 * - How long notifications are kept (read, and
 *   everything; everything ≥ read).
 * - Each job: when it last ran, how it went,
 *   how many it sent, and "Run now".
 *
 * Batch expiry has its own day count in the
 * inventory settings (linked, not repeated).
 * Save sends only what changed; leaving with
 * unsaved changes asks first.
 */
export function NotificationSettingsPage() {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/notifications",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const query =
    useNotificationSettings();

  const update =
    useUpdateNotificationSettings();

  const settings =
    query.data?.settings;

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<NotificationSettingsValues>({
      schema:
        notificationSettingsSchema,
      defaultValues: {
        scheduler_enabled: true,
        daily_run_hour: "",
        shift_reminder_minutes: "",
        absent_after_minutes: "",
        missing_checkout_minutes: "",
        document_expiry_days: "",
        contract_ending_days: "",
        probation_ending_days: "",
        period_closing_days: "",
        overdue_approval_hours: "",
        retention_read_days: "",
        retention_all_days: "",
      },
      fieldCodes: {
        INVALID_RETENTION: "retention_all_days",
      },
    });

  /*
   * Load / reload: the form follows the saved
   * settings.
   */
  useEffect(() => {
    if (settings) {
      form.reset(settingsToValues(settings));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const values =
    useWatch({
      control:
        form.control,
    }) as NotificationSettingsValues;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(
      async (form_) => {
        if (!settings) {
          return;
        }

        const patch =
          buildNotificationSettingsPatch(
            settings,
            form_,
          );

        if (Object.keys(patch).length === 0) {
          return;
        }

        await update.mutateAsync(patch);

        toast.success(t("settings.saved"));
      },
    );

  const unitLabel = (unit: Unit) =>
    t(`settings.units.${unit}`);

  return (
    <section className="space-y-5">
      <LeavePageGuard when={isDirty} />

      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {query.isPending ? (
        <div
          aria-busy="true"
          className="space-y-3"
        >
          <Skeleton className="h-24 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </div>
      ) : query.isError || !settings ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon("composite.errorDescription")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <>
          <form
            noValidate
            onSubmit={(event) => {
              void onSubmit(event);
            }}
            className="space-y-5"
          >
            <FormAlertBox alert={alert} />

            {/* All reminders on / off + the daily run hour */}
            <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
              <Controller
                control={form.control}
                name="scheduler_enabled"
                render={({ field }) => (
                  <label className="flex items-start justify-between gap-4">
                    <span className="flex items-start gap-3">
                      <CardIcon tone="brand">
                        <BellRing className="size-4" />
                      </CardIcon>
                      <span>
                        <span className="block type-body font-semibold text-fg">{t("settings.scheduler.title")}</span>
                        <span className="block type-body-sm text-fg-secondary">
                          {field.value ? t("settings.scheduler.on") : t("settings.scheduler.off")}
                        </span>
                      </span>
                    </span>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label={t("settings.scheduler.title")}
                    />
                  </label>
                )}
              />

              {!values.scheduler_enabled && (
                <InfoBanner
                  tone="warning"
                  icon={<TriangleAlert />}
                  title={t("settings.scheduler.offTitle")}
                  description={t("settings.scheduler.offDescription")}
                />
              )}

              <FormField
                id="settings-run-hour"
                label={t("settings.runHour.label")}
                description={t("settings.runHour.hint")}
                error={fieldErrorText(errors.daily_run_hour, t)}
              >
                <Controller
                  control={form.control}
                  name="daily_run_hour"
                  render={({ field }) => (
                    <div className="max-w-48">
                      <Select
                        aria-label={t("settings.runHour.label")}
                        dir={i18n.dir()}
                        value={field.value}
                        // The hidden native select can echo "" while the saved value loads.
                        onValueChange={(value) => {
                          if (value) field.onChange(value);
                        }}
                        isInvalid={Boolean(errors.daily_run_hour)}
                        options={HOURS.map((hour) => ({
                          value: String(hour),
                          label: formatHour(hour, locale),
                        }))}
                      />
                    </div>
                  )}
                />
              </FormField>
            </div>

            {/* The numbers, by what they are for */}
            <div className="grid gap-5 xl:grid-cols-2">
              {GROUPS.map((group) => (
                <div
                  key={group.key}
                  className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none"
                >
                  <header className="flex items-start gap-3">
                    <CardIcon tone={group.key === "retention" ? "neutral" : "info"}>{group.icon}</CardIcon>
                    <div>
                      <h2 className="type-body font-semibold text-fg">{t(`settings.groups.${group.key}.title`)}</h2>
                      <p className="type-body-sm text-fg-secondary">{t(`settings.groups.${group.key}.description`)}</p>
                    </div>
                  </header>

                  {group.fields.map(({ field, unit, off }) => {
                    const id = `settings-${field}`;
                    const limits = SETTING_LIMITS[field];
                    const number = Number(values[field]);

                    return (
                      <FormField
                        key={field}
                        id={id}
                        label={t(`settings.fields.${field}`)}
                        required
                        description={[
                          off && number === 0 && values[field] !== "" ? t("settings.isOff") : null,
                          t("settings.range", { min: limits.min, max: limits.max, unit: unitLabel(unit) }),
                          off ? t("settings.zeroOff") : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        error={fieldErrorText(errors[field], t)}
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            id={id}
                            inputMode="numeric"
                            dir="ltr"
                            autoComplete="off"
                            className="max-w-28 tabular-nums"
                            isInvalid={Boolean(errors[field])}
                            {...form.register(field)}
                          />
                          <span className="type-body-sm text-fg-secondary">{unitLabel(unit)}</span>
                        </div>
                      </FormField>
                    );
                  })}

                  {group.key === "documents" && (
                    <InfoBanner
                      tone="neutral"
                      icon={<Info />}
                      title={t("settings.batches.title")}
                      description={
                        <Link
                          to="/settings/inventory"
                          className="font-medium text-brand-primary underline-offset-4 hover:underline"
                        >
                          {t("settings.batches.link")}
                        </Link>
                      }
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="type-caption text-fg-muted">
                {settings.updated_at
                  ? t("settings.updatedAt", { when: formatDateTime(settings.updated_at, locale) })
                  : t("settings.neverUpdated")}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={!isDirty || isSubmitting}
                  onClick={() => form.reset()}
                >
                  {t("settings.discard")}
                </Button>
                <Button
                  type="submit"
                  disabled={!isDirty}
                  isLoading={isSubmitting}
                  loadingText={t("settings.saving")}
                >
                  {t("settings.save")}
                </Button>
              </div>
            </div>
          </form>

          <JobsCard
            jobs={query.data?.jobs ?? []}
            locale={locale}
          />
        </>
      )}
    </section>
  );
}

function CardIcon({
  tone,
  children,
}: {
  tone: "brand" | "info" | "neutral";
  children: ReactNode;
}) {
  const tones = {
    brand: "bg-brand-soft text-brand-primary",
    info: "bg-info/15 text-info",
    neutral: "bg-surface-muted text-fg-secondary",
  };

  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/*
 * The scheduled jobs: what each does, how
 * often, its last run (status, how many it
 * sent, the error) and "Run now".
 */
function JobsCard({
  jobs,
  locale,
}: {
  jobs: NotificationJobDto[];
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/notifications",
    );

  const run =
    useRunNotificationJob();

  const showError =
    useErrorToast();

  const [
    running,
    setRunning,
  ] =
    useState<string | null>(null);

  const start = async (job: NotificationJobDto) => {
    setRunning(job.job_code);

    try {
      const done = await run.mutateAsync(job.job_code);

      if (done.last_status === "error") {
        toast.error(t("jobs.failed", { name: t(`jobs.names.${job.job_code}`, { defaultValue: job.job_code }) }), {
          description: done.last_error ?? undefined,
        });
      } else {
        toast.success(
          t("jobs.ran", {
            name: t(`jobs.names.${job.job_code}`, { defaultValue: job.job_code }),
            count: done.last_count ?? 0,
          }),
        );
      }
    } catch (error) {
      showError(error);
    } finally {
      setRunning(null);
    }
  };

  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <header className="flex items-start gap-3">
        <CardIcon tone="neutral">
          <CalendarClock className="size-4" />
        </CardIcon>
        <div>
          <h2 className="type-body font-semibold text-fg">{t("jobs.title")}</h2>
          <p className="type-body-sm text-fg-secondary">{t("jobs.description")}</p>
        </div>
      </header>

      {jobs.length === 0 ? (
        <p className="type-body-sm text-fg-muted">{t("jobs.empty")}</p>
      ) : (
        <ul className="divide-y divide-table-divider rounded-2xl border border-border">
          {jobs.map((job) => {
            const status = job.last_status ?? "never";

            return (
              <li
                key={job.job_code}
                className="grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] md:items-center md:gap-6"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-fg">{t(`jobs.names.${job.job_code}`, { defaultValue: t("jobs.unknown") })}</p>
                  <p className="inline-flex items-center gap-1.5 type-caption text-fg-secondary">
                    <Clock3
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {t(`jobs.frequency.${job.frequency === "minute" ? "minute" : "daily"}`)}
                  </p>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={JOB_STATUS[status] ?? "inactive"}>
                      {t(`jobs.status.${JOB_STATUS[status] ? status : "never"}`)}
                    </StatusBadge>
                    {job.last_count !== null && job.last_status && (
                      <span className="type-caption text-fg-secondary">{t("jobs.count", { count: job.last_count })}</span>
                    )}
                  </div>
                  <p className="type-caption text-fg-muted">
                    {job.last_run_at ? t("jobs.lastRun", { when: formatDateTime(job.last_run_at, locale) }) : t("jobs.neverRun")}
                  </p>
                  {job.last_error && (
                    <p
                      dir="auto"
                      className="type-caption text-danger"
                    >
                      {job.last_error}
                    </p>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  isLoading={running === job.job_code}
                  disabled={running !== null}
                  onClick={() => {
                    void start(job);
                  }}
                >
                  <Play
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("jobs.run")}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
