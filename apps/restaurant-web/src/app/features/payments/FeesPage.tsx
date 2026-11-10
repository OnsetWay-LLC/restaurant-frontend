import {
  useMemo,
  useState,
} from "react";

import {
  Pencil,
  Percent,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
  Select,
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
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  PAY,
  useDeleteFee,
  useFees,
  useProviders,
  useSaveFee,
} from "./payments-api";

import {
  feeBody,
  feeProblems,
  feeValues,
  formatAmount,
  isMockProvider,
  type FeeField,
  type FeeValues,
} from "./payments.logic";

import type {
  PaymentFee,
  PaymentProvider,
} from "./payments-types";

import {
  ToneBadge,
} from "./payments-ui";

const METHOD_TYPES = ["card", "wallet"] as const;

function FeeSheet({
  fee,
  providers,
  onClose,
}: {
  fee: PaymentFee | null;
  providers: PaymentProvider[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useSaveFee();
  const [values, setValues] = useState<FeeValues>(() => feeValues(fee));
  const [tried, setTried] = useState(false);
  const problems = feeProblems(values);
  const set = (patch: Partial<FeeValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: FeeField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const methodOptions = [{ value: "any", label: t("fees.anyMethod") }, ...METHOD_TYPES.map((value) => ({ value, label: t(`fees.methods.${value}`) }))];

  if (values.method_type && !(METHOD_TYPES as readonly string[]).includes(values.method_type)) methodOptions.push({ value: values.method_type, label: t("fees.methods.other") });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(fee ? "fees.edit" : "fees.add")}
      description={t("fees.addHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(feeValues(fee))}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync(feeBody(values));
          toast.success(t("fees.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="fee-provider" label={t("common.provider")} required error={error("provider_code")} description={fee ? t("fees.keyLocked") : undefined}>
        <Select
          aria-label={t("common.provider")}
          dir={i18n.dir()}
          value={values.provider_code}
          disabled={Boolean(fee)}
          isInvalid={Boolean(error("provider_code"))}
          placeholder={t("common.chooseProvider")}
          onValueChange={(code) => set({ provider_code: code })}
          options={providers.map((row) => ({ value: row.code, label: isMockProvider(row.code) ? t("providers.mockLabel") : row.label }))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="fee-method" label={t("fees.method")}>
          <Select aria-label={t("fees.method")} dir={i18n.dir()} value={values.method_type || "any"} disabled={Boolean(fee)} onValueChange={(value) => set({ method_type: value === "any" ? "" : value })} options={methodOptions} />
        </FormField>
        <FormField id="fee-currency" label={t("common.currency")} description={t("fees.currencyHint")} error={error("currency")}>
          <Input id="fee-currency" dir="ltr" maxLength={3} placeholder="JOD" disabled={Boolean(fee)} value={values.currency} onChange={(event) => set({ currency: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="fee-percent" label={t("fees.percent")} required error={error("percent")}>
          <Input id="fee-percent" inputMode="decimal" dir="ltr" placeholder="2.9" value={values.percent} onChange={(event) => set({ percent: event.target.value })} />
        </FormField>
        <FormField id="fee-fixed" label={t("fees.fixed")} description={t("fees.fixedHint")} error={error("fixed_amount")}>
          <Input id="fee-fixed" inputMode="decimal" dir="ltr" placeholder="0.300" value={values.fixed_amount} onChange={(event) => set({ fixed_amount: event.target.value })} />
        </FormField>
      </div>
      <label className="flex items-center gap-2 type-body-sm text-fg">
        <Switch checked={values.is_active} onCheckedChange={(value) => set({ is_active: value })} />
        {t("fees.activeToggle")}
      </label>
    </FormSheet>
  );
}

/*
 * ==========================================
 * PROVIDER FEES — /payments/fees (N1_PAY §4)
 * ==========================================
 *
 * Percent + fixed amount per provider (and
 * optionally per method / currency); used to
 * estimate the fee on each payment.
 */
export function FeesPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const canManage = useCan(PAY.providerManage);
  const providers = useProviders();
  const query = useFees();
  const remove = useDeleteFee();
  const [editing, setEditing] = useState<PaymentFee | "new" | null>(null);
  const [deleting, setDeleting] = useState<PaymentFee | null>(null);
  const rows = query.data ?? [];
  const labels = useMemo(() => new Map((providers.data ?? []).map((row) => [row.code, isMockProvider(row.code) ? t("providers.mockLabel") : row.label])), [providers.data, t]);
  const percent = (value: string) => `${new Intl.NumberFormat(language, { maximumFractionDigits: 4 }).format(Number(value))}%`;

  return (
    <>
      <ListPageTemplate
        title={t("fees.title")}
        description={t("fees.description")}
        total={rows.length}
        primaryAction={
          canManage ? (
            <Button disabled={!providers.data?.length} onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("fees.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <Percent aria-hidden="true" className="size-6" />, title: t("fees.empty"), description: t("fees.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.provider")}</TableHead>
                <TableHead>{t("fees.method")}</TableHead>
                <TableHead>{t("common.currency")}</TableHead>
                <TableHead>{t("fees.percent")}</TableHead>
                <TableHead>{t("fees.fixed")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canManage && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold"><bdi>{labels.get(row.provider_code) ?? t("providers.unknownProvider")}</bdi></TableCell>
                  <TableCell>{row.method_type ? t(`fees.methods.${row.method_type}`, { defaultValue: t("fees.methods.other") }) : t("fees.anyMethod")}</TableCell>
                  <TableCell>{row.currency ? <bdi dir="ltr">{row.currency}</bdi> : t("fees.anyCurrency")}</TableCell>
                  <TableCell className="tabular-nums"><bdi dir="ltr">{percent(row.percent)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{row.fixed_amount ? <bdi>{formatAmount(row.fixed_amount, row.currency, language)}</bdi> : "—"}</TableCell>
                  <TableCell><ToneBadge tone={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "common.active" : "common.inactive")}</ToneBadge></TableCell>
                  {canManage && (
                    <TableCell>
                      <div className="flex gap-1">
                        <IconButton variant="ghost" aria-label={t("fees.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />
                        <IconButton variant="ghost" aria-label={t("common.delete")} icon={<Trash2 />} onClick={() => setDeleting(row)} />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <FeeSheet fee={editing === "new" ? null : editing} providers={providers.data ?? []} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("fees.deleteTitle")}
          description={t("fees.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.deleting")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("fees.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
