import {
  useState,
} from "react";

import {
  Building2,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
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
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  CustomerFormSheet,
} from "./CustomerSheets";

import {
  SAL,
  useSalCustomers,
} from "./sales-common";

import {
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  customerNameOf,
} from "./sales-logic";

import {
  CustomerName,
  Money,
  SalStatusBadge,
  StatusSelect,
} from "./sales-ui";

const LIMIT = 25;

/*
 * ==========================================
 * CORPORATE CUSTOMERS — /sales/customers (§1)
 * ==========================================
 */
export function CustomersPage() {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(SAL.customerCreate);
  const list = useListUrlState(["status", "type"]);
  const [creating, setCreating] = useState(false);
  const query = useSalCustomers({ q: list.search.trim() || undefined, status: list.filters.status, customer_type: list.filters.type, page: list.page, limit: LIMIT });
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
            <StatusSelect label={t("fields.status")} statuses={CUSTOMER_STATUSES} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />
            <div className="sm:w-48">
              <Select
                aria-label={t("fields.customerType")}
                dir={i18n.dir()}
                value={list.filters.type ?? "all"}
                onValueChange={(value) => list.setFilter("type", value === "all" ? null : value)}
                options={[{ value: "all", label: t("customers.allTypes") }, ...CUSTOMER_TYPES.map((type) => ({ value: type, label: t(`customerType.${type}`) }))]}
              />
            </div>
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || list.filters.status || list.filters.type)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Building2 aria-hidden="true" className="size-6" />, title: t("customers.empty"), description: t("customers.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fields.customer")}</TableHead>
                <TableHead>{t("fields.number")}</TableHead>
                <TableHead>{t("fields.customerType")}</TableHead>
                <TableHead>{t("fields.status")}</TableHead>
                <TableHead className="text-end">{t("fields.creditLimit")}</TableHead>
                <TableHead className="text-end">{t("fields.outstanding")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-2">
                      <CustomerName id={row.id} name={customerNameOf(row, language)} />
                      {row.house_account_enabled && <Badge variant="info">{t("customer.house")}</Badge>}
                    </span>
                  </TableCell>
                  <TableCell dir="ltr">{row.customer_no ?? "—"}</TableCell>
                  <TableCell>{t(`customerType.${row.customer_type}`)}</TableCell>
                  <TableCell><SalStatusBadge status={row.status} /></TableCell>
                  <TableCell className="text-end"><Money value={row.credit_limit} /></TableCell>
                  <TableCell className="text-end"><Money value={row.outstanding ?? null} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <CustomerFormSheet onClose={() => setCreating(false)} />}
    </>
  );
}
