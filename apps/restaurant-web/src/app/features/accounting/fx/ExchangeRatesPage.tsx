import {
  useMemo,
  useState,
} from "react";

import {
  CircleAlert,
  Coins,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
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
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  buttonVariants,
  toast,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  fieldErrorText,
  formatDay,
  todayDay,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  FX,
} from "../accounting-permissions";

import {
  currencyTone,
  formatFxRate,
  fxSettingsSchema,
  inverseRate,
  manualRateSchema,
  toManualRate,
  type FxSettingsValues,
  type ManualRateValues,
} from "./fx-logic";

import {
  useCreateFxRate,
  useDeleteFxRate,
  useFetchFxNow,
  useFxRates,
  useFxStatus,
  usePutFxSettings,
} from "./fx.queries";

import type {
  FxCurrency,
  FxRate,
  FxStatus,
  RateSource,
} from "./fx.types";

/*
 * ==========================================
 * EXCHANGE RATES — /accounting/exchange-rates
 * ==========================================
 *
 * ACC-FX §2, §6. The books are in the
 * restaurant's currency; a branch in another
 * currency is converted on the day of each
 * entry. Here:
 *
 * - a card per foreign currency: the last
 *   rate, its day and where it came from; red
 *   when entries in it are stopped (no rate,
 *   or older than the limit)
 * - "Fetch now", a manual rate (it replaces
 *   the fetched one for that day), settings
 * - every rate, newest first; one not used
 *   by an entry can be deleted
 *
 * View: org.fx_rate.view. Change:
 * org.fx_rate.manage.
 */
const PAGE_SIZE = 20;

const ALL = "__all__";

function useCurrencyName() {
  return (code: string): string => {
    try {
      return new Intl.DisplayNames([i18n.resolvedLanguage ?? "en"], { type: "currency" }).of(code) ?? code;
    } catch {
      return code;
    }
  };
}

function ManualRateSheet({
  status,
  preset,
  onOpenChange,
}: {
  status: FxStatus;
  preset: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const currencyName =
    useCurrencyName();

  const today =
    todayDay();

  const create =
    useCreateFxRate();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ManualRateValues>({
      schema: manualRateSchema(today),
      defaultValues: {
        currency: preset ?? (status.currencies.length === 1 ? status.currencies[0]!.code : ""),
        direction: "base_to_foreign",
        rate: "",
        date: today,
      },
      fieldCodes: {
        FX_RATE_FUTURE_DATE: "date",
        FX_PAIR_NOT_BASE: "currency",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as ManualRateValues;

  const typed =
    Number((values.rate ?? "").replace(",", "."));

  const other =
    values.currency || "…";

  const [left, right] =
    values.direction === "base_to_foreign" ? [status.base, other] : [other, status.base];

  const onSubmit =
    submit(async (form_) => {
      await create.mutateAsync(toManualRate(status.base, form_, today));
      toast.success(t("fx.form.saved", { currency: form_.currency }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("fx.form.title")}
      description={t("fx.form.description")}
      submitLabel={t("fx.form.save")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <Controller
        control={form.control}
        name="currency"
        render={({ field }) => (
          <FormField
            id="fx-currency"
            label={t("fx.form.currency")}
            required
            error={fieldErrorText(errors.currency, t)}
          >
            <Select
              aria-label={t("fx.form.currency")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              placeholder={t("fx.form.pickCurrency")}
              isInvalid={Boolean(errors.currency)}
              options={status.currencies.map((currency) => ({ value: currency.code, label: `${currencyName(currency.code)} (${currency.code})` }))}
            />
          </FormField>
        )}
      />

      <Controller
        control={form.control}
        name="direction"
        render={({ field }) => (
          <FormField
            id="fx-direction"
            label={t("fx.form.direction")}
            description={t("fx.form.directionHint")}
          >
            <SegmentedControl
              aria-label={t("fx.form.direction")}
              dir="ltr"
              value={field.value}
              onValueChange={field.onChange}
              options={[
                { value: "base_to_foreign", label: `1 ${status.base} = ? ${other}` },
                { value: "foreign_to_base", label: `1 ${other} = ? ${status.base}` },
              ]}
            />
          </FormField>
        )}
      />

      <FormField
        id="fx-rate"
        label={t("fx.form.rate")}
        required
        error={fieldErrorText(errors.rate, t)}
      >
        <div
          dir="ltr"
          className="flex items-center gap-2"
        >
          <span className="shrink-0 font-medium text-fg-secondary">1 {left} =</span>
          <Input
            id="fx-rate"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            className="w-40"
            isInvalid={Boolean(errors.rate)}
            {...form.register("rate")}
          />
          <span className="shrink-0 font-medium text-fg-secondary">{right}</span>
        </div>
      </FormField>

      {typed > 0 && values.currency && (
        <p
          dir="ltr"
          className="rounded-card bg-surface-muted/60 p-3 text-center type-body-sm text-fg-secondary"
        >
          1 {right} = {formatFxRate(inverseRate(typed), locale)} {left}
        </p>
      )}

      <FormField
        id="fx-date"
        label={t("fx.form.date")}
        description={t("fx.form.dateHint")}
        required
        error={fieldErrorText(errors.date, t)}
      >
        <Input
          id="fx-date"
          type="date"
          max={today}
          isInvalid={Boolean(errors.date)}
          {...form.register("date")}
        />
      </FormField>
    </FormSheet>
  );
}

function SettingsSheet({
  status,
  onOpenChange,
}: {
  status: FxStatus;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const put =
    usePutFxSettings();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<FxSettingsValues>({
      schema: fxSettingsSchema,
      defaultValues: {
        autoFetch: status.autoFetch,
        intervalHours: String(status.intervalHours),
        maxStaleDays: String(status.maxStaleDays),
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const auto =
    useWatch({ control: form.control, name: "autoFetch" });

  const onSubmit =
    submit(async (values) => {
      await put.mutateAsync({
        auto_fetch: values.autoFetch,
        fetch_interval_hours: Number(values.intervalHours),
        max_stale_days: Number(values.maxStaleDays),
      });
      toast.success(t("fx.settings.saved"));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("fx.settings.title")}
      description={t("fx.settings.description")}
      submitLabel={t("fx.form.save")}
      submitDisabled={!isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <Controller
        control={form.control}
        name="autoFetch"
        render={({ field }) => (
          <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
            <span>
              <span className="block font-medium text-fg">{t("fx.settings.autoFetch")}</span>
              <span className="type-caption text-fg-muted">{t("fx.settings.autoFetchHint", { provider: status.provider ?? "—" })}</span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          </label>
        )}
      />
      {auto && (
        <FormField
          id="fx-interval"
          label={t("fx.settings.interval")}
          description={t("fx.settings.intervalHint")}
          error={fieldErrorText(errors.intervalHours, t)}
        >
          <Input
            id="fx-interval"
            dir="ltr"
            inputMode="numeric"
            className="w-24"
            isInvalid={Boolean(errors.intervalHours)}
            {...form.register("intervalHours")}
          />
        </FormField>
      )}
      <FormField
        id="fx-stale-days"
        label={t("fx.settings.staleDays")}
        description={t("fx.settings.staleDaysHint")}
        error={fieldErrorText(errors.maxStaleDays, t)}
      >
        <Input
          id="fx-stale-days"
          dir="ltr"
          inputMode="numeric"
          className="w-24"
          isInvalid={Boolean(errors.maxStaleDays)}
          {...form.register("maxStaleDays")}
        />
      </FormField>
    </FormSheet>
  );
}

function CurrencyCard({
  currency,
  base,
  canManage,
  onEnter,
}: {
  currency: FxCurrency;
  base: string;
  canManage: boolean;
  onEnter: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const currencyName =
    useCurrencyName();

  const tone =
    currencyTone(currency);

  const border = {
    danger: "border-danger/50 bg-danger/5",
    warning: "border-warning/50",
    success: "border-border",
  }[tone];

  return (
    <section
      aria-label={currencyName(currency.code)}
      className={`flex flex-col gap-3 rounded-card border bg-surface p-4 ${border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-fg">{currencyName(currency.code)}</p>
          <p className="font-mono type-caption text-fg-muted">{currency.code}</p>
        </div>
        {currency.blocked ? (
          <Badge variant="danger">{t("fx.card.blocked")}</Badge>
        ) : currency.staleToday ? (
          <Badge variant="warning">{t("fx.card.staleToday")}</Badge>
        ) : (
          <Badge variant="success">{t("fx.card.upToDate")}</Badge>
        )}
      </div>

      {currency.rateToBase ? (
        <div
          dir="ltr"
          className="space-y-0.5"
        >
          <p className="type-section-title font-bold text-fg">
            1 {currency.code} = {formatFxRate(currency.rateToBase, locale)} {base}
          </p>
          <p className="type-caption text-fg-muted">
            1 {base} = {formatFxRate(inverseRate(currency.rateToBase), locale)} {currency.code}
          </p>
        </div>
      ) : (
        <p className="type-body-sm font-medium text-danger">{t("fx.card.noRate")}</p>
      )}

      {currency.date && (
        <p className="type-caption text-fg-secondary">
          <bdi>{formatDay(currency.date, locale)}</bdi> · {t(`fx.source.${currency.source ?? "api"}`)}
        </p>
      )}

      {currency.blocked && <p className="type-caption text-danger">{t("fx.card.blockedHint", { currency: currency.code })}</p>}

      {canManage && (
        <Button
          size="sm"
          variant={currency.blocked ? "primary" : "outline"}
          className="mt-auto self-start"
          onClick={onEnter}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("fx.card.enterRate")}
        </Button>
      )}
    </section>
  );
}

export function ExchangeRatesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canManage =
    useCan(FX.manage);

  const status =
    useFxStatus();

  const list =
    useListUrlState(["currency", "source", "from", "to"]);

  const rates =
    useFxRates({
      currency: list.filters.currency,
      source: list.filters.source as RateSource | undefined,
      from: list.filters.from,
      to: list.filters.to,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const fetchNow =
    useFetchFxNow();

  const remove =
    useDeleteFxRate();

  const errorToast =
    useErrorToast();

  const [
    entering,
    setEntering,
  ] =
    useState<{ currency: string | null } | null>(null);

  const [
    settingsOpen,
    setSettingsOpen,
  ] =
    useState(false);

  const [
    deleting,
    setDeleting,
  ] =
    useState<FxRate | null>(null);

  const data =
    status.data;

  const rows =
    rates.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((rates.data?.total ?? 0) / PAGE_SIZE));

  const columns =
    useMemo<DataTableColumnDef<FxRate>[]>(
      () => [
        {
          id: "date",
          header: t("fx.history.date"),
          cell: ({ row }) => <bdi className="font-medium text-fg">{formatDay(row.original.date, locale)}</bdi>,
        },
        {
          id: "rate",
          header: t("fx.history.rate"),
          cell: ({ row }) => (
            <bdi
              dir="ltr"
              className="font-mono type-body-sm"
            >
              1 {row.original.from} = {formatFxRate(row.original.rate, locale)} {row.original.to}
            </bdi>
          ),
        },
        {
          id: "source",
          header: t("fx.history.source"),
          cell: ({ row }) => <Badge variant={row.original.source === "manual" ? "warning" : "neutral"}>{t(`fx.source.${row.original.source}`)}</Badge>,
        },
        {
          id: "by",
          header: t("fx.history.by"),
          cell: ({ row }) => (
            <span className="type-caption text-fg-secondary">
              {row.original.createdByName ?? (row.original.source === "api" ? t("fx.history.automatic") : "—")}
              {" · "}
              <bdi>{formatDateTime(row.original.createdAt, locale)}</bdi>
            </span>
          ),
        },
        ...(canManage
          ? [
              {
                id: "actions",
                header: () => <span className="sr-only">{t("fx.history.actions")}</span>,
                cell: ({ row }: { row: { original: FxRate } }) => (
                  <IconButton
                    aria-label={t("fx.history.delete", { date: formatDay(row.original.date, locale) })}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => setDeleting(row.original)}
                  />
                ),
              } satisfies DataTableColumnDef<FxRate>,
            ]
          : []),
      ],
      [t, locale, canManage],
    );

  if (status.isPending) {
    return <Skeleton className="h-96 w-full" />;
  }

  const actions =
    canManage && data ? (
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={fetchNow.isPending || data.currencies.length === 0}
          onClick={() => {
            fetchNow
              .mutateAsync(undefined)
              .then((result) =>
                toast.success(
                  t("fx.fetch.done", { count: result.saved.length }) +
                    (result.kept_manual.length ? ` ${t("fx.fetch.keptManual", { list: result.kept_manual.join(", ") })}` : "") +
                    (result.missing.length ? ` ${t("fx.fetch.missing", { list: result.missing.join(", ") })}` : ""),
                ),
              )
              .catch(errorToast);
          }}
        >
          <RefreshCw
            aria-hidden="true"
            className={`size-4 ${fetchNow.isPending ? "animate-spin" : ""}`}
          />
          {fetchNow.isPending ? t("fx.fetch.running") : t("fx.fetch.now")}
        </Button>
        <Button
          variant="outline"
          onClick={() => setSettingsOpen(true)}
        >
          <Settings2
            aria-hidden="true"
            className="size-4"
          />
          {t("fx.settings.open")}
        </Button>
        <Button
          disabled={data.currencies.length === 0}
          onClick={() => setEntering({ currency: null })}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("fx.form.open")}
        </Button>
      </div>
    ) : undefined;

  return (
    <>
      <ListPageTemplate
        title={t("fx.title")}
        description={t("fx.description", { base: data?.base ?? "—" })}
        total={rates.data?.total}
        primaryAction={actions}
        summary={
          data && (
            <div className="space-y-4">
              {data.lastFetchStatus === "failed" && (
                <InfoBanner
                  tone="danger"
                  icon={<CircleAlert />}
                  title={t("fx.fetch.failedTitle", { provider: data.provider ?? "—" })}
                  description={data.lastFetchError ?? undefined}
                />
              )}
              {data.staleEntries > 0 && (
                <InfoBanner
                  tone="warning"
                  icon={<TriangleAlert />}
                  title={t("fx.staleEntries", { count: data.staleEntries })}
                  action={
                    <Link
                      to="/accounting/journal-entries?fx=stale"
                      className={buttonVariants({ size: "sm", variant: "outline" })}
                    >
                      {t("fx.showStaleEntries")}
                    </Link>
                  }
                />
              )}
              <p className="type-caption text-fg-muted">
                {data.autoFetch ? t("fx.autoOn", { count: data.intervalHours, provider: data.provider ?? "—" }) : t("fx.autoOff")}
                {" · "}
                {t("fx.staleLimit", { count: data.maxStaleDays })}
                {data.lastFetchAt && (
                  <>
                    {" · "}
                    <bdi>{t("fx.lastFetch", { at: formatDateTime(data.lastFetchAt, locale) })}</bdi>
                  </>
                )}
              </p>
              {data.currencies.length === 0 ? (
                <div className="rounded-card border border-border bg-surface">
                  <EmptyState
                    icon={
                      <Coins
                        aria-hidden="true"
                        className="size-6"
                      />
                    }
                    title={t("fx.noForeign", { base: data.base })}
                    description={t("fx.noForeignHint")}
                  />
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {data.currencies.map((currency) => (
                    <CurrencyCard
                      key={currency.code}
                      currency={currency}
                      base={data.base}
                      canManage={canManage}
                      onEnter={() => setEntering({ currency: currency.code })}
                    />
                  ))}
                </div>
              )}
              <h2 className="pt-2 type-label font-semibold text-fg">{t("fx.history.title")}</h2>
            </div>
          )
        }
        filters={
          <div className="grid gap-3 sm:grid-cols-4">
            <FormField
              id="fx-filter-currency"
              label={t("fx.form.currency")}
              className="gap-1"
            >
              <Select
                aria-label={t("fx.form.currency")}
                dir={i18n.dir()}
                value={list.filters.currency ?? ALL}
                onValueChange={(value) => list.setFilter("currency", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("fx.history.allCurrencies") }, ...(data?.currencies ?? []).map((currency) => ({ value: currency.code, label: currency.code }))]}
              />
            </FormField>
            <FormField
              id="fx-filter-source"
              label={t("fx.history.source")}
              className="gap-1"
            >
              <Select
                aria-label={t("fx.history.source")}
                dir={i18n.dir()}
                value={list.filters.source ?? ALL}
                onValueChange={(value) => list.setFilter("source", value === ALL ? null : value)}
                options={[
                  { value: ALL, label: t("fx.history.allSources") },
                  { value: "api", label: t("fx.source.api") },
                  { value: "manual", label: t("fx.source.manual") },
                ]}
              />
            </FormField>
            <FormField
              id="fx-filter-from"
              label={t("entries.filters.from")}
              className="gap-1"
            >
              <Input
                id="fx-filter-from"
                type="date"
                value={list.filters.from ?? ""}
                max={list.filters.to || undefined}
                onChange={(event) => list.setFilter("from", event.target.value || null)}
              />
            </FormField>
            <FormField
              id="fx-filter-to"
              label={t("entries.filters.to")}
              className="gap-1"
            >
              <Input
                id="fx-filter-to"
                type="date"
                value={list.filters.to ?? ""}
                min={list.filters.from || undefined}
                onChange={(event) => list.setFilter("to", event.target.value || null)}
              />
            </FormField>
          </div>
        }
        status={rates.isPending ? "loading" : rates.isError || status.isError ? "error" : "ready"}
        error={rates.error ?? status.error}
        onRetry={() => {
          void status.refetch();
          void rates.refetch();
        }}
        isFiltered={Boolean(list.filters.currency || list.filters.source || list.filters.from || list.filters.to)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Coins
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("fx.history.empty"),
          description: t("fx.history.emptyHint"),
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <div className="hidden md:block">
          <DataTable
            data={rows}
            columns={columns}
            enableSorting={false}
            className="rounded-none border-0"
          />
        </div>
        <ul className="divide-y divide-table-divider md:hidden">
          {rows.map((rate) => (
            <li
              key={rate.id}
              className="flex items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <bdi
                  dir="ltr"
                  className="block font-mono type-body-sm font-medium text-fg"
                >
                  1 {rate.from} = {formatFxRate(rate.rate, locale)} {rate.to}
                </bdi>
                <p className="type-caption text-fg-muted">
                  <bdi>{formatDay(rate.date, locale)}</bdi> · {t(`fx.source.${rate.source}`)}
                </p>
              </div>
              {canManage && (
                <IconButton
                  aria-label={t("fx.history.delete", { date: formatDay(rate.date, locale) })}
                  variant="ghost"
                  icon={<Trash2 />}
                  onClick={() => setDeleting(rate)}
                />
              )}
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {entering && data && (
        <ManualRateSheet
          status={data}
          preset={entering.currency}
          onOpenChange={(open) => {
            if (!open) {
              setEntering(null);
            }
          }}
        />
      )}

      {settingsOpen && data && (
        <SettingsSheet
          status={data}
          onOpenChange={setSettingsOpen}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          title={t("fx.history.deleteTitle", { date: formatDay(deleting.date, locale) })}
          description={t("fx.history.deleteDescription")}
          cancelLabel={t("fx.form.cancel")}
          confirmLabel={t("fx.history.deleteConfirm")}
          confirmLoadingLabel={t("fx.form.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("fx.history.deleted"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </>
  );
}
