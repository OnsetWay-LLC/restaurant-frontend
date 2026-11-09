import {
  useState,
} from "react";

import {
  Undo2,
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
  useRefunds,
} from "./pos-common";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

/*
 * ==========================================
 * REFUNDS — /pos/refunds (POS §7)
 * ==========================================
 */
export function RefundsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [branchId, setBranchId] = usePageBranch();
  const [day, setDay] = useState("");
  const query = useRefunds({ branch_id: branchId || undefined, business_date: day || undefined, limit: 200 });
  const rows = query.data ?? [];

  return (
    <ListPageTemplate
      title={t("refunds.title")}
      description={t("refunds.description")}
      total={rows.length}
      filters={
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <BranchSelect value={branchId} onChange={setBranchId} />
          <DayInput id="refunds-day" label={t("common.businessDate")} value={day} onChange={setDay} />
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={Boolean(day)}
      onClearFilters={() => setDay("")}
      isEmpty={rows.length === 0}
      empty={{ icon: <Undo2 aria-hidden="true" className="size-6" />, title: t("refunds.empty"), description: t("refunds.emptyHint") }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("refunds.number")}</TableHead>
              <TableHead>{t("refunds.when")}</TableHead>
              <TableHead>{t("invoices.method")}</TableHead>
              <TableHead>{t("invoices.amount")}</TableHead>
              <TableHead>{t("common.reason")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/pos/refunds/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi dir="ltr">{row.refund_no}</bdi>
                  </Link>
                </TableCell>
                <TableCell>{formatDateTime(row.created_at, language)}</TableCell>
                <TableCell>{t(`methods.${row.method}`)}</TableCell>
                <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                <TableCell><bdi>{row.reason || "—"}</bdi></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
