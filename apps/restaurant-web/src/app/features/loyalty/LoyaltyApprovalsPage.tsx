import {
  useState,
} from "react";

import {
  ClipboardCheck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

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
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useBranchName,
} from "../crm/crm-common";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  LOY,
  useAdjustments,
  useDecideAdjustment,
  type Adjustment,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  ADJUSTMENT_STATUSES,
  ADJUSTMENT_TONE,
  signedPoints,
  type AdjustmentStatus,
} from "./loyalty-logic";

import {
  ReasonSheet,
} from "./loyalty-ui";

const LIMIT = 50;

/*
 * ==========================================
 * POINTS APPROVALS — /loyalty/approvals (§3)
 * ==========================================
 *
 * Manual changes above the manager's cap wait
 * here for the owner. You can't decide your own
 * (LOY_SELF_APPROVAL).
 */
export function LoyaltyApprovalsPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useLoyErrorToast();
  const branchName = useBranchName();
  const canDecide = useCan(LOY.settings);
  const list = useListUrlState(["status"]);
  const status = (list.filters.status as AdjustmentStatus | undefined) ?? "pending";
  const query = useAdjustments({ status, page: list.page, limit: LIMIT });
  const decide = useDecideAdjustment();
  const [deciding, setDeciding] = useState<{ row: Adjustment; action: "approve" | "reject" } | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("approvals.title")}
        description={t("approvals.description")}
        total={query.data?.total}
        filters={
          <Select
            aria-label={t("common.status")}
            dir={i18n.dir()}
            value={status}
            onValueChange={(value) => list.setFilter("status", value === "pending" ? null : value)}
            options={ADJUSTMENT_STATUSES.map((value) => ({ value, label: t(`approvals.statuses.${value}`) }))}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={status !== "pending"}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <ClipboardCheck aria-hidden="true" className="size-6" />, title: t(`approvals.empty.${status}`), description: t("approvals.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("approvals.customer")}</TableHead>
                <TableHead className="text-end">{t("approvals.points")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("common.reason")}</TableHead>
                <TableHead>{t("common.by")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canDecide && status === "pending" && <TableHead className="w-40" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.created_at ? <bdi>{formatDateTime(row.created_at, language)}</bdi> : "—"}</TableCell>
                  <TableCell>
                    <Link to={`/crm/customers/${row.customer_id}`} className="font-medium text-fg underline-offset-4 hover:underline">
                      <bdi>{row.customer_name ?? t("approvals.openCustomer")}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell className={`text-end tabular-nums ${row.points < 0 ? "text-danger" : "text-success"}`}>
                    <bdi dir="ltr">{signedPoints(row.points, language)}</bdi>
                  </TableCell>
                  <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                  <TableCell className="max-w-xs whitespace-normal">{row.reason ?? "—"}</TableCell>
                  <TableCell>{row.created_by_name ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={ADJUSTMENT_TONE[row.status] ?? "neutral"}>{t(`approvals.statuses.${row.status}`)}</Badge>
                    {(row.decision_note ?? row.note) && <span className="block max-w-xs truncate type-caption text-fg-secondary">{row.decision_note ?? row.note}</span>}
                  </TableCell>
                  {canDecide && status === "pending" && (
                    <TableCell>
                      {row.status === "pending" && (
                        <div className="flex justify-end gap-1">
                          <Button size="sm" onClick={() => setDeciding({ row, action: "approve" })}>{t("approvals.approve")}</Button>
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setDeciding({ row, action: "reject" })}>{t("approvals.reject")}</Button>
                        </div>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {deciding && (
        <ReasonSheet
          title={t(deciding.action === "approve" ? "approvals.approveTitle" : "approvals.rejectTitle")}
          description={t("approvals.decideHint", { points: signedPoints(deciding.row.points, language), name: deciding.row.customer_name ?? "" })}
          label={t("approvals.note")}
          submitLabel={t(deciding.action === "approve" ? "approvals.approve" : "approvals.reject")}
          destructive={deciding.action === "reject"}
          optional
          onClose={() => setDeciding(null)}
          onSubmit={async (note) => {
            try {
              await decide.mutateAsync({ id: deciding.row.id, action: deciding.action, note: note || undefined });
              toast.success(t(deciding.action === "approve" ? "approvals.approved" : "approvals.rejected"));
              setDeciding(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
    </>
  );
}
