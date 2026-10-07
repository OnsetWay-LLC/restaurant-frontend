import {
  useState,
  type ReactNode,
} from "react";

import {
  CalendarRange,
  CheckCircle2,
  Circle,
  FolderTree,
  LayoutTemplate,
  Lock,
  Sparkles,
  SquareDashed,
  TriangleAlert,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
  Select,
  SelectableCardGroup,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useAccountingSettings,
  useInitializeChart,
  useUpdateAccountingSettings,
} from "../accounting.queries";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

/*
 * The ready-made restaurant chart (§3.3), to
 * show people what they'll get.
 */
const TEMPLATE_PREVIEW = [
  "assets",
  "liabilities",
  "equity",
  "revenue",
  "expenses",
] as const;

/*
 * ==========================================
 * ACCOUNTING — FIRST-TIME SETUP (§3.3, §5)
 * ==========================================
 *
 *   1  Chart of accounts
 *      ○ Ready-made for restaurants (27
 *        accounts + every system mapping)
 *      ○ Build your own (the 5 main
 *        accounts; you add and map the rest)
 *      [Create chart]   (…configure)
 *      Nothing is picked for people: the
 *      button waits for a choice, then asks
 *      to confirm — it can't be undone
 *      (CHART_ALREADY_INITIALIZED).
 *
 *   2  Fiscal year
 *      Starts in [January ▾]  — locked once
 *      saved (the 12 periods are created)
 *      ☐ Let people approve their own entries
 *      [Save]           (acc.settings.configure)
 *
 * Shown on the chart page while the chart
 * isn't set up, and step 2 while the fiscal
 * year isn't. Without the right permission a
 * step says who can do it.
 */
export function AccountingSetup({
  chartReady,
}: {
  chartReady: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const canConfigureChart =
    useCan(ACC.chartConfigure);

  const canConfigureSettings =
    useCan(ACC.settingsConfigure);

  const canViewSettings =
    useCan(ACC.periodView);

  const settings =
    useAccountingSettings(
      canViewSettings,
    );

  const initialize =
    useInitializeChart();

  const saveSettings =
    useUpdateAccountingSettings();

  const showError =
    useAccountingErrorToast();

  const [
    mode,
    setMode,
  ] =
    useState<"template" | "empty" | "">(
      "",
    );

  const [
    confirming,
    setConfirming,
  ] =
    useState(false);

  const [
    month,
    setMonth,
  ] =
    useState("1");

  const [
    selfApproval,
    setSelfApproval,
  ] =
    useState(false);

  const yearReady =
    settings.data?.isConfigured ??
    false;

  const months =
    Array.from(
      { length: 12 },
      (_, index) => ({
        value: String(index + 1),
        label: new Intl.DateTimeFormat(
          i18n.resolvedLanguage,
          {
            month: "long",
            timeZone: "UTC",
          },
        ).format(
          new Date(
            Date.UTC(2026, index, 1),
          ),
        ),
      }),
    );

  return (
    <section
      aria-labelledby="accounting-setup"
      className="space-y-5 rounded-card border border-brand-primary/25 bg-surface p-5 shadow-sm sm:p-6 dark:shadow-none"
    >
      <header className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
          <Sparkles
            aria-hidden="true"
            className="size-5"
          />
        </span>
        <div>
          <h2
            id="accounting-setup"
            className="type-body font-semibold text-fg"
          >
            {t("setup.title")}
          </h2>
          <p className="type-body-sm text-fg-secondary">
            {t("setup.description")}
          </p>
        </div>
      </header>

      <ol className="space-y-4">
        {/* Step 1 */}
        <li className="rounded-card border border-border p-4">
          <StepTitle
            done={chartReady}
            number={1}
            icon={<FolderTree />}
            title={t("setup.chart.title")}
          />

          {!chartReady &&
            (canConfigureChart ? (
              <div className="mt-4 space-y-4">
                <SelectableCardGroup
                  aria-label={t("setup.chart.title")}
                  dir={i18n.dir()}
                  value={mode}
                  onValueChange={(value) =>
                    setMode(
                      value as
                        | "template"
                        | "empty",
                    )
                  }
                  className="grid gap-3 md:grid-cols-2"
                  options={[
                    {
                      value: "template",
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <LayoutTemplate
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t("setup.chart.template")}
                        </span>
                      ),
                      description: t(
                        "setup.chart.templateHint",
                      ),
                    },
                    {
                      value: "empty",
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <SquareDashed
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t("setup.chart.empty")}
                        </span>
                      ),
                      description: t(
                        "setup.chart.emptyHint",
                      ),
                    },
                  ]}
                />

                {mode === "template" && (
                  <ul className="grid gap-2 rounded-input border border-border bg-surface-muted/50 p-3 sm:grid-cols-2 lg:grid-cols-3">
                    {TEMPLATE_PREVIEW.map(
                      (group) => (
                        <li
                          key={group}
                          className="type-caption text-fg-secondary"
                        >
                          <span className="block font-semibold text-fg">
                            {t(
                              `setup.preview.${group}.title`,
                            )}
                          </span>
                          {t(
                            `setup.preview.${group}.accounts`,
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                )}

                <Button
                  disabled={!mode}
                  isLoading={
                    initialize.isPending
                  }
                  loadingText={t(
                    "common.saving",
                  )}
                  onClick={() =>
                    setConfirming(true)
                  }
                >
                  {t("setup.chart.create")}
                </Button>

                {!mode && (
                  <p className="type-caption text-fg-muted">
                    {t("setup.chart.pickFirst")}
                  </p>
                )}

                {confirming &&
                  mode && (
                    <ConfirmDialog
                      open
                      onOpenChange={
                        setConfirming
                      }
                      title={t(
                        `setup.chart.confirm.${mode}.title`,
                      )}
                      description={t(
                        `setup.chart.confirm.${mode}.description`,
                      )}
                      cancelLabel={t(
                        "common.cancel",
                      )}
                      confirmLabel={t(
                        "setup.chart.confirm.action",
                      )}
                      confirmLoadingLabel={t(
                        "common.saving",
                      )}
                      confirmVariant="primary"
                      onConfirm={async () => {
                        await initialize.mutateAsync(
                          mode,
                        );

                        toast.success(
                          t("setup.chart.done"),
                        );
                      }}
                      onConfirmError={
                        showError
                      }
                    >
                      <InfoBanner
                        tone="warning"
                        icon={<TriangleAlert />}
                        title={t(
                          "setup.chart.confirm.once",
                        )}
                      />
                    </ConfirmDialog>
                  )}
              </div>
            ) : (
              <NoPermission
                text={t("setup.chart.noPermission")}
              />
            ))}
        </li>

        {/* Step 2 */}
        <li
          className={`
            rounded-card
            border
            border-border
            p-4
            ${
              chartReady
                ? ""
                : "opacity-60"
            }
          `}
        >
          <StepTitle
            done={yearReady}
            number={2}
            icon={<CalendarRange />}
            title={t("setup.year.title")}
          />

          {chartReady &&
            !yearReady &&
            (canConfigureSettings ? (
              <div className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,16rem)_1fr] sm:items-end">
                  <div className="grid gap-1.5">
                    <p className="type-label font-medium text-fg">
                      {t("setup.year.startMonth")}
                    </p>
                    <Select
                      aria-label={t(
                        "setup.year.startMonth",
                      )}
                      dir={i18n.dir()}
                      value={month}
                      onValueChange={
                        setMonth
                      }
                      options={months}
                    />
                  </div>
                  <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3">
                    <span>
                      <span className="block type-body-sm font-medium text-fg">
                        {t("settings.selfApproval.title")}
                      </span>
                      <span className="block type-caption text-fg-secondary">
                        {selfApproval
                          ? t("settings.selfApproval.on")
                          : t("settings.selfApproval.off")}
                      </span>
                    </span>
                    <Switch
                      checked={selfApproval}
                      onCheckedChange={
                        setSelfApproval
                      }
                    />
                  </label>
                </div>

                <InfoBanner
                  tone="warning"
                  icon={<TriangleAlert />}
                  title={t("setup.year.lockTitle")}
                  description={t(
                    "setup.year.lockDescription",
                  )}
                />

                <Button
                  isLoading={
                    saveSettings.isPending
                  }
                  loadingText={t(
                    "common.saving",
                  )}
                  onClick={() => {
                    saveSettings.mutate(
                      {
                        fiscal_year_start_month:
                          Number(month),
                        allow_self_approval:
                          selfApproval,
                      },
                      {
                        onSuccess: () =>
                          toast.success(
                            t("setup.year.done"),
                          ),
                        onError: showError,
                      },
                    );
                  }}
                >
                  {t("setup.year.save")}
                </Button>
              </div>
            ) : (
              <NoPermission
                text={t("setup.year.noPermission")}
              />
            ))}
        </li>
      </ol>
    </section>
  );
}

function StepTitle({
  done,
  number,
  icon,
  title,
}: {
  done: boolean;
  number: number;
  icon: ReactNode;
  title: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <h3 className="flex items-center gap-2.5 type-body-sm font-semibold text-fg [&>svg]:size-4">
      {done ? (
        <CheckCircle2
          aria-hidden="true"
          className="size-5 text-success"
        />
      ) : (
        <Circle
          aria-hidden="true"
          className="size-5 text-fg-muted"
        />
      )}
      <span className="sr-only">
        {done
          ? t("setup.done")
          : t("setup.todo")}
      </span>
      <span className="text-brand-primary">
        {icon}
      </span>
      {number}. {title}
    </h3>
  );
}

function NoPermission({
  text,
}: {
  text: string;
}) {
  return (
    <p className="mt-3 flex items-center gap-2 type-body-sm text-fg-secondary">
      <Lock
        aria-hidden="true"
        className="size-4"
      />
      {text}
    </p>
  );
}
