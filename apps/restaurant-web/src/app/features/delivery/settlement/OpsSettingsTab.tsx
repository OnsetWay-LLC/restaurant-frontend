import {
  useState,
} from "react";

import {
  CalendarOff,
  FileCheck2,
  Landmark,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
  SectionCard,
  Select,
  StatusBadge,
  Switch,
  Textarea,
  toast,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useDlvRead,
  useDlvSend,
} from "./settlement.api";

import {
  TAX_RESULTS,
  TAX_ROLES,
  editableSettings,
  holidaysOf,
  listOf,
  mapTaxInvoice,
  settingsPatch,
  type Holiday,
  type SettingValue,
  type TaxInvoice,
} from "./settlement-logic";

import {
  GenericTable,
  Loaded,
  ProviderSelect,
} from "./settlement-ui";

import {
  useFieldLabel,
} from "./settlement-hooks";

/*
 * ==========================================
 * DELIVERY OPERATIONS SETTINGS (D1 §7)
 * ==========================================
 *
 * The operating settings (shown as they come
 * back), the holidays that move settlement
 * dates, each platform's tax role (from a
 * date — never backdated), and the
 * platforms' tax invoices with their result.
 */
export function OpsSettingsTab() {
  const canConfigure = useCan(DLV_OPS.opsConfigure);
  const canTax = useCan(DLV_OPS.taxInvoiceManage);

  return (
    <div className="space-y-5">
      <OpsSettingsCard canEdit={canConfigure} />
      <HolidaysCard canEdit={canConfigure} />
      <TaxRolesCard canEdit={canConfigure} />
      <TaxInvoicesCard canEdit={canTax} />
    </div>
  );
}

function OpsSettingsCard({
  canEdit,
}: {
  canEdit: boolean;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const label = useFieldLabel();
  const query = useDlvRead("ops-settings");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const before = editableSettings(query.data);
  const [edited, setEdited] = useState<Record<string, string | boolean>>({});
  const patch = settingsPatch(before, edited);
  const dirty = Object.keys(patch).length > 0;
  const valueOf = (key: string, original: SettingValue) => (key in edited ? edited[key]! : typeof original === "boolean" ? original : String(original ?? ""));

  return (
    <SectionCard title={t("settlement.settings.ops")} icon={<Settings2 className="size-4" />}>
      <Loaded query={query} isEmpty={before.length === 0} empty={{ title: t("settlement.settings.opsEmpty") }}>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();

            if (!dirty) return;

            send
              .mutateAsync({ method: "put", path: "ops-settings", body: patch })
              .then(() => {
                setEdited({});
                toast.success(t("settlement.settings.saved"));
              })
              .catch(errorToast);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {before.map(([key, original]) =>
              typeof original === "boolean" ? (
                <label key={key} className="flex items-center justify-between gap-3 rounded-control border border-border px-3 py-2 type-body-sm text-fg">
                  {label(key)}
                  <Switch checked={valueOf(key, original) as boolean} disabled={!canEdit} onCheckedChange={(value) => setEdited({ ...edited, [key]: value })} />
                </label>
              ) : (
                <FormField key={key} id={`ops-${key}`} label={label(key)}>
                  <Input
                    id={`ops-${key}`}
                    dir={typeof original === "number" ? "ltr" : undefined}
                    inputMode={typeof original === "number" ? "decimal" : undefined}
                    disabled={!canEdit}
                    value={valueOf(key, original) as string}
                    onChange={(event) => setEdited({ ...edited, [key]: event.target.value })}
                  />
                </FormField>
              ),
            )}
          </div>
          {canEdit && (
            <div className="flex justify-end gap-2">
              {dirty && <Button type="button" variant="ghost" onClick={() => setEdited({})}>{t("common.discard")}</Button>}
              <Button type="submit" disabled={!dirty || send.isPending}>{send.isPending ? t("common.saving") : t("common.save")}</Button>
            </div>
          )}
        </form>
      </Loaded>
    </SectionCard>
  );
}

function HolidaysCard({
  canEdit,
}: {
  canEdit: boolean;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const query = useDlvRead("holidays");
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const rows = holidaysOf(query.data);
  const [date, setDate] = useState("");
  const [name, setName] = useState("");

  const save = (next: Holiday[], done: string) =>
    send
      .mutateAsync({ method: "put", path: "holidays", body: { holidays: next } })
      .then(() => toast.success(done))
      .catch(errorToast);

  return (
    <SectionCard title={t("settlement.settings.holidays")} icon={<CalendarOff className="size-4" />}>
      <p className="mb-3 type-caption text-fg-muted">{t("settlement.settings.holidaysHint")}</p>
      <Loaded query={query} isEmpty={false} empty={{ title: "" }}>
        {rows.length === 0 ? (
          <p className="type-body-sm text-fg-muted">{t("settlement.settings.noHolidays")}</p>
        ) : (
          <ul className="divide-y divide-border rounded-control border border-border">
            {rows.map((row) => (
              <li key={row.date} className="flex items-center justify-between gap-3 px-3 py-2 type-body-sm">
                <span className="text-fg"><bdi>{formatDay(row.date, locale)}</bdi>{row.name && ` · ${row.name}`}</span>
                {canEdit && (
                  <IconButton
                    aria-label={t("settlement.settings.removeHoliday")}
                    variant="ghost"
                    icon={<Trash2 className="size-4" />}
                    onClick={() => void save(rows.filter((entry) => entry.date !== row.date), t("settlement.settings.holidayRemoved"))}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <form
            className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
            onSubmit={(event) => {
              event.preventDefault();

              if (!date || rows.some((row) => row.date === date)) return;

              void save([...rows, { date, name: name.trim() }], t("settlement.settings.holidayAdded")).then(() => {
                setDate("");
                setName("");
              });
            }}
          >
            <FormField id="hol-date" label={t("settlement.fields.date")} className="gap-1 sm:w-44">
              <Input id="hol-date" type="date" dir="ltr" value={date} onChange={(event) => setDate(event.target.value)} />
            </FormField>
            <FormField id="hol-name" label={t("settlement.fields.name")} className="flex-1 gap-1">
              <Input id="hol-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
            </FormField>
            <Button type="submit" variant="outline" disabled={!date || send.isPending}><Plus className="size-4" />{t("settlement.settings.addHoliday")}</Button>
          </form>
        )}
      </Loaded>
    </SectionCard>
  );
}

function TaxRolesCard({
  canEdit,
}: {
  canEdit: boolean;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const [providerId, setProviderId] = useState("");
  const query = useDlvRead(providerId ? `providers/${providerId}/tax-roles` : null);
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const [role, setRole] = useState<string>(TAX_ROLES[0]);
  const [from, setFrom] = useState("");

  return (
    <SectionCard title={t("settlement.settings.taxRoles")} icon={<Landmark className="size-4" />}>
      <div className="space-y-3">
        <p className="type-caption text-fg-muted">{t("settlement.settings.taxRolesHint")}</p>
        <ProviderSelect id="tax-provider" value={providerId} onChange={setProviderId} />
        {providerId && (
          <Loaded query={query} isEmpty={false} empty={{ title: "" }}>
            <GenericTable rows={listOf(query.data)} emptyLabel={t("settlement.settings.noTaxRoles")} />
            {canEdit && (
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end"
                onSubmit={(event) => {
                  event.preventDefault();

                  if (!from) return;

                  send
                    .mutateAsync({ method: "put", path: `providers/${providerId}/tax-roles`, body: { role, effective_from: from } })
                    .then(() => toast.success(t("settlement.settings.taxRoleSaved")))
                    .catch(errorToast);
                }}
              >
                <FormField id="tax-role" label={t("settlement.settings.role")} className="gap-1 sm:w-56">
                  <Select aria-label={t("settlement.settings.role")} dir={i18n.dir()} value={role} onValueChange={setRole} options={TAX_ROLES.map((value) => ({ value, label: t(`settlement.settings.roles.${value}`) }))} />
                </FormField>
                <FormField id="tax-from" label={t("settlement.fields.effective_from")} className="gap-1 sm:w-44">
                  <Input id="tax-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
                </FormField>
                <Button type="submit" variant="outline" disabled={!from || send.isPending}>{t("common.save")}</Button>
              </form>
            )}
          </Loaded>
        )}
      </div>
    </SectionCard>
  );
}

const INVOICE_TONE: Record<string, StatusBadgeStatus> = {
  pending: "pending",
  issued: "info",
  accepted: "success",
  rejected: "error",
};

function TaxInvoicesCard({
  canEdit,
}: {
  canEdit: boolean;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const query = useDlvRead("tax-invoices", { limit: 50 });
  const send = useDlvSend();
  const errorToast = useErrorToast();
  const rows = listOf(query.data).map(mapTaxInvoice);
  const [picked, setPicked] = useState<TaxInvoice | null>(null);
  const [result, setResult] = useState<string>(TAX_RESULTS[0]);
  const [note, setNote] = useState("");

  return (
    <SectionCard title={t("settlement.settings.taxInvoices")} icon={<FileCheck2 className="size-4" />}>
      <Loaded query={query} isEmpty={rows.length === 0} empty={{ title: t("settlement.settings.noTaxInvoices") }}>
        <ul className="divide-y divide-border rounded-control border border-border">
          {rows.map((invoice) => (
            <li key={invoice.id} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 type-body-sm">
                <p className="flex flex-wrap items-center gap-2">
                  {invoice.number && <bdi dir="ltr" className="font-mono text-fg">{invoice.number}</bdi>}
                  <span className="text-fg-secondary">{invoice.providerName ?? "—"}</span>
                  <StatusBadge status={INVOICE_TONE[invoice.status] ?? "inactive"}>{t(`settlement.settings.invoiceStatus.${invoice.status}`, { defaultValue: t("settlement.otherStatus") })}</StatusBadge>
                </p>
                <p className="type-caption text-fg-muted">
                  <bdi>{money.format(invoice.amount)}</bdi>
                  {invoice.issuedAt && <> · <bdi>{formatDateTime(invoice.issuedAt, locale)}</bdi></>}
                </p>
              </div>
              {canEdit && (invoice.status === "pending" || invoice.status === "issued") && (
                <Button variant="outline" size="sm" onClick={() => setPicked(invoice)}>{t("settlement.settings.recordResult")}</Button>
              )}
            </li>
          ))}
        </ul>
      </Loaded>
      {picked && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setPicked(null)}
          title={t("settlement.settings.resultTitle")}
          description={t("settlement.settings.resultHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.save")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={async () => {
            await send.mutateAsync({ path: `tax-invoices/${picked.id}/actions/result`, body: { result, ...(note.trim() ? { note: note.trim() } : {}) } });
            toast.success(t("settlement.settings.resultSaved"));
          }}
          onConfirmError={errorToast}
        >
          <div className="space-y-3">
            <FormField id="inv-result" label={t("settlement.settings.result")} required>
              <Select aria-label={t("settlement.settings.result")} dir={i18n.dir()} value={result} onValueChange={setResult} options={TAX_RESULTS.map((value) => ({ value, label: t(`settlement.settings.invoiceStatus.${value}`) }))} />
            </FormField>
            <FormField id="inv-note" label={t("settlement.settings.note")}>
              <Textarea id="inv-note" rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
            </FormField>
          </div>
        </ConfirmDialog>
      )}
    </SectionCard>
  );
}
