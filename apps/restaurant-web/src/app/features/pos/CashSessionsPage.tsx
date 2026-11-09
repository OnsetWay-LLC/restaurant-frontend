import {
  useState,
} from "react";

import {
  Wallet,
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
  useMoney,
} from "../../lib/money";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useCashSessions,
  useStaff,
  useTerminalNames,
} from "./pos-common";

import {
  BranchSelect,
} from "./pos-ui";

const SESSION_STATUSES = ["open", "closed", "variance_flagged", "reconciled"] as const;

const TONE = { open: "success", closed: "neutral", variance_flagged: "danger", reconciled: "info" } as const;

/*
 * ==========================================
 * CASH DRAWERS — /pos/cash-sessions (POS §2.4)
 * ==========================================
 *
 * Drawers flagged with a difference wait here
 * for a supervisor before the shift can close.
 */
export function CashSessionsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const staff = useStaff();
  const [branchId, setBranchId] = usePageBranch();
  const terminalName = useTerminalNames(branchId);
  const [status, setStatus] = useState("variance_flagged");
  const query = useCashSessions({ branch_id: branchId || undefined, status: status === "all" ? undefined : status });
  const rows = query.data ?? [];

  return (
    <ListPageTemplate
      title={t("sessions.title")}
      description={t("sessions.description")}
      total={rows.length}
      filters={
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <BranchSelect value={branchId} onChange={setBranchId} />
          <div className="w-full sm:max-w-[14rem]">
            <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("common.all") }, ...SESSION_STATUSES.map((value) => ({ value, label: t(`sessions.statuses.${value}`) }))]} />
          </div>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={status !== "all"}
      onClearFilters={() => setStatus("all")}
      isEmpty={rows.length === 0}
      empty={{ icon: <Wallet aria-hidden="true" className="size-6" />, title: t("sessions.empty") }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("sessions.cashier")}</TableHead>
              <TableHead>{t("shifts.device")}</TableHead>
              <TableHead>{t("sessions.float")}</TableHead>
              <TableHead>{t("sessions.openedAt")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/pos/cash-sessions/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi>{staff.nameOf(row.cashier_user_id)}</bdi>
                  </Link>
                </TableCell>
                <TableCell><bdi>{terminalName(row.terminal_id)}</bdi></TableCell>
                <TableCell className="tabular-nums">{format(row.opening_float)}</TableCell>
                <TableCell>{formatDateTime(row.opened_at, language)}</TableCell>
                <TableCell><Badge variant={TONE[row.status] ?? "neutral"}>{t(`sessions.statuses.${row.status}`)}</Badge></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
