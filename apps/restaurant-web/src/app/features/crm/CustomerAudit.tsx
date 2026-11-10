import {
  useState,
} from "react";

import {
  History,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Skeleton,
  Timeline,
} from "@onsetway/ui";

import {
  Link,
} from "react-router-dom";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  useCrmAudit,
  useCustomerAudit,
  type Customer,
} from "./crm-common";

import {
  auditKey,
  type AuditEntry,
} from "./crm-logic";

import {
  EmptyLine,
  TablePager,
} from "./crm-ui";

const LIMIT = 25;

/*
 * "Phone changed · by Sara · name, email"
 */
function useAuditText() {
  const { t } = useTranslation("restaurant/crm");

  return {
    action: (row: AuditEntry) => (row.action ? t(`audit.actions.${auditKey(row.action)}`, { defaultValue: t("audit.change") }) : t("audit.change")),
    fields: (row: AuditEntry) => row.fields.map((field) => t(`audit.fields.${auditKey(field)}`, { defaultValue: t("audit.otherField") })).join(i18n.dir() === "rtl" ? "، " : ", "),
  };
}

function AuditTimeline({
  rows,
  withCustomer = false,
}: {
  rows: AuditEntry[];
  withCustomer?: boolean;
}) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const text = useAuditText();

  return (
    <Timeline
      items={rows.map((row) => ({
        key: row.id,
        time: row.at ? formatDateTime(row.at, language) : "—",
        title: (
          <span className="flex flex-wrap items-center gap-x-2">
            {text.action(row)}
            {withCustomer && row.customerId && (
              <Link to={`/crm/customers/${row.customerId}`} className="type-body-sm font-normal text-brand-primary underline-offset-4 hover:underline">
                <bdi>{row.customerName || t("audit.openCustomer")}</bdi>
              </Link>
            )}
          </span>
        ),
        meta: (
          <span className="block space-y-0.5">
            <span className="block">{row.actor ? t("audit.by", { name: row.actor }) : t("audit.bySystem")}</span>
            {row.fields.length > 0 && <span className="block">{t("audit.fieldsLine", { fields: text.fields(row) })}</span>}
          </span>
        ),
        tone: "neutral" as const,
      }))}
    />
  );
}

/*
 * ------------------------------------------
 * The customer's tab (X1 §8) — every change to
 * the file, newest first. Values aren't shown,
 * only which fields changed.
 * ------------------------------------------
 */
export function CustomerAuditTab({
  customer,
}: {
  customer: Customer;
}) {
  const { t } = useTranslation("restaurant/crm");
  const [page, setPage] = useState(1);
  const query = useCustomerAudit(customer.id, { page, limit: LIMIT });

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4">
      <p className="type-caption text-fg-secondary">{t("audit.hint")}</p>
      {query.data.items.length === 0 ? <EmptyLine>{t("audit.empty")}</EmptyLine> : <AuditTimeline rows={query.data.items} />}
      <TablePager page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />
    </div>
  );
}

/*
 * ==========================================
 * CRM AUDIT LOG — /crm/audit (X1 §8)
 * ==========================================
 */
export function CrmAuditPage() {
  const { t } = useTranslation("restaurant/crm");
  const list = useListUrlState(["from", "to"]);
  const query = useCrmAudit({ from: list.filters.from, to: list.filters.to, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <ListPageTemplate
      title={t("audit.title")}
      description={t("audit.description")}
      total={query.data?.total}
      filters={
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-lg">
          <FormField id="crm-audit-from" label={t("audit.from")}>
            <Input id="crm-audit-from" type="date" dir="ltr" value={list.filters.from ?? ""} max={list.filters.to} onChange={(event) => list.setFilter("from", event.target.value || null)} />
          </FormField>
          <FormField id="crm-audit-to" label={t("audit.to")}>
            <Input id="crm-audit-to" type="date" dir="ltr" value={list.filters.to ?? ""} min={list.filters.from} onChange={(event) => list.setFilter("to", event.target.value || null)} />
          </FormField>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(list.filters.from || list.filters.to)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{ icon: <History aria-hidden="true" className="size-6" />, title: t("audit.empty"), description: t("audit.emptyHint") }}
      pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
    >
      <div className="p-4">
        <AuditTimeline rows={rows} withCustomer />
      </div>
    </ListPageTemplate>
  );
}
