import {
  useState,
} from "react";

import {
  Plus,
  Users,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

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
  CRM,
  useCustomerList,
} from "./crm-common";

import {
  HEALTH,
  searchTerm,
} from "./crm-logic";

import {
  CustomerLink,
  HealthBadge,
  PhoneText,
} from "./crm-ui";

import {
  NewCustomerSheet,
} from "./CustomerSheets";

const LIMIT = 50;

/*
 * ==========================================
 * CUSTOMERS — /crm/customers (C2 §3)
 * ==========================================
 *
 * Search by name or part of the phone, filter
 * by health and block. Anonymized profiles still
 * come back (gap 10): they're marked, never shown
 * with a phone.
 */
export function CustomersListPage() {
  const { t } = useTranslation("restaurant/crm");
  const { format } = useMoney();
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(CRM.customerCreate);
  const list = useListUrlState(["segment", "blocked"]);
  const [creating, setCreating] = useState(false);
  const query = useCustomerList({
    q: searchTerm(list.search) || undefined,
    segment: list.filters.segment,
    blacklisted: list.filters.blocked ? list.filters.blocked === "yes" : undefined,
    page: list.page,
    limit: LIMIT,
  });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("customers.title")}
        description={t("customers.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("customers.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("customers.search") }}
        filters={
          <>
            <Select
              aria-label={t("customers.health")}
              dir={i18n.dir()}
              value={list.filters.segment ?? "all"}
              onValueChange={(value) => list.setFilter("segment", value === "all" ? null : value)}
              options={[{ value: "all", label: t("customers.allHealth") }, ...HEALTH.map((code) => ({ value: code, label: t(`health.${code}`) }))]}
            />
            <Select
              aria-label={t("customers.blockedFilter")}
              dir={i18n.dir()}
              value={list.filters.blocked ?? "all"}
              onValueChange={(value) => list.setFilter("blocked", value === "all" ? null : value)}
              options={[
                { value: "all", label: t("customers.allBlocked") },
                { value: "yes", label: t("customers.onlyBlocked") },
                { value: "no", label: t("customers.notBlocked") },
              ]}
            />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.segment || list.filters.blocked)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: <Users aria-hidden="true" className="size-6" />,
          title: t("customers.empty"),
          description: t("customers.emptyHint"),
        }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("customer.name")}</TableHead>
                <TableHead>{t("customer.phone")}</TableHead>
                <TableHead>{t("customers.health")}</TableHead>
                <TableHead className="text-end">{t("customer.orders")}</TableHead>
                <TableHead className="text-end">{t("customer.spend")}</TableHead>
                <TableHead>{t("customer.lastOrder")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <CustomerLink row={row} />
                      {row.is_blacklisted && <Badge variant="danger">{t("customer.blocked")}</Badge>}
                      {row.anonymized_at && <Badge variant="neutral">{t("customer.anonymized")}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell><PhoneText phone={row.phone} /></TableCell>
                  <TableCell><HealthBadge code={row.segment_code} /></TableCell>
                  <TableCell className="text-end tabular-nums">{(row.lifetime_orders ?? 0).toLocaleString(language)}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.lifetime_spend)}</TableCell>
                  <TableCell>{row.last_order_at ? formatDate(row.last_order_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <NewCustomerSheet onClose={() => setCreating(false)} />}
    </>
  );
}
