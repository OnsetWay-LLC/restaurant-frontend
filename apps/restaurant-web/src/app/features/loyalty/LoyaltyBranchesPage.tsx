import {
  Store,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  InfoBanner,
  PageHeader,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useBranchName,
} from "../crm/crm-common";

import {
  EmptyLine,
} from "../crm/crm-ui";

import {
  Section,
} from "../menu/menu-ui";

import {
  useLoyaltyBranches,
  useSetBranch,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

/*
 * ==========================================
 * BRANCHES — /loyalty/branches (§1)
 * ==========================================
 *
 * Which branches earn and redeem points. A branch
 * needs its loyalty accounts linked first
 * (LOY_ACCOUNTS_NOT_MAPPED lists what's missing).
 */
export function LoyaltyBranchesPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const branchName = useBranchName();
  const query = useLoyaltyBranches();
  const setBranch = useSetBranch();
  const rows = query.data ?? [];

  return (
    <section className="space-y-5">
      <PageHeader title={t("branches.title")} description={t("branches.description")} />
      <InfoBanner tone="info" title={t("branches.accountsHint")} />
      <Section title={t("branches.list")}>
        {query.isError ? (
          <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <Skeleton className="h-40 w-full" />
        ) : rows.length === 0 ? (
          <EmptyLine>{t("branches.empty")}</EmptyLine>
        ) : (
          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <li key={row.branch_id} className="flex items-center justify-between gap-3 py-3">
                <span className="flex min-w-0 items-center gap-2">
                  <Store aria-hidden="true" className="size-4 shrink-0 text-fg-secondary" />
                  <bdi className="truncate type-body-sm font-medium text-fg">{row.branch_name ?? row.name ?? branchName(row.branch_id)}</bdi>
                  {row.accounts_mapped === false && <Badge variant="warning">{t("branches.notMapped")}</Badge>}
                </span>
                <span className="flex items-center gap-2">
                  <span className="type-caption text-fg-secondary">{t(row.enabled ? "branches.on" : "branches.off")}</span>
                  <Switch
                    aria-label={t("branches.toggle", { name: row.branch_name ?? row.name ?? branchName(row.branch_id) })}
                    checked={row.enabled}
                    disabled={setBranch.isPending}
                    onCheckedChange={(enabled) =>
                      void setBranch
                        .mutateAsync({ branchId: row.branch_id, enabled })
                        .then(() => toast.success(t(enabled ? "branches.enabled" : "branches.disabled")))
                        .catch(showError)
                    }
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </section>
  );
}
