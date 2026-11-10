import {
  useState,
} from "react";

import {
  Download,
  History,
  Timer,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  InfoBanner,
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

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
  useUsersList,
} from "../users/users.queries";

import {
  AUDIT_MODULES,
  AUDIT_SEVERITIES,
  SEC_AUDIT,
  retentionBody,
  retentionProblem,
  retentionValues,
  type RetentionValues,
} from "./audit-logic";

import {
  exportAuditEvents,
  useAuditEvents,
  useRetentionPolicy,
  useSaveRetentionPolicy,
  type AuditFilters,
} from "./audit.queries";

import {
  AuditEventRow,
} from "./audit-ui";

/*
 * ==========================================
 * AUDIT LOG — /security/audit (W5 §1)
 * ==========================================
 *
 * Who did what, when, across the modules.
 * Read only (the log can't be edited); export
 * the same search as CSV; the owner sets how
 * long it is kept.
 */
const PAGE_SIZE = 50;

const ALL = "__all__";

function ActorFilter({ value, onChange }: { value: string; onChange: (id: string | null) => void }) {
  const { t } = useTranslation("restaurant/security");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const users = useUsersList({ page: 1, limit: 50, search: term || undefined });
  const items = users.data?.items ?? [];
  const selected = items.find((user) => user.id === value);

  return (
    <Combobox
      id="audit-actor"
      aria-label={t("audit.actor")}
      value={value || ALL}
      selectedLabel={value ? selected?.fullName || selected?.username || t("audit.chosenUser") : t("audit.anyone")}
      placeholder={t("audit.anyone")}
      emptyLabel={t("audit.noUsers")}
      isLoading={users.isFetching}
      onQueryChange={setSearch}
      onValueChange={(next) => onChange(next === ALL ? null : next)}
      options={[{ value: ALL, label: t("audit.anyone") }, ...items.map((user) => ({ value: user.id, label: user.fullName || user.username }))]}
    />
  );
}

function RetentionSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation("restaurant/security");
  const canConfigure = useCan(SEC_AUDIT.configure);
  const policy = useRetentionPolicy(true);
  const save = useSaveRetentionPolicy();
  const showError = useErrorToast();
  const [values, setValues] = useState<RetentionValues | null>(null);
  const [tried, setTried] = useState(false);
  const current = values ?? (policy.data ? retentionValues(policy.data) : null);
  const problem = current ? retentionProblem(current) : null;
  const locale = i18n.resolvedLanguage ?? "en";

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("audit.retention.title")}
      description={t("audit.retention.description")}
      submitLabel={t("common.save")}
      submitDisabled={!canConfigure || !current}
      isSubmitting={save.isPending}
      isDirty={values !== null}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!current || problem) return;

        try {
          await save.mutateAsync(retentionBody(current));
          toast.success(t("audit.retention.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {policy.isError && <InfoBanner tone="danger" title={t("common.loadFailed")} />}
      {current && (
        <div className="space-y-4">
          {!canConfigure && <InfoBanner tone="neutral" title={t("audit.retention.ownerOnly")} />}
          <FormField id="audit-days" label={t("audit.retention.days")} description={t("audit.retention.daysHint")} required error={tried && problem ? t(problem) : undefined}>
            <Input id="audit-days" inputMode="numeric" dir="ltr" disabled={!canConfigure} value={current.days} onChange={(event) => setValues({ ...current, days: event.target.value.replace(/\D/g, "") })} />
          </FormField>
          <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
            <span>
              {t("audit.retention.sensitiveReads")}
              <span className="block type-caption text-fg-secondary">{t("audit.retention.sensitiveReadsHint")}</span>
            </span>
            <Switch checked={current.logSensitiveReads} disabled={!canConfigure} onCheckedChange={(checked) => setValues({ ...current, logSensitiveReads: checked })} />
          </label>
          <FormField id="audit-keys" label={t("audit.retention.extraKeys")} description={t("audit.retention.extraKeysHint")}>
            <Textarea id="audit-keys" rows={3} dir="ltr" disabled={!canConfigure} value={current.extraKeys} onChange={(event) => setValues({ ...current, extraKeys: event.target.value })} />
          </FormField>
          <p className="type-caption text-fg-secondary">
            {t("audit.retention.lastPurge")}: <bdi>{policy.data?.last_purge_at ? formatDateTime(policy.data.last_purge_at, locale) : t("audit.retention.never")}</bdi>
          </p>
        </div>
      )}
    </FormSheet>
  );
}

export function AuditLogPage() {
  const { t } = useTranslation("restaurant/security");
  const list = useListUrlState(["module", "severity", "branch", "from", "to", "actor"]);
  const { branches } = useBranchContext();
  const showError = useErrorToast();
  const [exporting, setExporting] = useState(false);
  const [retentionOpen, setRetentionOpen] = useState(false);
  const term = useDebouncedValue(list.search);
  const filters: AuditFilters = {
    module: list.filters.module,
    severity: list.filters.severity,
    branch_id: list.filters.branch,
    from: list.filters.from,
    to: list.filters.to,
    actor_user_id: list.filters.actor,
    q: term || undefined,
  };
  const query = useAuditEvents(filters, list.page, PAGE_SIZE);
  const rows = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));
  const isFiltered = Boolean(list.search || Object.values(list.filters).some(Boolean));

  return (
    <>
      <ListPageTemplate
        title={t("audit.title")}
        description={t("audit.description")}
        total={query.data?.total}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setRetentionOpen(true)}>
              <Timer aria-hidden="true" className="size-4" />
              {t("audit.retention.open")}
            </Button>
            <Button
              variant="outline"
              isLoading={exporting}
              loadingText={t("common.preparing")}
              onClick={() => {
                setExporting(true);
                exportAuditEvents(filters)
                  .then(() => toast.success(t("audit.exported")))
                  .catch(showError)
                  .finally(() => setExporting(false));
              }}
            >
              <Download aria-hidden="true" className="size-4" />
              {t("audit.export")}
            </Button>
          </div>
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("audit.search") }}
        filters={
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField id="audit-module" label={t("audit.module")} className="gap-1">
              <Select
                aria-label={t("audit.module")}
                dir={i18n.dir()}
                value={list.filters.module ?? ALL}
                onValueChange={(value) => list.setFilter("module", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("audit.allModules") }, ...AUDIT_MODULES.map((value) => ({ value, label: t(`audit.modules.${value}`) }))]}
              />
            </FormField>
            <FormField id="audit-severity" label={t("audit.severityLabel")} className="gap-1">
              <Select
                aria-label={t("audit.severityLabel")}
                dir={i18n.dir()}
                value={list.filters.severity ?? ALL}
                onValueChange={(value) => list.setFilter("severity", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("audit.allSeverities") }, ...AUDIT_SEVERITIES.map((value) => ({ value, label: t(`audit.severity.${value}`) }))]}
              />
            </FormField>
            <FormField id="audit-branch" label={t("common.branch")} className="gap-1">
              <Select
                aria-label={t("common.branch")}
                dir={i18n.dir()}
                value={list.filters.branch ?? ALL}
                onValueChange={(value) => list.setFilter("branch", value === ALL ? null : value)}
                options={[{ value: ALL, label: t("common.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
              />
            </FormField>
            <FormField id="audit-actor" label={t("audit.actor")} className="gap-1">
              <ActorFilter value={list.filters.actor ?? ""} onChange={(id) => list.setFilter("actor", id)} />
            </FormField>
            <FormField id="audit-from" label={t("common.from")} className="gap-1">
              <Input id="audit-from" type="date" dir="ltr" value={list.filters.from ?? ""} max={list.filters.to} onChange={(event) => list.setFilter("from", event.target.value || null)} />
            </FormField>
            <FormField id="audit-to" label={t("common.to")} className="gap-1">
              <Input id="audit-to" type="date" dir="ltr" value={list.filters.to ?? ""} min={list.filters.from} onChange={(event) => list.setFilter("to", event.target.value || null)} />
            </FormField>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={isFiltered}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <History aria-hidden="true" className="size-6" />, title: t("audit.emptyList"), description: t("audit.emptyHint") }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <ul className={`divide-y divide-table-divider transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`} aria-busy={query.isFetching}>
          {rows.map((event) => (
            <AuditEventRow key={event.id} event={event} />
          ))}
        </ul>
      </ListPageTemplate>
      {retentionOpen && <RetentionSheet onClose={() => setRetentionOpen(false)} />}
    </>
  );
}
