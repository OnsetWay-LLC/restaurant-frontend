import {
  useState,
} from "react";

import {
  ListOrdered,
  Play,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  codeFromName,
} from "../../lib/random-code";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  Section,
} from "../menu/menu-ui";

import {
  SAL,
  useRunDailyJobs,
  useSalSettings,
  useSaveSalSettings,
  useSaveVoucherType,
  useVoucherTypes,
  type SalSettings,
  type VoucherType,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  COUNTER_KEYS,
  FREE_GOODS_COST_ACCOUNTS,
  RESET_FREQUENCIES,
  REVENUE_KEYS,
  settingsBody,
  settingsProblems,
  TAX_CHANNELS,
  VOUCHER_DIRECTIONS,
  voucherTypeBody,
  voucherTypeProblems,
  type SettingsValues,
  type VoucherTypeValues,
} from "./sales-logic";

import {
  Money,
  OptionSelect,
} from "./sales-ui";

function valuesOf(data: SalSettings): SettingsValues {
  return {
    default_payment_terms_days: String(data.default_payment_terms_days ?? ""),
    credit_warning_threshold_pct: String(data.credit_warning_threshold_pct ?? ""),
    due_soon_days: String(data.due_soon_days ?? ""),
    invoice_approval_required: Boolean(data.invoice_approval_required),
    default_revenue_key: data.default_revenue_key ?? "",
    tax_channel: data.tax_channel ?? "",
    price_discount_approval_pct: String(data.price_discount_approval_pct ?? ""),
    override_valid_hours: String(data.override_valid_hours ?? ""),
    free_goods_cost_account: data.free_goods_cost_account ?? "cogs",
  };
}

function SettingsForm({
  data,
}: {
  data: SalSettings;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useSalErrorToast();
  const canConfigure = useCan(SAL.settingsConfigure);
  const save = useSaveSalSettings();
  const before = valuesOf(data);
  const [values, setValues] = useState<SettingsValues>(before);
  const [tried, setTried] = useState(false);
  const problems = settingsProblems(values);
  const body = settingsBody(values, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: keyof SettingsValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const number = (key: "default_payment_terms_days" | "credit_warning_threshold_pct" | "due_soon_days" | "price_discount_approval_pct" | "override_valid_hours") => (
    <FormField id={`sal-${key}`} label={t(`settings.${key}`)} description={t(`settings.${key}Hint`)} required error={shown(key)}>
      <Input id={`sal-${key}`} inputMode="numeric" dir="ltr" disabled={!canConfigure} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
    </FormField>
  );

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);

        if (Object.keys(problems).length || !dirty) return;

        void save
          .mutateAsync(body)
          .then(() => toast.success(t("settings.saved")))
          .catch(showError);
      }}
    >
      <LeavePageGuard when={dirty && canConfigure} />
      {!canConfigure && <InfoBanner tone="info" title={t("settings.readOnly")} />}

      <Section title={t("settings.credit")} description={t("settings.creditHint")}>
        <div className="grid gap-4 sm:grid-cols-3">
          {number("default_payment_terms_days")}
          {number("credit_warning_threshold_pct")}
          {number("override_valid_hours")}
        </div>
      </Section>

      <Section title={t("settings.invoicing")} description={t("settings.invoicingHint")}>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("settings.invoice_approval_required")}
            <span className="block type-caption text-fg-secondary">{t("settings.invoice_approval_requiredHint")}</span>
          </span>
          <Switch checked={values.invoice_approval_required} disabled={!canConfigure} onCheckedChange={(value) => setValues({ ...values, invoice_approval_required: value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {number("due_soon_days")}
          {number("price_discount_approval_pct")}
          <FormField id="sal-revenue" label={t("settings.default_revenue_key")}>
            {canConfigure ? (
              <OptionSelect label={t("settings.default_revenue_key")} group="revenueKey" values={REVENUE_KEYS} value={values.default_revenue_key} onChange={(value) => setValues({ ...values, default_revenue_key: value })} noneLabel={t("common.none")} />
            ) : (
              <Input disabled value={values.default_revenue_key ? t(`revenueKey.${values.default_revenue_key}`) : t("common.none")} />
            )}
          </FormField>
          <FormField id="sal-channel" label={t("settings.tax_channel")} description={t("settings.tax_channelHint")}>
            {canConfigure ? (
              <OptionSelect label={t("settings.tax_channel")} group="taxChannel" values={TAX_CHANNELS} value={values.tax_channel} onChange={(value) => setValues({ ...values, tax_channel: value })} noneLabel={t("common.none")} />
            ) : (
              <Input disabled value={values.tax_channel ? t(`taxChannel.${values.tax_channel}`) : t("common.none")} />
            )}
          </FormField>
          {/* Where the cost of free goods posts; new invoices only. */}
          <FormField id="sal-free-goods" label={t("settings.free_goods_cost_account")} description={t("settings.free_goods_cost_accountHint")}>
            <Select
              aria-label={t("settings.free_goods_cost_account")}
              dir={i18n.dir()}
              disabled={!canConfigure}
              value={values.free_goods_cost_account}
              onValueChange={(value) => setValues({ ...values, free_goods_cost_account: value })}
              options={FREE_GOODS_COST_ACCOUNTS.map((value) => ({ value, label: t(`settings.freeGoodsAccount.${value}`) }))}
            />
          </FormField>
        </div>
      </Section>

      {(data.max_active_customers != null || data.max_monthly_invoices != null) && (
        <Section title={t("settings.plan")} description={t("settings.planHint")}>
          <div className="flex flex-wrap gap-3 type-body-sm text-fg">
            {data.max_active_customers != null && <Badge variant="neutral">{t("settings.maxCustomers", { count: data.max_active_customers })}</Badge>}
            {data.max_monthly_invoices != null && <Badge variant="neutral">{t("settings.maxInvoices", { count: data.max_monthly_invoices })}</Badge>}
          </div>
        </Section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-secondary">{data.updated_at ? t("settings.updatedAt", { date: formatDateTime(data.updated_at, language) }) : null}</p>
        {canConfigure && (
          <Button type="submit" disabled={!dirty || save.isPending}>
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        )}
      </div>
    </form>
  );
}

function RunJobsButton() {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const run = useRunDailyJobs();

  return (
    <Button
      variant="outline"
      isLoading={run.isPending}
      onClick={() =>
        run
          .mutateAsync()
          .then(() => toast.success(t("settings.jobsDone")))
          .catch(showError)
      }
    >
      <Play aria-hidden="true" className="size-4" />
      {t("settings.runJobs")}
    </Button>
  );
}

/*
 * ==========================================
 * SAL SETTINGS — /sales/settings (§11)
 * ==========================================
 */
export function SalesSettingsPage() {
  const { t } = useTranslation("restaurant/sales");
  const canConfigure = useCan(SAL.settingsConfigure);
  const query = useSalSettings();

  return (
    <section className="space-y-5">
      <PageHeader title={t("settings.title")} description={t("settings.description")} actions={canConfigure ? <RunJobsButton /> : undefined} />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <SettingsForm key={query.data.updated_at ?? "settings"} data={query.data} />
      )}
    </section>
  );
}

function VoucherTypeSheet({
  row,
  onClose,
}: {
  row?: VoucherType;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const save = useSaveVoucherType();
  const [values, setValues] = useState<VoucherTypeValues>(() =>
    row
      ? { code: row.code, name: row.name, direction: row.direction, numbering_prefix: row.numbering_prefix, reset_frequency: row.reset_frequency, auto_approve_max_amount: String(Number(row.auto_approve_max_amount)), counter_mapping_key: row.counter_mapping_key, is_active: row.is_active }
      : { code: "", name: "", direction: "receipt", numbering_prefix: "", reset_frequency: "yearly", auto_approve_max_amount: "0", counter_mapping_key: "accounts_receivable", is_active: true },
  );
  const [tried, setTried] = useState(false);
  const problems = voucherTypeProblems(row ? values : { ...values, code: "VT_NEW" });
  const shown = (key: keyof VoucherTypeValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={row ? t("voucherTypes.editTitle") : t("voucherTypes.newTitle")}
      description={t("voucherTypes.formHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={tried || Boolean(values.name)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync(voucherTypeBody(row ? values : { ...values, code: codeFromName(values.name, { prefix: "VT" }) }));
          toast.success(t("voucherTypes.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="vt-name" label={t("fields.name")} required error={shown("name")}>
        <Input id="vt-name" maxLength={100} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="vt-direction" label={t("fields.direction")} description={row ? t("voucherTypes.directionLocked") : undefined} required>
          <Select aria-label={t("fields.direction")} dir={i18n.dir()} disabled={Boolean(row)} value={values.direction} onValueChange={(value) => setValues({ ...values, direction: value as VoucherTypeValues["direction"] })} options={VOUCHER_DIRECTIONS.map((value) => ({ value, label: t(`direction.${value}`) }))} />
        </FormField>
        <FormField id="vt-prefix" label={t("fields.prefix")} description={t("voucherTypes.prefixHint")} required error={shown("numbering_prefix")}>
          <Input id="vt-prefix" dir="ltr" maxLength={10} value={values.numbering_prefix} onChange={(event) => setValues({ ...values, numbering_prefix: event.target.value.toUpperCase() })} />
        </FormField>
        <FormField id="vt-reset" label={t("fields.resetFrequency")} required>
          <Select aria-label={t("fields.resetFrequency")} dir={i18n.dir()} value={values.reset_frequency} onValueChange={(value) => setValues({ ...values, reset_frequency: value as VoucherTypeValues["reset_frequency"] })} options={RESET_FREQUENCIES.map((value) => ({ value, label: t(`reset.${value}`) }))} />
        </FormField>
        <FormField id="vt-auto" label={t("fields.autoApproveMax")} description={t("voucherTypes.autoHint")} required error={shown("auto_approve_max_amount")}>
          <Input id="vt-auto" inputMode="decimal" dir="ltr" value={values.auto_approve_max_amount} onChange={(event) => setValues({ ...values, auto_approve_max_amount: event.target.value })} />
        </FormField>
      </div>
      <FormField id="vt-counter" label={t("fields.counterAccount")} description={t("voucherTypes.counterHint")} required>
        <Select aria-label={t("fields.counterAccount")} dir={i18n.dir()} value={values.counter_mapping_key} onValueChange={(value) => setValues({ ...values, counter_mapping_key: value as VoucherTypeValues["counter_mapping_key"] })} options={COUNTER_KEYS.map((value) => ({ value, label: t(`counterKey.${value}`) }))} />
      </FormField>
      <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
        {t("voucherTypes.active")}
        <Switch checked={values.is_active} onCheckedChange={(value) => setValues({ ...values, is_active: value })} />
      </label>
    </FormSheet>
  );
}

/*
 * ==========================================
 * VOUCHER TYPES — /sales/voucher-types (§4)
 * ==========================================
 *
 * Numbering, auto-approve ceiling and the
 * counter account of receipts and payments.
 * The internal code is made from the name.
 */
export function VoucherTypesPage() {
  const { t } = useTranslation("restaurant/sales");
  const canConfigure = useCan(SAL.voucherTypeConfigure);
  const query = useVoucherTypes({});
  const [editing, setEditing] = useState<VoucherType | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("voucherTypes.title")}
        description={t("voucherTypes.description")}
        total={rows.length}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("voucherTypes.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <ListOrdered aria-hidden="true" className="size-6" />, title: t("voucherTypes.empty"), description: t("voucherTypes.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fields.name")}</TableHead>
                <TableHead>{t("fields.direction")}</TableHead>
                <TableHead>{t("fields.prefix")}</TableHead>
                <TableHead>{t("fields.resetFrequency")}</TableHead>
                <TableHead className="text-end">{t("fields.autoApproveMax")}</TableHead>
                <TableHead>{t("fields.counterAccount")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.code}>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <bdi>{row.name}</bdi>
                      {!row.is_active && <Badge variant="neutral">{t("voucherTypes.inactive")}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell>{t(`direction.${row.direction}`)}</TableCell>
                  <TableCell dir="ltr">{row.numbering_prefix}</TableCell>
                  <TableCell>{t(`reset.${row.reset_frequency}`)}</TableCell>
                  <TableCell className="text-end"><Money value={row.auto_approve_max_amount} /></TableCell>
                  <TableCell>{t(`counterKey.${row.counter_mapping_key}`)}</TableCell>
                  <TableCell className="text-end">
                    {canConfigure && (
                      <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>
                        {t("common.edit")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <VoucherTypeSheet row={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
