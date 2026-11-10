import {
  useState,
} from "react";

import {
  CalendarClock,
  Lock,
  Trash2,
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
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  TablePager,
  TableScroll,
} from "../crm/crm-ui";

import {
  Section,
} from "../menu/menu-ui";

import {
  LOY,
  useCancelUpcoming,
  useLoyaltySettings,
  useSaveLoyaltySettings,
  useSettingsHistory,
  type HistoryRow,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  ACCOUNTING_METHODS,
  BALANCE_SCOPES,
  changedKeys,
  hasProblems,
  settingsBody,
  settingsProblems,
  settingsValuesOf,
  type AccountingMethod,
  type BalanceScope,
  type SettingFlag,
  type SettingNumber,
  type SettingsValues,
  type UpcomingChange,
} from "./loyalty-logic";

const GROUPS: { key: string; numbers: SettingNumber[]; flags: SettingFlag[] }[] = [
  { key: "earning", numbers: ["earn_rate", "points_per_unit"], flags: ["staff_participation"] },
  { key: "redeeming", numbers: ["redeem_multiple", "min_redeem_points", "max_redeem_pct", "daily_cross_branch_cap"], flags: [] },
  { key: "expiry", numbers: ["expiry_months", "reminder_days"], flags: [] },
  { key: "controls", numbers: ["manager_adjust_cap", "same_day_alert_threshold"], flags: ["commission_on_redeemed_items"] },
  { key: "giftCards", numbers: ["gc_min_validity_months", "gc_cash_refund_threshold"], flags: ["gc_breakage_enabled"] },
];

/*
 * A changed value as text ("on"/"off" for flags,
 * a label for the two choices).
 */
function useValueText() {
  const { t } = useTranslation("restaurant/loyalty");

  return (key: string, value: unknown) => {
    if (typeof value === "boolean") return t(value ? "common.on" : "common.off");
    if (key === "balance_scope" || key === "accounting_method") return t(`settings.${key}s.${String(value)}`, { defaultValue: String(value) });

    return value === null || value === undefined ? "—" : String(value);
  };
}

function SettingsForm({
  current,
  locked,
}: {
  current: Record<string, unknown>;
  locked: boolean;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const canEdit = useCan(LOY.settings);
  const save = useSaveLoyaltySettings();
  const before = settingsValuesOf(current);
  const [values, setValues] = useState<SettingsValues>(before);
  const [reason, setReason] = useState("");
  const [effective, setEffective] = useState("");
  const [tried, setTried] = useState(false);
  const draft = { values, reason, effective_from: effective };
  const problems = settingsProblems(draft);
  const body = settingsBody(draft, before);
  const dirty = Object.keys(body).length > 0;
  const shown = (key: SettingNumber | "reason" | "effective_from") => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);

        if (hasProblems(problems) || !dirty) return;

        void save
          .mutateAsync(body)
          .then(() => {
            toast.success(effective ? t("settings.scheduled") : t("settings.saved"));
            setReason("");
            setEffective("");
            setTried(false);
          })
          .catch(showError);
      }}
    >
      <LeavePageGuard when={dirty && canEdit} />
      {!canEdit && <InfoBanner tone="info" title={t("settings.readOnly")} />}

      {GROUPS.map((group) => (
        <Section key={group.key} title={t(`settings.groups.${group.key}`)} description={t(`settings.groups.${group.key}Hint`)}>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.numbers.map((key) => (
              <FormField key={key} id={`loy-${key}`} label={t(`settings.fields.${key}`)} description={t(`settings.fields.${key}Hint`)} required error={shown(key)}>
                <Input
                  id={`loy-${key}`}
                  inputMode={key === "earn_rate" || key === "max_redeem_pct" || key === "gc_cash_refund_threshold" ? "decimal" : "numeric"}
                  dir="ltr"
                  disabled={!canEdit}
                  value={values[key]}
                  onChange={(event) => setValues({ ...values, [key]: event.target.value })}
                />
              </FormField>
            ))}
          </div>
          {group.flags.map((key) => (
            <label key={key} className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
              <span>
                {t(`settings.fields.${key}`)}
                <span className="block type-caption text-fg-secondary">{t(`settings.fields.${key}Hint`)}</span>
              </span>
              <Switch checked={values[key]} disabled={!canEdit} onCheckedChange={(checked) => setValues({ ...values, [key]: checked })} />
            </label>
          ))}
        </Section>
      ))}

      <Section title={t("settings.groups.structure")} description={t("settings.groups.structureHint")}>
        {locked && <InfoBanner tone="neutral" icon={<Lock aria-hidden="true" className="size-4" />} title={t("settings.lockedNotice")} />}
        <FormField id="loy-balance-scope" label={t("settings.fields.balance_scope")} description={t("settings.fields.balance_scopeHint")}>
          <SegmentedControl
            aria-label={t("settings.fields.balance_scope")}
            dir={i18n.dir()}
            value={values.balance_scope}
            disabled={!canEdit || locked}
            onValueChange={(value) => setValues({ ...values, balance_scope: value as BalanceScope })}
            options={BALANCE_SCOPES.map((value) => ({ value, label: t(`settings.balance_scopes.${value}`) }))}
          />
        </FormField>
        <FormField id="loy-accounting" label={t("settings.fields.accounting_method")} description={t("settings.fields.accounting_methodHint")}>
          <SegmentedControl
            aria-label={t("settings.fields.accounting_method")}
            dir={i18n.dir()}
            value={values.accounting_method}
            disabled={!canEdit || locked}
            onValueChange={(value) => setValues({ ...values, accounting_method: value as AccountingMethod })}
            options={ACCOUNTING_METHODS.map((value) => ({ value, label: t(`settings.accounting_methods.${value}`) }))}
          />
        </FormField>
      </Section>

      {canEdit && (
        <Section title={t("settings.groups.apply")} description={t("settings.groups.applyHint")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="loy-effective" label={t("settings.effectiveFrom")} description={t("settings.effectiveFromHint")} error={shown("effective_from")}>
              <Input id="loy-effective" type="datetime-local" value={effective} onChange={(event) => setEffective(event.target.value)} />
            </FormField>
            <FormField id="loy-reason" label={t("common.reason")} required error={shown("reason")}>
              <Textarea id="loy-reason" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={!dirty || save.isPending}>
              {save.isPending ? t("common.saving") : effective ? t("settings.schedule") : t("common.save")}
            </Button>
          </div>
        </Section>
      )}
    </form>
  );
}

function UpcomingList({
  rows,
}: {
  rows: UpcomingChange[];
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const canEdit = useCan(LOY.settings);
  const showError = useLoyErrorToast();
  const cancel = useCancelUpcoming();
  const valueText = useValueText();
  const [cancelling, setCancelling] = useState<UpcomingChange | null>(null);

  if (!rows.length) return null;

  return (
    <Section title={t("settings.upcoming")} description={t("settings.upcomingHint")}>
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-1.5 type-body-sm font-semibold text-fg">
                <CalendarClock aria-hidden="true" className="size-4 text-brand-primary" />
                {row.effective_from ? <bdi>{formatDateTime(row.effective_from, language)}</bdi> : "—"}
              </p>
              <p className="type-caption text-fg-secondary">
                {changedKeys(row.changes).map((key) => `${t(`settings.fields.${key}`)}: ${valueText(key, row.changes[key])}`).join(" · ") || "—"}
              </p>
              {row.reason && <p className="type-caption text-fg-secondary">{row.reason}</p>}
            </div>
            {canEdit && <IconButton size="sm" variant="ghost" icon={<Trash2 className="size-4 text-danger" />} aria-label={t("settings.cancelUpcoming")} onClick={() => setCancelling(row)} />}
          </li>
        ))}
      </ul>
      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setCancelling(null)}
          title={t("settings.cancelUpcomingTitle")}
          description={t("settings.cancelUpcomingHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("settings.cancelUpcoming")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await cancel.mutateAsync(cancelling.id);
            toast.success(t("settings.upcomingCancelled"));
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}
    </Section>
  );
}

const HISTORY_LIMIT = 20;

function HistorySection() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const valueText = useValueText();
  const [page, setPage] = useState(1);
  const query = useSettingsHistory({ page, limit: HISTORY_LIMIT });
  const rows: HistoryRow[] = query.data?.items ?? [];

  return (
    <Section title={t("settings.history")} description={t("settings.historyHint")}>
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-24 w-full" />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("settings.noHistory")}</p>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("settings.changes")}</TableHead>
                <TableHead>{t("common.reason")}</TableHead>
                <TableHead>{t("common.by")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const changes = row.changes && typeof row.changes === "object" ? row.changes : {};
                const when = row.effective_from ?? row.created_at;

                return (
                  <TableRow key={row.id}>
                    <TableCell>{when ? <bdi>{formatDateTime(when, language)}</bdi> : "—"}</TableCell>
                    <TableCell className="max-w-md whitespace-normal">{changedKeys(changes).map((key) => `${t(`settings.fields.${key}`)}: ${valueText(key, changes[key])}`).join(" · ") || "—"}</TableCell>
                    <TableCell className="max-w-xs whitespace-normal">{row.reason ?? "—"}</TableCell>
                    <TableCell>{row.created_by_name ?? row.changed_by_name ?? "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <TablePager page={page} total={query.data?.total ?? 0} limit={HISTORY_LIMIT} onPage={setPage} />
    </Section>
  );
}

/*
 * ==========================================
 * LOYALTY SETTINGS — /loyalty/settings (§1)
 * ==========================================
 *
 * The owner edits the program; a change starts
 * now or at a picked time (shown as upcoming).
 * Balance scope and accounting lock after the
 * first points move.
 */
export function LoyaltySettingsPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const canSettings = useCan(LOY.settings);
  const query = useLoyaltySettings();
  const data = query.data && !query.isPlaceholderData ? query.data : undefined;

  return (
    <section className="space-y-5">
      <PageHeader title={t("settings.title")} description={t("settings.description")} />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          <UpcomingList rows={data.upcoming} />
          <SettingsForm key={JSON.stringify(data.current)} current={data.current} locked={data.locked} />
          {canSettings && <HistorySection />}
        </>
      )}
    </section>
  );
}
