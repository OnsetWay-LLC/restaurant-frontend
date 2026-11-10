import {
  useState,
} from "react";

import {
  BellRing,
  CheckCheck,
  PhoneCall,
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
  Badge,
  Button,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  fromUnits,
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
  ActivitySheet,
} from "./InvoiceSheets";

import {
  SAL,
  useAlerts,
  useOverdueInvoices,
  useResolveAlert,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useBranchName,
  useDay,
  useToday,
} from "./sales-hooks";

import {
  agingBucket,
  ALERT_TYPES,
  invoiceBalance,
  numberOf,
} from "./sales-logic";

import {
  BranchSelect,
  CustomerName,
  DocNo,
  Money,
  SalStatusBadge,
  StatusSelect,
  UserSelect,
} from "./sales-ui";

const LIMIT = 25;

/*
 * ==========================================
 * COLLECTIONS — /sales/collections (§2)
 * ==========================================
 *
 * Overdue invoices, by collector / branch.
 * Log a call, a visit or a promise to pay.
 */
export function CollectionsPage() {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const today = useToday();
  const branchName = useBranchName();
  const list = useListUrlState(["collector", "branch"]);
  const query = useOverdueInvoices({ collector_id: list.filters.collector, branch_id: list.filters.branch });
  const [logging, setLogging] = useState<string | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("collection.title")}
        description={t("collection.description")}
        total={rows.length}
        filters={
          <>
            <div className="sm:w-56">
              <UserSelect label={t("fields.collector")} value={list.filters.collector ?? ""} noneLabel={t("collection.allCollectors")} onChange={(value) => list.setFilter("collector", value || null)} />
            </div>
            <div className="sm:w-48">
              <BranchSelect value={list.filters.branch ?? ""} allLabel={t("common.allBranches")} onChange={(value) => list.setFilter("branch", value || null)} />
            </div>
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.filters.collector || list.filters.branch)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <CheckCheck aria-hidden="true" className="size-6" />, title: t("collection.empty"), description: t("collection.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fields.invoice")}</TableHead>
                <TableHead>{t("fields.customer")}</TableHead>
                <TableHead>{t("fields.branch")}</TableHead>
                <TableHead>{t("fields.dueDate")}</TableHead>
                <TableHead>{t("collection.age")}</TableHead>
                <TableHead className="text-end">{t("fields.balance")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <DocNo to={`/sales/invoices/${row.id}`}>{numberOf(row)}</DocNo>
                      <SalStatusBadge status={row.collection_status} />
                    </span>
                  </TableCell>
                  <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>
                  <TableCell>{branchName(row.branch_id)}</TableCell>
                  <TableCell>{day(row.due_date)}</TableCell>
                  <TableCell>
                    <Badge variant="danger">{t(`bucket.${agingBucket(row.due_date, today)}`)}</Badge>
                  </TableCell>
                  <TableCell className="text-end"><Money value={fromUnits(invoiceBalance(row))} /></TableCell>
                  <TableCell className="text-end">
                    <Button size="sm" variant="outline" onClick={() => setLogging(row.id)}>
                      <PhoneCall aria-hidden="true" className="size-4" />
                      {t("collection.add")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {logging && <ActivitySheet invoiceId={logging} onClose={() => setLogging(null)} />}
    </>
  );
}

/*
 * ==========================================
 * ALERTS — /sales/alerts (§11)
 * ==========================================
 *
 * Overdue, promise reminders, credit warnings
 * and blocked contract billing. Open ones by
 * default.
 */
export function AlertsPage() {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useSalErrorToast();
  const canResolve = useCan(SAL.collectionManage);
  const list = useListUrlState(["type", "state"]);
  const openOnly = list.filters.state !== "all";
  const query = useAlerts({ open_only: openOnly, alert_type: list.filters.type, page: list.page, limit: LIMIT });
  const resolve = useResolveAlert();
  const rows = query.data?.items ?? [];

  return (
    <ListPageTemplate
      title={t("alerts.title")}
      description={t("alerts.description")}
      total={query.data?.total}
      filters={
        <>
          <StatusSelect label={t("fields.alertType")} group="alertType" statuses={ALERT_TYPES} value={list.filters.type} onChange={(value) => list.setFilter("type", value)} />
          <div className="sm:w-44">
            <Select
              aria-label={t("alerts.state")}
              dir={i18n.dir()}
              value={openOnly ? "open" : "all"}
              onValueChange={(value) => list.setFilter("state", value === "all" ? "all" : null)}
              options={[
                { value: "open", label: t("alerts.openOnly") },
                { value: "all", label: t("alerts.all") },
              ]}
            />
          </div>
        </>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={Boolean(list.filters.type || list.filters.state)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0}
      empty={{ icon: <BellRing aria-hidden="true" className="size-6" />, title: t("alerts.empty") }}
      pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
    >
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-border bg-surface p-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={row.alert_type === "overdue" || row.alert_type === "contract_billing_blocked" ? "danger" : "warning"}>{t(`alertType.${row.alert_type}`, { defaultValue: t("alertType.other") })}</Badge>
                {row.customer_id && <CustomerName id={row.customer_id} name={row.customer_name} />}
                {row.invoice_id && <DocNo to={`/sales/invoices/${row.invoice_id}`}>{row.invoice_no ?? t("allocations.openInvoice")}</DocNo>}
                {row.contract_id && <DocNo to={`/sales/contracts/${row.contract_id}`}>{t("alerts.openContract")}</DocNo>}
              </div>
              {row.message && <p className="type-body-sm text-fg-secondary">{row.message}</p>}
              <p className="type-caption text-fg-muted">
                {formatDateTime(row.created_at, language)}
                {row.resolved_at ? ` · ${t("alerts.resolvedAt", { date: formatDateTime(row.resolved_at, language) })}` : ""}
              </p>
            </div>
            {canResolve && !row.resolved_at && (
              <Button
                size="sm"
                variant="outline"
                isLoading={resolve.isPending && resolve.variables === row.id}
                onClick={() =>
                  resolve
                    .mutateAsync(row.id)
                    .then(() => toast.success(t("alerts.resolved")))
                    .catch(showError)
                }
              >
                {t("alerts.resolve")}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </ListPageTemplate>
  );
}
