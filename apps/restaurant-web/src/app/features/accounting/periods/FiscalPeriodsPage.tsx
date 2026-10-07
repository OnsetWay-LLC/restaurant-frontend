import {
  useState,
  type ReactNode,
} from "react";

import {
  CalendarCog,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  Settings2,
  UserCheck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  EmptyState,
  ErrorState,
  IconButton,
  InfoBanner,
  PageHeader,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  formatMonth,
  todayDay,
} from "../../../lib/calendar-day";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
  usePeriods,
  useUpdateAccountingSettings,
} from "../accounting.queries";

import type {
  Period,
} from "../accounting.types";

import {
  PeriodStateBadge,
} from "../components/accounting-ui";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  ClosePeriodDialog,
  ReopenPeriodDialog,
} from "./PeriodDialogs";

/*
 * ==========================================
 * FISCAL YEAR & PERIODS — /accounting/periods
 * ==========================================
 *
 * GET /accounting/settings (acc.period.view)
 * - start month: set once (locked after the
 *   periods exist — FISCAL_YEAR_START_LOCKED)
 * - self-approval switch (acc.settings
 *   .configure): saved on toggle
 * - grace: 2 months after a period ends
 *
 * GET /accounting/periods?fiscal_year=
 * - year ‹ 2026 › (a year without entries
 *   may have no periods yet)
 * - 12 months: open / closed / locked, "can
 *   post until …"
 * - Close (acc.period.update, ended months
 *   only) · Reopen (acc.period.approve,
 *   closed and not locked)
 * - no fiscal year yet (422) → link to set
 *   it up on the chart page
 */
export function FiscalPeriodsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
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

  const canConfigure =
    useCan(ACC.settingsConfigure);

  const canClose =
    useCan(ACC.periodUpdate);

  const canReopen =
    useCan(ACC.periodApprove);

  const settings =
    useAccountingSettings();

  const saveSettings =
    useUpdateAccountingSettings();

  const showError =
    useAccountingErrorToast();

  const [
    year,
    setYear,
  ] =
    useState<number | undefined>(
      undefined,
    );

  const periods =
    usePeriods(
      year,
      Boolean(
        settings.data?.isConfigured,
      ),
    );

  const shownYear =
    periods.data?.fiscalYear ??
    year ??
    settings.data
      ?.currentFiscalYear ??
    new Date().getFullYear();

  const [
    closing,
    setClosing,
  ] =
    useState<Period | null>(null);

  const [
    reopening,
    setReopening,
  ] =
    useState<Period | null>(null);

  const today =
    todayDay();

  const notConfigured =
    settings.data &&
    !settings.data.isConfigured;

  const periodsError =
    periods.isError
      ? toApiError(periods.error)
      : null;

  const startMonthName =
    settings.data?.startMonth
      ? new Intl.DateTimeFormat(
          locale,
          {
            month: "long",
            timeZone: "UTC",
          },
        ).format(
          new Date(
            Date.UTC(
              2026,
              settings.data.startMonth - 1,
              1,
            ),
          ),
        )
      : "—";

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("periods.title")}
        description={t(
          "periods.description",
        )}
      />

      {settings.isPending ? (
        <Skeleton className="h-32 rounded-card" />
      ) : settings.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void settings.refetch();
            }}
          />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          <SettingTile
            icon={<CalendarCog />}
            label={t("settings.startMonth")}
            value={startMonthName}
            hint={
              settings.data.isConfigured
                ? t("settings.startMonthLocked")
                : t("settings.startMonthNotSet")
            }
            locked={
              settings.data.isConfigured
            }
          />
          <SettingTile
            icon={<CalendarRange />}
            label={t("settings.grace")}
            value={t("settings.graceValue", {
              count:
                settings.data.graceMonths,
            })}
            hint={t("settings.graceHint")}
          />
          <div className="flex items-start justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3.5 shadow-xs dark:bg-surface-muted/40 dark:shadow-none">
            <div className="flex min-w-0 items-start gap-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
                <UserCheck
                  aria-hidden="true"
                  className="size-4"
                />
              </span>
              <div className="min-w-0">
                <p className="type-body-sm font-semibold text-fg">
                  {t("settings.selfApproval.title")}
                </p>
                <p className="type-caption text-fg-secondary">
                  {settings.data
                    .allowSelfApproval
                    ? t("settings.selfApproval.on")
                    : t("settings.selfApproval.off")}
                </p>
              </div>
            </div>
            <Switch
              aria-label={t(
                "settings.selfApproval.title",
              )}
              checked={
                settings.data
                  .allowSelfApproval
              }
              disabled={
                !canConfigure ||
                saveSettings.isPending
              }
              onCheckedChange={(checked) =>
                saveSettings.mutate(
                  {
                    allow_self_approval:
                      checked,
                  },
                  {
                    onSuccess: () =>
                      toast.success(
                        t("settings.saved"),
                      ),
                    onError: showError,
                  },
                )
              }
            />
          </div>
        </div>
      )}

      {notConfigured ? (
        <InfoBanner
          tone="warning"
          icon={<Settings2 />}
          title={t("periods.notConfigured.title")}
          description={t(
            "periods.notConfigured.description",
          )}
          action={
            <Link
              to="/accounting/accounts"
              className={buttonVariants({
                size: "sm",
                variant: "outline",
              })}
            >
              {t("periods.notConfigured.action")}
            </Link>
          }
        />
      ) : settings.data ? (
        <section
          aria-labelledby="periods-year"
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="periods-year"
              className="type-body font-semibold text-fg"
            >
              {t("periods.year", {
                year: shownYear,
              })}
              {periods.data && (
                <span className="ms-2 type-caption font-normal text-fg-muted">
                  <bdi>
                    {formatDay(
                      periods.data.startDate,
                      locale,
                    )}
                  </bdi>
                  {" – "}
                  <bdi>
                    {formatDay(
                      periods.data.endDate,
                      locale,
                    )}
                  </bdi>
                </span>
              )}
            </h2>
            <div className="flex gap-1">
              <IconButton
                variant="outline"
                size="sm"
                aria-label={t(
                  "periods.previousYear",
                )}
                icon={
                  <ChevronLeft
                    aria-hidden="true"
                    className="rtl:rotate-180"
                  />
                }
                onClick={() =>
                  setYear(shownYear - 1)
                }
              />
              <IconButton
                variant="outline"
                size="sm"
                aria-label={t(
                  "periods.nextYear",
                )}
                disabled={
                  shownYear >=
                  (settings.data
                    .currentFiscalYear ??
                    shownYear)
                }
                icon={
                  <ChevronRight
                    aria-hidden="true"
                    className="rtl:rotate-180"
                  />
                }
                onClick={() =>
                  setYear(shownYear + 1)
                }
              />
            </div>
          </div>

          {periods.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from(
                { length: 6 },
                (_, index) => (
                  <Skeleton
                    key={index}
                    className="h-32 rounded-card"
                  />
                ),
              )}
            </div>
          ) : periods.isError ? (
            periodsError?.code ===
            "FISCAL_YEAR_NOT_CONFIGURED" ? (
              <InfoBanner
                tone="warning"
                icon={<Settings2 />}
                title={t("periods.notConfigured.title")}
              />
            ) : (
              <ErrorState
                title={tCommon("composite.errorTitle")}
                description={tCommon(
                  "composite.errorDescription",
                )}
                retryLabel={tCommon("composite.retry")}
                onRetry={() => {
                  void periods.refetch();
                }}
              />
            )
          ) : periods.data.periods.length === 0 ? (
            <div className="rounded-card border border-dashed border-border py-10">
              <EmptyState
                icon={
                  <CalendarRange
                    aria-hidden="true"
                    className="size-6"
                  />
                }
                title={t("periods.emptyTitle")}
                description={t(
                  "periods.emptyDescription",
                )}
              />
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {periods.data.periods.map(
                (period) => {
                  const ended =
                    period.endDate <
                    today;

                  const current =
                    period.startDate <=
                      today &&
                    today <=
                      period.endDate;

                  return (
                    <li
                      key={period.id}
                      className={`
                        flex
                        flex-col
                        gap-3
                        rounded-card
                        border
                        bg-surface
                        p-4
                        shadow-xs
                        dark:shadow-none
                        ${
                          current
                            ? "border-brand-primary/50 ring-1 ring-brand-primary/20"
                            : "border-border"
                        }
                      `}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
                            {t("periods.number", {
                              number:
                                period.number,
                            })}
                            {current && (
                              <span className="ms-2 text-brand-primary">
                                {t("periods.current")}
                              </span>
                            )}
                          </p>
                          <p className="truncate type-body font-semibold text-fg">
                            {formatMonth(
                              period.startDate,
                              locale,
                            )}
                          </p>
                        </div>
                        <PeriodStateBadge
                          state={period.state}
                        />
                      </div>

                      <p className="type-caption text-fg-secondary">
                        {period.state ===
                        "locked"
                          ? t("periods.lockedSince", {
                              date: formatDay(
                                period.editableUntil,
                                locale,
                              ),
                            })
                          : t("periods.editableUntil", {
                              date: formatDay(
                                period.editableUntil,
                                locale,
                              ),
                            })}
                      </p>

                      {period.reopenReason &&
                        period.state ===
                          "open" && (
                          <p className="type-caption italic text-fg-muted">
                            {t("periods.reopenedBecause", {
                              reason:
                                period.reopenReason,
                            })}
                          </p>
                        )}

                      <div className="mt-auto flex flex-wrap gap-2">
                        {period.state ===
                          "open" &&
                          canClose &&
                          ended && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setClosing(
                                  period,
                                )
                              }
                            >
                              <Lock
                                aria-hidden="true"
                                className="size-4"
                              />
                              {t("periods.close.action")}
                            </Button>
                          )}
                        {period.state ===
                          "closed" &&
                          canReopen && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setReopening(
                                  period,
                                )
                              }
                            >
                              <LockOpen
                                aria-hidden="true"
                                className="size-4"
                              />
                              {t("periods.reopen.action")}
                            </Button>
                          )}
                      </div>
                    </li>
                  );
                },
              )}
            </ul>
          )}
        </section>
      ) : null}

      {closing && (
        <ClosePeriodDialog
          period={closing}
          locale={locale}
          onOpenChange={(open) => {
            if (!open) {
              setClosing(null);
            }
          }}
        />
      )}

      {reopening && (
        <ReopenPeriodDialog
          period={reopening}
          locale={locale}
          onOpenChange={(open) => {
            if (!open) {
              setReopening(null);
            }
          }}
        />
      )}
    </section>
  );
}

function SettingTile({
  icon,
  label,
  value,
  hint,
  locked = false,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  locked?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-card border border-border bg-surface px-4 py-3.5 shadow-xs dark:bg-surface-muted/40 dark:shadow-none">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
          {label}
        </p>
        <p className="flex items-center gap-1.5 truncate type-body font-semibold text-fg">
          {value}
          {locked && (
            <Lock
              aria-hidden="true"
              className="size-3.5 text-fg-muted"
            />
          )}
        </p>
        <p className="type-caption text-fg-secondary">
          {hint}
        </p>
      </div>
    </div>
  );
}
