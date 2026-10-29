import {
  useState,
  type ReactNode,
} from "react";

import {
  CalendarCog,
  Lock,
  ShieldCheck,
  TriangleAlert,
  UserCheck,
  Wallet,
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
  ErrorState,
  InfoBanner,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
  useUpdateAccountingSettings,
} from "../accounting.queries";

import type {
  AccountingSettings,
  PayrollPostingMode,
  UpdateAccountingSettingsDto,
} from "../accounting.types";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

/*
 * ==========================================
 * ACCOUNTING SETTINGS — /accounting/settings
 * ==========================================
 *
 * GET /accounting/settings (acc.period.view)
 * PUT /accounting/settings
 * (acc.settings.configure, whole restaurant)
 * — only what changed (NOTHING_TO_UPDATE).
 *
 * - Fiscal year starts in [month ▾] — locked
 *   once the periods exist; asks first
 * - People may approve their own entries
 * - Payroll expense goes to: each
 *   employee's branch book | the mother
 * - Protect the current accounts (1108 /
 *   2105) from manual entries
 * - Posting grace: 2 months (shown only)
 */
export function AccountingSettingsPage() {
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

  const canConfigure =
    useHeadOfficeCan(ACC.settingsConfigure);

  const canView =
    useCan(ACC.periodView);

  const settings =
    useAccountingSettings(canView);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {settings.isPending ? (
        <Skeleton className="h-80 rounded-card" />
      ) : settings.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon("composite.errorDescription")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void settings.refetch();
            }}
          />
        </div>
      ) : (
        <SettingsForm
          key={settings.data.updatedAt ?? "new"}
          settings={settings.data}
          canConfigure={canConfigure}
        />
      )}
    </section>
  );
}

function SettingsForm({
  settings,
  canConfigure,
}: {
  settings: AccountingSettings;
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const save =
    useUpdateAccountingSettings();

  const showError =
    useAccountingErrorToast();

  const [
    month,
    setMonth,
  ] =
    useState(String(settings.startMonth ?? ""));

  const [
    selfApproval,
    setSelfApproval,
  ] =
    useState(settings.allowSelfApproval);

  const [
    payroll,
    setPayroll,
  ] =
    useState<PayrollPostingMode>(settings.payrollPostingMode);

  const [
    protect,
    setProtect,
  ] =
    useState(settings.protectCurrentAccounts);

  const [
    confirming,
    setConfirming,
  ] =
    useState(false);

  const body: UpdateAccountingSettingsDto = {
    ...(!settings.isConfigured && month ? { fiscal_year_start_month: Number(month) } : {}),
    ...(selfApproval !== settings.allowSelfApproval ? { allow_self_approval: selfApproval } : {}),
    ...(payroll !== settings.payrollPostingMode ? { payroll_posting_mode: payroll } : {}),
    ...(protect !== settings.protectCurrentAccounts ? { protect_current_accounts: protect } : {}),
  };

  const dirty =
    Object.keys(body).length > 0;

  const months =
    Array.from({ length: 12 }, (_, index) => ({
      value: String(index + 1),
      label: new Intl.DateTimeFormat(i18n.resolvedLanguage, { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, index, 1))),
    }));

  const run =
    async () => {
      await save.mutateAsync(body);

      toast.success(t("settings.saved"));
    };

  const onSave =
    () => {
      if (body.fiscal_year_start_month) {
        setConfirming(true);

        return;
      }

      run().catch(showError);
    };

  const monthName =
    months.find((item) => item.value === month)?.label ?? "—";

  return (
    <div className="space-y-4">
      {!canConfigure && (
        <InfoBanner
          tone="info"
          icon={<Lock />}
          title={t("settings.readOnly")}
        />
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Row
          icon={<CalendarCog />}
          title={t("settings.startMonth")}
          hint={settings.isConfigured ? t("settings.startMonthLocked") : t("settings.startMonthHint")}
          control={
            settings.isConfigured || !canConfigure ? (
              <span className="inline-flex items-center gap-1.5 type-body-sm font-semibold text-fg">
                {monthName}
                {settings.isConfigured && (
                  <Lock
                    aria-hidden="true"
                    className="size-3.5 text-fg-muted"
                  />
                )}
              </span>
            ) : (
              <Select
                aria-label={t("settings.startMonth")}
                dir={i18n.dir()}
                value={month}
                placeholder={t("settings.pickMonth")}
                onValueChange={setMonth}
                options={months}
              />
            )
          }
        />

        <Row
          icon={<CalendarCog />}
          title={t("settings.grace")}
          hint={t("settings.graceHint")}
          control={<span className="type-body-sm font-semibold text-fg">{t("settings.graceValue", { count: settings.graceMonths })}</span>}
        />

        <Row
          icon={<UserCheck />}
          title={t("settings.selfApproval.title")}
          hint={selfApproval ? t("settings.selfApproval.on") : t("settings.selfApproval.off")}
          control={
            <Switch
              aria-label={t("settings.selfApproval.title")}
              checked={selfApproval}
              disabled={!canConfigure}
              onCheckedChange={setSelfApproval}
            />
          }
        />

        <Row
          icon={<Wallet />}
          title={t("settings.payroll.title")}
          hint={t(`settings.payroll.hint.${payroll}`)}
          control={
            <Select
              aria-label={t("settings.payroll.title")}
              dir={i18n.dir()}
              value={payroll}
              disabled={!canConfigure}
              onValueChange={(value) => setPayroll(value as PayrollPostingMode)}
              options={[
                { value: "branch", label: t("settings.payroll.branch") },
                { value: "mother", label: t("settings.payroll.mother") },
              ]}
            />
          }
        />

        <Row
          icon={<ShieldCheck />}
          title={t("settings.protect.title")}
          hint={protect ? t("settings.protect.on") : t("settings.protect.off")}
          control={
            <Switch
              aria-label={t("settings.protect.title")}
              checked={protect}
              disabled={!canConfigure}
              onCheckedChange={setProtect}
            />
          }
        />
      </div>

      {canConfigure && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || (!settings.isConfigured && !month)}
            isLoading={save.isPending}
            loadingText={t("common.saving")}
            onClick={onSave}
          >
            {t("settings.save")}
          </Button>
        </div>
      )}

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={setConfirming}
          title={t("settings.confirmStart.title", { month: monthName })}
          description={t("settings.confirmStart.description")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("settings.confirmStart.action")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={run}
          onConfirmError={showError}
        >
          <InfoBanner
            tone="warning"
            icon={<TriangleAlert />}
            title={t("setup.year.lockTitle")}
          />
        </ConfirmDialog>
      )}
    </div>
  );
}

function Row({
  icon,
  title,
  hint,
  control,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  control: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="type-body-sm font-semibold text-fg">{title}</p>
          <p className="type-caption text-fg-secondary">{hint}</p>
        </div>
      </div>
      <div className="shrink-0 sm:min-w-48">{control}</div>
    </div>
  );
}
