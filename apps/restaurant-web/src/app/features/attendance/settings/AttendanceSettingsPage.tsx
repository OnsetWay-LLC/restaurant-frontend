import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  CalendarOff,
  Clock,
  ExternalLink,
  Fingerprint,
  LocateFixed,
  MapPin,
  Plus,
  Timer,
  Trash2,
  TriangleAlert,
  Wifi,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
  type FieldError,
} from "react-hook-form";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  MapLinkField,
  PageHeader,
  SelectableCardGroup,
  Skeleton,
  toast,
  WeekdayPicker,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatMinutes,
} from "../../../lib/branch-time";

import {
  pointOfInputs,
  resolveMapLink,
  useMapLinkLabels,
} from "../../../lib/map-link";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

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
  buildSettingsPatch,
  settingsFormSchema,
  settingsToForm,
  usesGps,
  usesIp,
  type SettingsFormValues,
} from "@onsetway/self-service";

import {
  useBranchSettings,
  useUpdateBranchSettings,
} from "@onsetway/self-service";

import {
  CHECK_IN_MODES,
} from "@onsetway/self-service";

import {
  BranchFilter,
} from "../components/attendance-ui";

import {
  useDayNames,
  useOneBranch,
} from "../components/use-attendance-helpers";

/*
 * ==========================================
 * SETTINGS — ATTENDANCE (/settings/attendance)
 * ==========================================
 *
 * GET / PUT /attendance/branches/:id/settings
 * (att.settings.configure, v1.0 §7) — one
 * branch at a time (?branch=).
 *
 * - Not set up yet → amber banner: punching
 *   is blocked in this branch until saved
 * - How staff punch: branch network, location,
 *   either, or both
 * - Branch network: public IPs / CIDR ranges
 *   (checked here; required when the mode
 *   uses the network)
 * - Location: centre (typed, or "Use my
 *   location" while standing in the branch),
 *   a link to check it on a map, radius and
 *   accuracy margin
 * - Working day: grace minutes, default hours,
 *   weekly off days
 * - Overtime: minimum minutes and the three
 *   multipliers
 *
 * Save sends only what changed (all of it on
 * the first save).
 */
export function AttendanceSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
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

  const {
    branches,
  } =
    useBranchContext();

  const list =
    useListUrlState([
      "branch",
    ]);

  const branchId =
    useOneBranch(list.filters.branch) ||
    null;

  const query =
    useBranchSettings(branchId);

  const update =
    useUpdateBranchSettings(
      branchId ?? "",
    );

  const settings =
    query.data;

  const dayNames =
    useDayNames();

  const [
    locating,
    setLocating,
  ] =
    useState(false);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<SettingsFormValues>({
      schema:
        settingsFormSchema,
      defaultValues: {
        mode: "ip_or_gps",
        ips: [],
        lat: "",
        lng: "",
        radius: "100",
        accuracy: "20",
        lateGrace: "10",
        earlyGrace: "5",
        standardMinutes: "480",
        weeklyOff: [5],
        overtimeThreshold: "15",
        normalMultiplier: "1.5",
        offMultiplier: "2",
        holidayMultiplier: "2",
      },
      fieldCodes: {
        ALLOWED_IPS_REQUIRED:
          "ips",
        INVALID_IP_ENTRY:
          "ips",
        GEOFENCE_CENTER_REQUIRED:
          "lat",
        GEOFENCE_CENTER_INCOMPLETE:
          "lng",
      },
    });

  useEffect(() => {
    if (settings) {
      form.reset(
        settingsToForm(settings),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const ipRows =
    useFieldArray({
      control: form.control,
      name: "ips",
    });

  const values =
    useWatch({
      control: form.control,
    }) as SettingsFormValues;

  const mapLinkLabels =
    useMapLinkLabels();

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
          buildSettingsPatch(
            settings,
            form_,
          );

        if (Object.keys(patch).length === 0) {
          return;
        }

        await update.mutateAsync(
          patch,
        );

        toast.success(
          t("settings.saved"),
        );
      },
    );

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) {
      toast.error(
        t("settings.location.unsupported"),
      );

      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        form.setValue(
          "lat",
          position.coords.latitude.toFixed(6),
          {
            shouldDirty: true,
            shouldValidate: true,
          },
        );
        form.setValue(
          "lng",
          position.coords.longitude.toFixed(6),
          {
            shouldDirty: true,
            shouldValidate: true,
          },
        );
        toast.success(
          t("settings.location.found", {
            accuracy: Math.round(
              position.coords.accuracy,
            ),
          }),
        );
      },
      () => {
        setLocating(false);
        toast.error(
          t("settings.location.denied"),
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15_000,
      },
    );
  };

  const mapUrl =
    values.lat &&
    values.lng
      ? `https://www.openstreetmap.org/?mlat=${encodeURIComponent(values.lat)}&mlon=${encodeURIComponent(values.lng)}#map=18/${encodeURIComponent(values.lat)}/${encodeURIComponent(values.lng)}`
      : null;

  const ipsError =
    fieldErrorText(
      errors.ips?.root ??
        (errors.ips?.message
          ? (errors.ips as FieldError)
          : undefined),
      t,
    );

  return (
    <section className="space-y-5">
      <LeavePageGuard
        when={isDirty}
      />

      <PageHeader
        title={t("settings.title")}
        description={t(
          "settings.description",
        )}
      />

      {branches.length > 1 && (
        <div className="max-w-xs">
          <BranchFilter
            allowAll={false}
            value={branchId}
            onChange={(next) =>
              list.setFilter(
                "branch",
                next,
              )
            }
          />
        </div>
      )}

      {query.isPending ? (
        <div
          aria-busy="true"
          className="space-y-3"
        >
          <Skeleton className="h-40 rounded-card" />
          <Skeleton className="h-28 rounded-card" />
        </div>
      ) : query.isError || !settings ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            void onSubmit(event);
          }}
          className="space-y-5"
        >
          {!settings.configured && (
            <InfoBanner
              tone="warning"
              icon={<TriangleAlert />}
              title={t("settings.notConfigured.title")}
              description={t(
                "settings.notConfigured.description",
              )}
            />
          )}

          <FormAlertBox alert={alert} />

          <Card
            icon={<Fingerprint />}
            title={t("settings.mode.title")}
            description={t(
              "settings.mode.description",
            )}
          >
            <Controller
              control={form.control}
              name="mode"
              render={({ field }) => (
                <SelectableCardGroup
                  aria-label={t(
                    "settings.mode.title",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={field.onChange}
                  className="sm:grid-cols-2"
                  options={CHECK_IN_MODES.map(
                    (mode) => ({
                      value: mode,
                      title: t(
                        `settings.modes.${mode}.title`,
                      ),
                      description: t(
                        `settings.modes.${mode}.description`,
                      ),
                    }),
                  )}
                />
              )}
            />
          </Card>

          {usesIp(values.mode) && (
            <Card
              icon={<Wifi />}
              title={t("settings.network.title")}
              description={t(
                "settings.network.description",
              )}
            >
              <ul className="space-y-2">
                {ipRows.fields.map(
                  (row, index) => (
                    <li
                      key={row.id}
                      className="space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          aria-label={t(
                            "settings.network.ipLabel",
                            {
                              number: index + 1,
                            },
                          )}
                          dir="ltr"
                          placeholder="212.34.10.0/24"
                          className="max-w-xs font-mono"
                          isInvalid={Boolean(
                            errors.ips?.[index]?.value,
                          )}
                          {...form.register(
                            `ips.${index}.value`,
                          )}
                        />
                        <IconButton
                          variant="ghost"
                          aria-label={t(
                            "settings.network.remove",
                            {
                              number: index + 1,
                            },
                          )}
                          icon={<Trash2 aria-hidden="true" />}
                          onClick={() =>
                            ipRows.remove(index)
                          }
                        />
                      </div>
                      {errors.ips?.[index]?.value && (
                        <p className="type-caption text-danger">
                          {fieldErrorText(
                            errors.ips[index].value,
                            t,
                          )}
                        </p>
                      )}
                    </li>
                  ),
                )}
              </ul>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={ipRows.fields.length >= 20}
                onClick={() =>
                  ipRows.append({
                    value: "",
                  })
                }
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("settings.network.add")}
              </Button>
              {ipsError && (
                <p className="type-caption text-danger">
                  {ipsError}
                </p>
              )}
              <p className="type-caption text-fg-muted">
                {t("settings.network.hint")}
              </p>
            </Card>
          )}

          {usesGps(values.mode) && (
            <Card
              icon={<MapPin />}
              title={t("settings.location.title")}
              description={t(
                "settings.location.description",
              )}
            >
              <MapLinkField
                id="settings-map-link"
                labels={mapLinkLabels}
                resolveShortLink={resolveMapLink}
                current={pointOfInputs(values.lat, values.lng)}
                onLocate={(point) => {
                  const options = { shouldDirty: true, shouldValidate: true };

                  form.setValue("lat", point.latitude.toFixed(6), options);
                  form.setValue("lng", point.longitude.toFixed(6), options);
                }}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="settings-lat"
                  label={t("settings.location.lat")}
                  required
                  error={fieldErrorText(
                    errors.lat,
                    t,
                  )}
                >
                  <Input
                    id="settings-lat"
                    dir="ltr"
                    inputMode="decimal"
                    placeholder="31.950000"
                    className="font-mono"
                    isInvalid={Boolean(
                      errors.lat,
                    )}
                    {...form.register(
                      "lat",
                    )}
                  />
                </FormField>
                <FormField
                  id="settings-lng"
                  label={t("settings.location.lng")}
                  required
                  error={fieldErrorText(
                    errors.lng,
                    t,
                  )}
                >
                  <Input
                    id="settings-lng"
                    dir="ltr"
                    inputMode="decimal"
                    placeholder="35.910000"
                    className="font-mono"
                    isInvalid={Boolean(
                      errors.lng,
                    )}
                    {...form.register(
                      "lng",
                    )}
                  />
                </FormField>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={locating}
                  onClick={useMyLocation}
                >
                  <LocateFixed
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t(
                    locating
                      ? "settings.location.locating"
                      : "settings.location.useMine",
                  )}
                </Button>
                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 type-body-sm font-semibold text-brand-primary hover:underline"
                  >
                    {t("settings.location.openMap")}
                    <ExternalLink
                      aria-hidden="true"
                      className="size-3.5"
                    />
                  </a>
                )}
              </div>
              <p className="type-caption text-fg-muted">
                {t("settings.location.useMineHint")}
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <MinutesField
                  id="settings-radius"
                  label={t("settings.location.radius")}
                  hint={t("settings.location.radiusHint")}
                  unit={t("units.meters")}
                  error={fieldErrorText(
                    errors.radius,
                    t,
                  )}
                  {...form.register(
                    "radius",
                  )}
                />
                <MinutesField
                  id="settings-accuracy"
                  label={t("settings.location.accuracy")}
                  hint={t("settings.location.accuracyHint")}
                  unit={t("units.meters")}
                  error={fieldErrorText(
                    errors.accuracy,
                    t,
                  )}
                  {...form.register(
                    "accuracy",
                  )}
                />
              </div>
              {values.radius && (
                <p className="type-body-sm text-fg-secondary">
                  {t("settings.location.total", {
                    meters:
                      Number(values.radius || 0) +
                      Number(values.accuracy || 0),
                  })}
                </p>
              )}
            </Card>
          )}

          <Card
            icon={<Clock />}
            title={t("settings.day.title")}
            description={t(
              "settings.day.description",
            )}
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <MinutesField
                id="settings-late"
                label={t("settings.day.lateGrace")}
                unit={t("units.minutes")}
                error={fieldErrorText(
                  errors.lateGrace,
                  t,
                )}
                {...form.register(
                  "lateGrace",
                )}
              />
              <MinutesField
                id="settings-early"
                label={t("settings.day.earlyGrace")}
                unit={t("units.minutes")}
                error={fieldErrorText(
                  errors.earlyGrace,
                  t,
                )}
                {...form.register(
                  "earlyGrace",
                )}
              />
              <MinutesField
                id="settings-standard"
                label={t("settings.day.standard")}
                unit={t("units.minutes")}
                hint={
                  /^\d+$/.test(values.standardMinutes)
                    ? formatMinutes(
                        Number(values.standardMinutes),
                        locale,
                      )
                    : undefined
                }
                error={fieldErrorText(
                  errors.standardMinutes,
                  t,
                )}
                {...form.register(
                  "standardMinutes",
                )}
              />
            </div>
            <p className="type-caption text-fg-muted">
              {t("settings.day.graceHint")}
            </p>
          </Card>

          <Card
            icon={<CalendarOff />}
            title={t("settings.weeklyOff.title")}
            description={t(
              "settings.weeklyOff.description",
            )}
          >
            <Controller
              control={form.control}
              name="weeklyOff"
              render={({ field }) => (
                <WeekdayPicker
                  aria-label={t(
                    "settings.weeklyOff.title",
                  )}
                  value={field.value}
                  onChange={field.onChange}
                  dayNames={dayNames}
                />
              )}
            />
          </Card>

          <Card
            icon={<Timer />}
            title={t("settings.overtime.title")}
            description={t(
              "settings.overtime.description",
            )}
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MinutesField
                id="settings-ot-threshold"
                label={t("settings.overtime.threshold")}
                unit={t("units.minutes")}
                error={fieldErrorText(
                  errors.overtimeThreshold,
                  t,
                )}
                {...form.register(
                  "overtimeThreshold",
                )}
              />
              <MinutesField
                id="settings-ot-normal"
                label={t("settings.overtime.normal")}
                unit="×"
                decimal
                error={fieldErrorText(
                  errors.normalMultiplier,
                  t,
                )}
                {...form.register(
                  "normalMultiplier",
                )}
              />
              <MinutesField
                id="settings-ot-off"
                label={t("settings.overtime.weeklyOff")}
                unit="×"
                decimal
                error={fieldErrorText(
                  errors.offMultiplier,
                  t,
                )}
                {...form.register(
                  "offMultiplier",
                )}
              />
              <MinutesField
                id="settings-ot-holiday"
                label={t("settings.overtime.holiday")}
                unit="×"
                decimal
                error={fieldErrorText(
                  errors.holidayMultiplier,
                  t,
                )}
                {...form.register(
                  "holidayMultiplier",
                )}
              />
            </div>
            <p className="type-caption text-fg-muted">
              {t("settings.overtime.hint")}
            </p>
          </Card>

          <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface/95 px-4 py-3 shadow-md backdrop-blur">
            <p className="type-caption text-fg-secondary">
              {settings.updated_at
                ? t("settings.lastSaved", {
                    date: formatDateTime(
                      settings.updated_at,
                      locale,
                    ),
                  })
                : t("settings.neverSaved")}
            </p>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                (settings.configured && !isDirty)
              }
            >
              {t(
                isSubmitting
                  ? "settings.saving"
                  : "settings.save",
              )}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

function Card({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <header className="flex items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">
          {icon}
        </span>
        <div>
          <h2 className="type-body font-semibold text-fg">
            {title}
          </h2>
          <p className="type-body-sm text-fg-secondary">
            {description}
          </p>
        </div>
      </header>
      {children}
    </div>
  );
}

/*
 * A whole number with its unit after it
 * (minutes, meters, ×).
 */
function MinutesField({
  id,
  label,
  unit,
  hint,
  error,
  decimal = false,
  ...input
}: {
  id: string;
  label: ReactNode;
  unit: string;
  hint?: ReactNode;
  error?: string;
  decimal?: boolean;
} & React.ComponentProps<typeof Input>) {
  return (
    <FormField
      id={id}
      label={label}
      description={hint}
      error={error}
    >
      <div className="flex items-center gap-2">
        <Input
          id={id}
          dir="ltr"
          inputMode={decimal ? "decimal" : "numeric"}
          className="w-28 tabular-nums"
          isInvalid={Boolean(error)}
          {...input}
        />
        <span className="type-body-sm text-fg-secondary">
          {unit}
        </span>
      </div>
    </FormField>
  );
}
