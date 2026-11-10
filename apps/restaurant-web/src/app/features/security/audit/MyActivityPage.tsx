import {
  UserRoundSearch,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useMyActivity,
} from "./audit.queries";

import {
  AuditEventRow,
} from "./audit-ui";

/*
 * ==========================================
 * MY ACTIVITY — /security/my-activity
 * ==========================================
 *
 * W5 §1.2 (FR-AUD-014): every user sees what
 * they themselves did — no permission needed.
 */
const PAGE_SIZE = 50;

export function MyActivityPage() {
  const { t } = useTranslation("restaurant/security");
  const list = useListUrlState(["from", "to"]);
  const query = useMyActivity(list.filters.from ?? "", list.filters.to ?? "", list.page, PAGE_SIZE);
  const rows = query.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  return (
    <ListPageTemplate
      title={t("myActivity.title")}
      description={t("myActivity.description")}
      total={query.data?.total}
      filters={
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="mine-from" label={t("common.from")} className="gap-1">
            <Input id="mine-from" type="date" dir="ltr" value={list.filters.from ?? ""} max={list.filters.to} onChange={(event) => list.setFilter("from", event.target.value || null)} />
          </FormField>
          <FormField id="mine-to" label={t("common.to")} className="gap-1">
            <Input id="mine-to" type="date" dir="ltr" value={list.filters.to ?? ""} min={list.filters.from} onChange={(event) => list.setFilter("to", event.target.value || null)} />
          </FormField>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={Boolean(list.filters.from || list.filters.to)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{ icon: <UserRoundSearch aria-hidden="true" className="size-6" />, title: t("myActivity.empty") }}
      pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
    >
      <ul className={`divide-y divide-table-divider transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`} aria-busy={query.isFetching}>
        {rows.map((event) => (
          <AuditEventRow key={event.id} event={event} showActor={false} />
        ))}
      </ul>
    </ListPageTemplate>
  );
}
