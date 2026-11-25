import {
  useState,
} from "react";

import {
  CalendarPlus,
  Check,
  FilePenLine,
  GitBranchPlus,
  History,
  ScrollText,
  Square,
  X,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  Button,
  EmptyState,
  IconButton,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Timeline,
  toast,
} from "@onsetway/ui";

import {
  ORG,
  useOverrideAction,
  usePolicies,
  usePolicyHistory,
  usePolicyOverrides,
  usePolicyTimeline,
  usePolicyVersions,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  OVERRIDE_TONE,
  overrideActions,
  toneOf,
} from "./governance.logic";

import type {
  Policy,
  PolicyOverride,
  PolicyVersion,
} from "./governance-types";

import {
  BranchSelect,
  Day,
  Fact,
  FilterBox,
  PolicyValue,
  ReasonSheet,
  TabbedPage,
  TableState,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
} from "./governance-hooks";

import {
  ExtendSheet,
  OverrideSheet,
  PolicySheet,
} from "./policy-ui";

function VersionsTable({ policy, rows, query }: { policy: Policy; rows: PolicyVersion[]; query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown } }) {
  const { t } = useGt();

  return (
    <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("policies.noVersions")} icon={<History aria-hidden="true" className="size-6" />}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("policies.version")}</TableHead>
            <TableHead>{t("policies.value")}</TableHead>
            <TableHead>{t("policies.effectiveFrom")}</TableHead>
            <TableHead>{t("common.reason")}</TableHead>
            <TableHead>{t("audit.by")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={row.id ?? `${row.version_no}-${index}`}>
              <TableCell className="tabular-nums">{row.version_no ?? "—"}</TableCell>
              <TableCell><PolicyValue type={policy.policy_type} value={row.value} /></TableCell>
              <TableCell><Day value={row.effective_from ?? row.created_at} /></TableCell>
              <TableCell><bdi>{row.reason || row.description || "—"}</bdi></TableCell>
              <TableCell><bdi>{row.changed_by_name ?? "—"}</bdi></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableState>
  );
}

function OverridesTab({ policy }: { policy: Policy }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const canRequest = useCan(ORG.overrideRequest);
  const canApprove = useCan(ORG.overrideApprove);
  const branches = useBranchNames();
  const query = usePolicyOverrides(policy.id);
  const action = useOverrideAction();
  const [adding, setAdding] = useState(false);
  const [rejecting, setRejecting] = useState<PolicyOverride | null>(null);
  const [extending, setExtending] = useState<PolicyOverride | null>(null);
  const rows = query.data ?? [];

  const run = async (row: PolicyOverride, kind: "approve" | "end") => {
    try {
      await action.mutateAsync({ policyId: policy.id, overrideId: row.id, action: kind });
      toast.success(t(kind === "approve" ? "overrides.approved" : "overrides.ended"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <div className="space-y-3">
      {canRequest && (
        <div className="flex justify-end">
          <Button onClick={() => setAdding(true)}>
            <GitBranchPlus aria-hidden="true" className="size-4" />
            {t("overrides.add")}
          </Button>
        </div>
      )}
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("overrides.empty")} emptyHint={t("overrides.emptyHint")} icon={<GitBranchPlus aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.branch")}</TableHead>
              <TableHead>{t("overrides.value")}</TableHead>
              <TableHead>{t("overrides.period")}</TableHead>
              <TableHead>{t("common.reason")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              {canApprove && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const actions = overrideActions(row.status);

              return (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="font-semibold text-fg"><bdi>{branches.nameOf(row.branch_id)}</bdi></span>
                    {row.include_descendants && <p className="type-caption text-fg-secondary">{t("overrides.withDescendants")}</p>}
                  </TableCell>
                  <TableCell><PolicyValue type={policy.policy_type} value={row.override_value} /></TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1"><Day value={row.effective_from} /><span aria-hidden="true">–</span>{row.expires_at ? <Day value={row.expires_at} /> : <span>{t("overrides.openEnded")}</span>}</span>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <p className="line-clamp-2 type-body-sm"><bdi>{row.reason || "—"}</bdi></p>
                    {row.rejection_reason && <p className="type-caption text-danger"><bdi>{row.rejection_reason}</bdi></p>}
                  </TableCell>
                  <TableCell><ToneBadge tone={toneOf(OVERRIDE_TONE, row.status)}>{t(`overrides.statuses.${row.status}`, { defaultValue: row.status })}</ToneBadge></TableCell>
                  {canApprove && (
                    <TableCell>
                      <div className="flex gap-1">
                        {actions.approve && <IconButton variant="ghost" aria-label={t("overrides.approve")} icon={<Check />} disabled={action.isPending} onClick={() => void run(row, "approve")} />}
                        {actions.reject && <IconButton variant="ghost" aria-label={t("overrides.reject")} icon={<X />} onClick={() => setRejecting(row)} />}
                        {actions.extend && <IconButton variant="ghost" aria-label={t("overrides.extend")} icon={<CalendarPlus />} onClick={() => setExtending(row)} />}
                        {actions.end && <IconButton variant="ghost" aria-label={t("overrides.end")} icon={<Square />} disabled={action.isPending} onClick={() => void run(row, "end")} />}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableState>

      {adding && <OverrideSheet policy={policy} onClose={() => setAdding(false)} />}
      {rejecting && (
        <ReasonSheet
          title={t("overrides.reject")}
          label={t("common.reason")}
          submitLabel={t("overrides.reject")}
          destructive
          onSubmit={async (reason) => {
            await action.mutateAsync({ policyId: policy.id, overrideId: rejecting.id, action: "reject", body: { reason } });
            toast.success(t("overrides.rejected"));
          }}
          onClose={() => setRejecting(null)}
        />
      )}
      {extending && (
        <ExtendSheet
          current={extending.expires_at}
          onSubmit={async (expiresAt) => {
            await action.mutateAsync({ policyId: policy.id, overrideId: extending.id, action: "extend", body: { expires_at: expiresAt } });
            toast.success(t("overrides.extended"));
          }}
          onClose={() => setExtending(null)}
        />
      )}
    </div>
  );
}

/*
 * A branch's history of the key: the server
 * reads it per branch (branch_id required).
 */
function HistoryTab({ policy }: { policy: Policy }) {
  const { t } = useGt();
  const [branch, setBranch] = useState("");
  const query = usePolicyHistory(policy.policy_key, branch);

  return (
    <div className="space-y-3">
      <FilterBox wide><BranchSelect value={branch} onChange={setBranch} /></FilterBox>
      {branch ? (
        <VersionsTable policy={policy} rows={query.data ?? []} query={query} />
      ) : (
        <p className="type-body-sm text-fg-secondary">{t("policies.historyPickBranch")}</p>
      )}
    </div>
  );
}

function TimelineTab({ policy }: { policy: Policy }) {
  const { t } = useGt();
  const branches = useBranchNames();
  const [branch, setBranch] = useState("");
  const query = usePolicyTimeline(policy.policy_key, branch);
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <FilterBox wide><BranchSelect value={branch} onChange={setBranch} withAll /></FilterBox>
      {query.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<History aria-hidden="true" className="size-6" />} title={t("policies.noTimeline")} />
      ) : (
        <div className="rounded-card border border-border bg-surface p-4">
          <Timeline
            items={rows.map((row, index) => ({
              key: `${index}`,
              time: (
                <span className="flex flex-wrap gap-1">
                  <Day value={row.from ?? row.effective_from} />
                  <span aria-hidden="true">–</span>
                  {row.to ?? row.effective_to ? <Day value={row.to ?? row.effective_to} /> : <span>{t("overrides.openEnded")}</span>}
                </span>
              ),
              title: <PolicyValue type={policy.policy_type} value={row.value} />,
              meta: [row.source ? t(`policies.sources.${row.source}`, { defaultValue: row.source }) : null, row.branch_id ? branches.nameOf(row.branch_id) : null].filter(Boolean).join(" · "),
              tone: row.source === "override" ? "warning" : "info",
            }))}
          />
        </div>
      )}
    </div>
  );
}

/*
 * ==========================================
 * POLICY — /organization/policies/:id (N6 §2)
 * ==========================================
 *
 * The contract has no GET /policies/:id: the
 * policy is read from the list.
 */
export function PolicyDetailPage() {
  const { t } = useGt();
  const { id } = useParams();
  const canConfigure = useCan(ORG.policyConfigure);
  const policies = usePolicies();
  const policy = (policies.data ?? []).find((row) => row.id === id);
  const versions = usePolicyVersions(policy?.id);
  const [editing, setEditing] = useState(false);

  if (policies.isPending) return <Skeleton className="h-64 w-full" />;
  if (policies.isError) return <QueryErrorState error={policies.error} onRetry={() => void policies.refetch()} />;
  if (!policy) return <EmptyState icon={<ScrollText aria-hidden="true" className="size-6" />} title={t("policies.notFound")} />;

  return (
    <>
      <div className="mb-4 space-y-4">
        <TabbedPage
          title={policy.policy_key}
          description={policy.description ?? undefined}
          actions={
            canConfigure ? (
              <Button onClick={() => setEditing(true)}>
                <FilePenLine aria-hidden="true" className="size-4" />
                {t("policies.newVersion")}
              </Button>
            ) : undefined
          }
          tabs={[
            {
              value: "summary",
              label: t("policies.tabs.summary"),
              content: (
                <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Fact label={t("policies.type")} value={t(`policies.types.${policy.policy_type}`, { defaultValue: policy.policy_type })} />
                  <Fact label={t("policies.value")} value={<PolicyValue type={policy.policy_type} value={policy.value} />} />
                  <Fact label={t("policies.effectiveFrom")} value={<Day value={policy.effective_from} />} />
                  <Fact label={t("policies.version")} value={policy.version_no ?? "—"} />
                </dl>
              ),
            },
            { value: "overrides", label: t("policies.tabs.overrides"), content: <OverridesTab policy={policy} /> },
            { value: "versions", label: t("policies.tabs.versions"), content: <VersionsTable policy={policy} rows={versions.data ?? []} query={versions} /> },
            { value: "history", label: t("policies.tabs.history"), content: <HistoryTab policy={policy} /> },
            { value: "timeline", label: t("policies.tabs.timeline"), content: <TimelineTab policy={policy} /> },
          ]}
        />
      </div>
      {editing && <PolicySheet policy={policy} onClose={() => setEditing(false)} />}
    </>
  );
}
