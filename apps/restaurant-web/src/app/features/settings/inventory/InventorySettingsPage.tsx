import {
  useEffect,
} from "react";

import {
  BellRing,
  CalendarClock,
  ExternalLink,
  FileText,
  Link2,
  TrendingDown,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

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
  useInventorySettings,
  useUpdateInventorySettings,
} from "../../inventory/batches/batches.queries";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  buildSettingsPatch,
  inventorySettingsSchema,
  type InventorySettingsValues,
} from "./inventory-settings-logic";

const QUICK_DAYS = [
  7,
  14,
  30,
  60,
] as const;

/*
 * ==========================================
 * SETTINGS — INVENTORY (/settings/inventory)
 * ==========================================
 *
 * GET / PUT /inventory/settings
 * (inv.settings.configure, Batches v1.2 §6):
 *
 * - Near-expiry alert: how many days before
 *   its date a batch counts as "near expiry"
 *   (0–3650; quick 7 / 14 / 30 / 60). Drives
 *   the batch colours and the home card.
 * - Allow negative stock: the restaurant-wide
 *   switch. Stock may go below zero only
 *   when this AND the item's own switch are
 *   on; what goes below zero has no batch.
 * - Automatic voucher for direct movements
 *   (auto_voucher_for_movements, default on):
 *   an issue / waste / adjustment / opening
 *   movement makes a POSTED voucher by itself.
 *
 * Save sends only what changed; leaving with
 * unsaved changes asks first.
 */
export function InventorySettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    i18n,
  } =
    useTranslation();

  const query =
    useInventorySettings();

  const update =
    useUpdateInventorySettings();

  const settings =
    query.data;

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<InventorySettingsValues>({
      schema:
        inventorySettingsSchema,
      defaultValues: {
        nearExpiryAlertDays: "",
        allowNegativeStock: false,
        autoVoucherForMovements: true,
      },
    });

  /*
   * Load / reload: the form follows the
   * saved settings.
   */
  useEffect(() => {
    if (settings) {
      form.reset({
        nearExpiryAlertDays: String(
          settings.nearExpiryAlertDays,
        ),
        allowNegativeStock:
          settings.allowNegativeStock,
        autoVoucherForMovements:
          settings.autoVoucherForMovements,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const values =
    useWatch({
      control:
        form.control,
    }) as InventorySettingsValues;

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

        if (
          Object.keys(patch)
            .length === 0
        ) {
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
          <FormAlertBox alert={alert} />

          {/* Near-expiry alert */}
          <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
            <header className="flex items-start gap-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
                <BellRing
                  aria-hidden="true"
                  className="size-4"
                />
              </span>
              <div>
                <h2 className="type-body font-semibold text-fg">
                  {t("settings.nearExpiry.title")}
                </h2>
                <p className="type-body-sm text-fg-secondary">
                  {t("settings.nearExpiry.description")}
                </p>
              </div>
            </header>

            <FormField
              id="settings-near-expiry"
              label={t("settings.nearExpiry.label")}
              required
              description={t(
                "settings.nearExpiry.hint",
                {
                  count:
                    Number(
                      values.nearExpiryAlertDays,
                    ) || 0,
                },
              )}
              error={fieldErrorText(
                errors.nearExpiryAlertDays,
                t,
              )}
            >
              <div className="space-y-2">
                <Input
                  id="settings-near-expiry"
                  inputMode="numeric"
                  dir="ltr"
                  autoComplete="off"
                  className="max-w-40 tabular-nums"
                  isInvalid={Boolean(
                    errors.nearExpiryAlertDays,
                  )}
                  {...form.register(
                    "nearExpiryAlertDays",
                  )}
                />
                <div
                  role="group"
                  aria-label={t(
                    "settings.nearExpiry.quick",
                  )}
                  className="flex flex-wrap gap-2"
                >
                  {QUICK_DAYS.map(
                    (days) => (
                      <ChoiceChip
                        key={days}
                        icon={<CalendarClock />}
                        selected={
                          values.nearExpiryAlertDays ===
                          String(days)
                        }
                        onClick={() =>
                          form.setValue(
                            "nearExpiryAlertDays",
                            String(days),
                            {
                              shouldDirty: true,
                              shouldValidate: true,
                            },
                          )
                        }
                      >
                        {t(
                          "batches.filters.withinDays",
                          {
                            count: days,
                          },
                        )}
                      </ChoiceChip>
                    ),
                  )}
                </div>
              </div>
            </FormField>
          </div>

          {/* Negative stock */}
          <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
            <Controller
              control={form.control}
              name="allowNegativeStock"
              render={({ field }) => (
                <label className="flex items-start justify-between gap-4">
                  <span className="flex items-start gap-3">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-info/15 text-info">
                      <TrendingDown
                        aria-hidden="true"
                        className="size-4"
                      />
                    </span>
                    <span>
                      <span className="block type-body font-semibold text-fg">
                        {t("settings.negative.title")}
                      </span>
                      <span className="block type-body-sm text-fg-secondary">
                        {field.value
                          ? t("settings.negative.on")
                          : t("settings.negative.off")}
                      </span>
                    </span>
                  </span>
                  <Switch
                    checked={field.value}
                    onCheckedChange={
                      field.onChange
                    }
                  />
                </label>
              )}
            />
            {values.allowNegativeStock && (
              <InfoBanner
                tone="warning"
                icon={<TriangleAlert />}
                title={t("settings.negative.bothTitle")}
                description={t(
                  "settings.negative.bothDescription",
                )}
              />
            )}
          </div>

          {/* Automatic voucher for direct movements (2026-11-19) */}
          <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
            <Controller
              control={form.control}
              name="autoVoucherForMovements"
              render={({ field }) => (
                <label className="flex items-start justify-between gap-4">
                  <span className="flex items-start gap-3">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
                      <FileText
                        aria-hidden="true"
                        className="size-4"
                      />
                    </span>
                    <span>
                      <span className="block type-body font-semibold text-fg">
                        {t("settings.autoVoucher.title")}
                      </span>
                      <span className="block type-body-sm text-fg-secondary">
                        {field.value
                          ? t("settings.autoVoucher.on")
                          : t("settings.autoVoucher.off")}
                      </span>
                    </span>
                  </span>
                  <Switch
                    checked={field.value}
                    onCheckedChange={
                      field.onChange
                    }
                  />
                </label>
              )}
            />
          </div>

          {/* Supply links mode (after-test §D) — changed on its own page */}
          {settings.supplyLinkMode && (
            <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:shadow-none">
              <span className="flex items-start gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
                  <Link2
                    aria-hidden="true"
                    className="size-4"
                  />
                </span>
                <span>
                  <span className="block type-body font-semibold text-fg">
                    {t("supplyLinks.mode.label")}
                    {": "}
                    {t(`supplyLinks.mode.${settings.supplyLinkMode}.title`)}
                  </span>
                  <span className="block type-body-sm text-fg-secondary">
                    {t(`supplyLinks.mode.${settings.supplyLinkMode}.description`)}
                  </span>
                </span>
              </span>
              <Link
                to="/inventory/supply-links"
                className="inline-flex shrink-0 items-center gap-1 type-body-sm font-semibold text-brand-primary hover:underline"
              >
                {t("supplyLinks.openPage")}
                <ExternalLink
                  aria-hidden="true"
                  className="size-3.5"
                />
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="type-caption text-fg-muted">
              {settings.updatedAt
                ? t("settings.updatedAt", {
                    when: formatDateTime(
                      settings.updatedAt,
                      i18n.resolvedLanguage ??
                        "en",
                    ),
                  })
                : t("settings.neverUpdated")}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={
                  !isDirty ||
                  isSubmitting
                }
                onClick={() =>
                  form.reset()
                }
              >
                {t("settings.discard")}
              </Button>
              <Button
                type="submit"
                disabled={!isDirty}
                isLoading={isSubmitting}
                loadingText={t("common.saving")}
              >
                {t("common.save")}
              </Button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
