import {
  useState,
} from "react";

import {
  Ticket,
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
  useBranchContext,
} from "../../branch/branch-context";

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
  useCancelRedemption,
  useRedemptions,
  type RewardRedemption,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  ReasonSheet,
} from "./loyalty-ui";

import {
  usePoints,
} from "./loyalty-hooks";

const LIMIT = 50;

/*
 * ==========================================
 * REWARD REDEMPTIONS — /loyalty/redemptions (§2)
 * ==========================================
 *
 * Rewards customers took; a manager can cancel
 * one with a reason (the points come back).
 */
export function LoyaltyRedemptionsPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const points = usePoints();
  const showError = useLoyErrorToast();
  const branchName = useBranchName();
  const { branches } = useBranchContext();
  const canManage = useCan(LOY.rewardManage);
  const list = useListUrlState(["branch"]);
  const query = useRedemptions({ branch_id: list.filters.branch, page: list.page, limit: LIMIT });
  const cancel = useCancelRedemption();
  const [cancelling, setCancelling] = useState<RewardRedemption | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("redemptions.title")}
        description={t("redemptions.description")}
        total={query.data?.total}
        filters={
          <Select
            aria-label={t("common.branch")}
            dir={i18n.dir()}
            value={list.filters.branch ?? "all"}
            onValueChange={(value) => list.setFilter("branch", value === "all" ? null : value)}
            options={[{ value: "all", label: t("common.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.branch)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Ticket aria-hidden="true" className="size-6" />, title: t("redemptions.empty"), description: t("redemptions.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("redemptions.reward")}</TableHead>
                <TableHead>{t("redemptions.customer")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead className="text-end">{t("redemptions.points")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canManage && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const cancelled = Boolean(row.cancelled_at) || row.status === "cancelled";

                return (
                  <TableRow key={row.id}>
                    <TableCell>{row.created_at ? <bdi>{formatDateTime(row.created_at, language)}</bdi> : "—"}</TableCell>
                    <TableCell><bdi>{row.reward_name ?? "—"}</bdi></TableCell>
                    <TableCell>
                      {row.customer_id ? (
                        <Link to={`/crm/customers/${row.customer_id}`} className="font-medium text-fg underline-offset-4 hover:underline">
                          <bdi>{row.customer_name ?? t("redemptions.openCustomer")}</bdi>
                        </Link>
                      ) : "—"}
                    </TableCell>
                    <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                    <TableCell className="text-end tabular-nums">{points(row.points ?? row.points_cost)}</TableCell>
                    <TableCell>
                      <Badge variant={cancelled ? "neutral" : "success"}>{t(cancelled ? "redemptions.cancelled" : "redemptions.done")}</Badge>
                      {cancelled && row.cancel_reason && <span className="block max-w-xs truncate type-caption text-fg-secondary">{row.cancel_reason}</span>}
                    </TableCell>
                    {canManage && (
                      <TableCell>
                        {!cancelled && (
                          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setCancelling(row)}>
                            {t("redemptions.cancel")}
                          </Button>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {cancelling && (
        <ReasonSheet
          title={t("redemptions.cancelTitle")}
          description={t("redemptions.cancelHint")}
          label={t("common.reason")}
          submitLabel={t("redemptions.cancel")}
          destructive
          onClose={() => setCancelling(null)}
          onSubmit={async (reason) => {
            try {
              await cancel.mutateAsync({ id: cancelling.id, reason });
              toast.success(t("redemptions.cancelledToast"));
              setCancelling(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
    </>
  );
}
