import {
  useState,
} from "react";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  Timer,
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
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useShifts,
  useStaff,
} from "./pos-common";

import {
  pageCount,
} from "./pos-logic";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

/*
 * ==========================================
 * SHIFTS — /pos/shifts (POS §2.3)
 * ==========================================
 *
 * A shift is one POS device's working period;
 * each has its cash drawers and its X / Z
 * report.
 */
export function ShiftsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const staff = useStaff();
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("all");
  const [day, setDay] = useState("");
  const [page, setPage] = useState(1);
  const query = useShifts({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, business_date: day || undefined, page, limit: 50 });
  const rows = query.data?.items ?? [];

  return (
    <ListPageTemplate
      title={t("shifts.title")}
      description={t("shifts.description")}
      total={query.data?.total}
      filters={
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
          <div className="w-full sm:max-w-[12rem]">
            <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, { value: "open", label: t("shifts.statuses.open") }, { value: "closed", label: t("shifts.statuses.closed") }]} />
          </div>
          <DayInput id="shifts-day" label={t("common.businessDate")} value={day} onChange={(value) => { setDay(value); setPage(1); }} />
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={status !== "all" || Boolean(day)}
      onClearFilters={() => { setStatus("all"); setDay(""); }}
      isEmpty={rows.length === 0}
      empty={{ icon: <Timer aria-hidden="true" className="size-6" />, title: t("shifts.empty"), description: t("shifts.emptyHint") }}
      pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 50), onPageChange: setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("shifts.device")}</TableHead>
              <TableHead>{t("common.businessDate")}</TableHead>
              <TableHead>{t("shifts.openedBy")}</TableHead>
              <TableHead>{t("shifts.openedAt")}</TableHead>
              <TableHead>{t("shifts.closedAt")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/pos/shifts/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi>{row.terminal_name || t("shifts.untitled")}</bdi>
                  </Link>
                </TableCell>
                <TableCell>{formatDay(row.business_date, language)}</TableCell>
                <TableCell><bdi>{staff.nameOf(row.opened_by)}</bdi></TableCell>
                <TableCell>{formatDateTime(row.opened_at, language)}</TableCell>
                <TableCell>{row.closed_at ? formatDateTime(row.closed_at, language) : "—"}</TableCell>
                <TableCell><Badge variant={row.status === "open" ? "success" : "neutral"}>{t(`shifts.statuses.${row.status}`)}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
