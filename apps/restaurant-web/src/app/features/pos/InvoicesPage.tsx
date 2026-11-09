import {
  useState,
} from "react";

import {
  ReceiptText,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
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
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useInvoices,
} from "./pos-common";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

/*
 * ==========================================
 * INVOICES — /pos/invoices (POS §6.2)
 * ==========================================
 */
export function InvoicesPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [branchId, setBranchId] = usePageBranch();
  const [day, setDay] = useState("");
  const query = useInvoices({ branch_id: branchId || undefined, business_date: day || undefined, limit: 200 });
  const rows = query.data ?? [];

  return (
    <ListPageTemplate
      title={t("invoices.title")}
      description={t("invoices.description")}
      total={rows.length}
      filters={
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <BranchSelect value={branchId} onChange={setBranchId} />
          <DayInput id="invoices-day" label={t("common.businessDate")} value={day} onChange={setDay} />
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={Boolean(day)}
      onClearFilters={() => setDay("")}
      isEmpty={rows.length === 0}
      empty={{ icon: <ReceiptText aria-hidden="true" className="size-6" />, title: t("invoices.empty"), description: t("invoices.emptyHint") }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("invoices.number")}</TableHead>
              <TableHead>{t("invoices.issuedAt")}</TableHead>
              <TableHead>{t("invoices.total")}</TableHead>
              <TableHead>{t("invoices.tips")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/pos/invoices/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi dir="ltr">{row.invoice_no}</bdi>
                  </Link>
                </TableCell>
                <TableCell>{formatDateTime(row.issued_at, language)}</TableCell>
                <TableCell className="tabular-nums">{format(row.grand_total)}</TableCell>
                <TableCell className="tabular-nums">{format(row.tip_total)}</TableCell>
                <TableCell><Badge variant={row.status === "issued" ? "success" : "warning"}>{t(`invoices.statuses.${row.status}`)}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
