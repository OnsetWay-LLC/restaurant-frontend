import {
  History,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Select,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  formatDay,
  isCalendarDay,
} from "@onsetway/app-kit";

import {
  useCountryName,
} from "./components/use-country-name";

import {
  formatRate,
  num,
} from "./tax-logic";

import {
  useTaxAudit,
  useTaxBranches,
  useTaxGroups,
} from "./tax.queries";

import {
  AUDIT_ENTITIES,
  type AuditEntry,
} from "./tax.types";

/*
 * ==========================================
 * TAX CHANGE LOG — /tax/audit
 * ==========================================
 *
 * TAX v2.1 §8 (GET /tax/config-audit): every
 * change to the tax set-up, newest first —
 * what, which branch, who, when, and each
 * field before → after. Read only.
 */
const PAGE_SIZE = 25;

const ALL = "__all__";

/*
 * A value as people read it — never a raw
 * code: yes / no, a rate ("16%"), a day,
 * the words for basis / type / channels, a
 * group's name, how many items.
 */
const RATE_FIELDS = new Set(["rate_value", "service_charge_rate", "head_office_rate"]);

const DAY_FIELDS = new Set(["effective_from", "effective_to", "tax_period_start_date"]);

function useValueText() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const groups =
    useTaxGroups();

  const countryName =
    useCountryName();

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (field: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") {
      return t("audit.empty");
    }

    if (typeof value === "boolean") {
      return value ? t("audit.yes") : t("audit.no");
    }

    if (field === "item_ids" && Array.isArray(value)) {
      return t("groups.items", { count: value.length });
    }

    if (Array.isArray(value)) {
      return value.length ? value.map((entry) => t(`channels.${String(entry)}`, { defaultValue: String(entry) })).join("، ") : t("audit.empty");
    }

    if (typeof value === "object") {
      return "—";
    }

    const text = String(value);

    if (RATE_FIELDS.has(field)) {
      return formatRate(num(text), locale);
    }

    if (DAY_FIELDS.has(field) && isCalendarDay(text)) {
      return formatDay(text, locale);
    }

    switch (field) {
      case "tax_basis":
        return t(`calculation.basis.${text}.title`, { defaultValue: text });
      case "tax_treatment":
        return t(`treatment.${text}.label`, { defaultValue: text });
      case "service_charge_treatment":
        return text === "staff_payable" ? t("service.treatmentStaff") : t("service.treatmentRevenue");
      case "country_code":
        return countryName(text);
      case "tax_group_id":
        return (groups.data ?? []).find((group) => group.id === text)?.name ?? "—";
      case "exemption_approval_threshold":
      case "tax_period_months":
        return new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(Number(text));
      default:
        return text;
    }
  };
}

function AuditRow({
  entry,
  branchName,
}: {
  entry: AuditEntry;
  branchName: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const valueText =
    useValueText();

  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-fg">
          {t(`audit.entity.${entry.entity}`, { defaultValue: entry.entity })}
          {" — "}
          {t(`audit.action.${entry.action}`, { defaultValue: entry.action })}
        </span>
        {entry.entity === "channel_tax_group" && entry.entityId && (
          <span className="type-caption text-fg-secondary">{t(`channels.${entry.entityId}`, { defaultValue: entry.entityId })}</span>
        )}
        {branchName && <span className="type-caption text-fg-secondary">· {branchName}</span>}
      </div>
      <p className="type-caption text-fg-muted">
        <bdi>{formatDateTime(entry.changedAt, i18n.resolvedLanguage ?? "en")}</bdi>
        {entry.changedByName && (
          <>
            {" · "}
            <bdi>{entry.changedByName}</bdi>
          </>
        )}
      </p>
      {entry.changes.length > 0 && (
        <dl className="grid gap-1 rounded-card bg-surface-muted/50 p-2.5 type-caption">
          {entry.changes.map((change) => (
            <div
              key={change.field}
              className="flex flex-wrap gap-x-2"
            >
              <dt className="font-medium text-fg-secondary">{t(`audit.field.${change.field}`, { defaultValue: change.field })}:</dt>
              <dd className="flex flex-wrap items-center gap-1.5 text-fg">
                {change.before === null ? (
                  // a new value: nothing to strike out
                  <bdi className="font-medium">{valueText(change.field, change.after)}</bdi>
                ) : change.after === null && entry.action === "create" ? (
                  // what it was made against (e.g. the head office rate), not a change
                  <bdi>{valueText(change.field, change.before)}</bdi>
                ) : (
                  <>
                    <bdi className="text-fg-muted line-through">{valueText(change.field, change.before)}</bdi>
                    <span aria-hidden="true">{i18n.dir() === "rtl" ? "←" : "→"}</span>
                    <span className="sr-only">{t("audit.to")}</span>
                    <bdi className="font-medium">{valueText(change.field, change.after)}</bdi>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}

export function TaxAuditPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const list =
    useListUrlState(["entity", "branch"]);

  const branches =
    useTaxBranches();

  const entity =
    (AUDIT_ENTITIES as readonly string[]).includes(list.filters.entity ?? "") ? list.filters.entity : undefined;

  const query =
    useTaxAudit({ entity, branchId: list.filters.branch, page: list.page, limit: PAGE_SIZE });

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const branchName =
    (id: string | null) => (id ? (branches.data ?? []).find((branch) => branch.id === id)?.name ?? null : null);

  return (
    <ListPageTemplate
      title={t("audit.title")}
      description={t("audit.description")}
      total={query.data?.total}
      filters={
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            id="audit-entity"
            label={t("audit.what")}
            className="gap-1"
          >
            <Select
              aria-label={t("audit.what")}
              dir={i18n.dir()}
              value={entity ?? ALL}
              onValueChange={(value) => list.setFilter("entity", value === ALL ? null : value)}
              options={[{ value: ALL, label: t("audit.allChanges") }, ...AUDIT_ENTITIES.map((value) => ({ value, label: t(`audit.entity.${value}`) }))]}
            />
          </FormField>
          <FormField
            id="audit-branch"
            label={t("exemptions.fields.branch")}
            className="gap-1"
          >
            <Select
              aria-label={t("exemptions.fields.branch")}
              dir={i18n.dir()}
              value={list.filters.branch ?? ALL}
              onValueChange={(value) => list.setFilter("branch", value === ALL ? null : value)}
              options={[{ value: ALL, label: t("filters.allBranches") }, ...(branches.data ?? []).map((branch) => ({ value: branch.id, label: branch.name }))]}
            />
          </FormField>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(entity || list.filters.branch)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <History
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("audit.emptyList"),
        description: t("audit.emptyHint"),
      }}
      pagination={{
        page: Math.min(list.page, pageCount),
        pageCount,
        onPageChange: list.setPage,
      }}
    >
      <ul
        className={`divide-y divide-table-divider transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
        aria-busy={query.isFetching}
      >
        {rows.map((entry) => (
          <AuditRow
            key={entry.id}
            entry={entry}
            branchName={branchName(entry.branchId)}
          />
        ))}
      </ul>
    </ListPageTemplate>
  );
}
