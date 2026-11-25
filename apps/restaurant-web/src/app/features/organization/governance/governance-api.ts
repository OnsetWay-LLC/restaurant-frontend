import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  downloadFile,
} from "../../../lib/file-download";

import {
  listAccounts,
} from "../../accounting/accounting.api";

import {
  menuGet,
  menuSend,
} from "../../menu/menu-common";

import {
  listOf,
  pageOf,
  tagValueIds,
} from "./governance.logic";

import type {
  AccountRequest,
  Activation,
  ConsolidationRun,
  ContractLinkRule,
  Dimension,
  EliminationEntry,
  HierarchyHistoryRow,
  HierarchyNode,
  IntercompanyReconciliation,
  IntercompanyTransaction,
  ModuleCode,
  OrgCostCenter,
  OrgSettings,
  Policy,
  PolicyAuditRow,
  PolicyOverride,
  PolicyResolution,
  PolicyTimelineEntry,
  PolicyVersion,
  PostingGuardResult,
  TaxIdentity,
} from "./governance-types";

/*
 * ==========================================
 * ORGANISATION GOVERNANCE — PERMISSIONS + REQUESTS (N6)
 * ==========================================
 *
 * Everything sits under /organization. Queries
 * live under ["organization", "governance", …];
 * a write refreshes them (restructure also
 * refreshes the branch lists).
 *
 * Codes marked (req.) aren't in the N6
 * contract; they come from the requirements
 * file (the closest real code).
 */
export const ORG = {
  accountRequestView: "org.account_request.view",
  accountRequestCreate: "org.account_request.create",
  accountRequestApprove: "org.account_request.approve",
  policyConfigure: "org.policy.configure",
  policyResolve: "org.policy.resolve", // (req.)
  overrideRequest: "org.policy.override.request",
  overrideApprove: "org.policy.override.approve",
  costCenterManage: "org.cost_center.manage",
  dimensionManage: "org.segment.manage", // (req.)
  intercompanyCreate: "org.intercompany.create",
  intercompanyReconcile: "org.intercompany.reconcile", // (req.)
  consolidationGenerate: "org.consolidation.generate",
  activationConfigure: "org.activation.configure", // (req.)
  postingGuardCheck: "org.posting_guard.check", // (req.)
  branchRestructure: "org.branch.restructure",
  taxIdentityManage: "org.tax_identity.manage", // (req.)
  settingsManage: "org.restaurant.update", // closest: org-wide settings
} as const;

type Params = Record<string, string | number | boolean | undefined>;

const ROOT = "/organization";
const KEY = ["organization", "governance"] as const;

function useOrgQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true, keep = true) {
  return useQuery({ queryKey: [...KEY, ...key], queryFn: fn, enabled, placeholderData: keep ? keepPreviousData : undefined });
}

function useOrgMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>, alsoBranches = false) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: KEY }),
        ...(alsoBranches ? [client.invalidateQueries({ queryKey: ["organization", "branches"] })] : []),
      ]);
    },
  });
}

const get = <T>(path: string, params: Params = {}) => menuGet<T>(`${ROOT}${path}`, params);
const send = <T>(method: "post" | "put" | "patch" | "delete", path: string, body?: unknown, key?: string) => menuSend<T>(method, `${ROOT}${path}`, body, key);

const paged = async <T>(path: string, params: Params, page: number, limit: number) => pageOf<T>(await get<unknown>(path, { ...params, limit, offset: (page - 1) * limit }), page, limit);
const listed = async <T>(path: string, params: Params = {}) => listOf<T>(await get<unknown>(path, params));

// ---------- module codes (Z1 §1) ----------
export const useModuleCodes = () =>
  useQuery({
    queryKey: ["glue", "module-codes"],
    queryFn: async () => listOf<ModuleCode>(await menuGet<unknown>("/glue/module-codes")),
    staleTime: 10 * 60_000,
    retry: false,
  });

/*
 * Fallback when the list can't be read (the
 * eight codes Z1 names).
 */
export const MODULE_CODES = ["POS", "SAL", "PUR", "INV", "TRF", "HRM", "ACC", "DRC"] as const;

// ---------- §1 account requests ----------
export const useAccountRequests = (params: Params, page: number, limit: number) => useOrgQuery(["account-requests", params, page, limit], () => paged<AccountRequest>("/account-requests", params, page, limit));

export const useCreateAccountRequest = () => useOrgMutation((body: Record<string, unknown>) => send<AccountRequest>("post", "/account-requests", body));

export const useAccountRequestAction = () =>
  useOrgMutation(({ id, action, body }: { id: string; action: "approve" | "reject" | "cancel"; body?: Record<string, unknown> }) => send<AccountRequest>("post", `/account-requests/${id}/actions/${action}`, body ?? {}));

/*
 * Parents a new account may sit under: the
 * branch book's non-postable accounts.
 */
export const useParentAccounts = (branchId: string) =>
  useOrgQuery(["parent-accounts", branchId], () => listAccounts({ bookId: branchId || undefined, isPostable: false, isActive: true }), true, false);

/*
 * Postable accounts of one branch book (IC
 * from / to accounts).
 */
export const useBranchAccounts = (branchId: string) =>
  useOrgQuery(["branch-accounts", branchId], () => listAccounts({ bookId: branchId, isPostable: true, isActive: true }), Boolean(branchId), false);

// ---------- §2 policies ----------
export const usePolicies = () => useOrgQuery(["policies"], () => listed<Policy>("/policies", { limit: 500 }));

export const useSavePolicy = () =>
  useOrgMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<Policy>("patch", `/policies/${id}`, body) : send<Policy>("post", "/policies", body)));

export const usePolicyVersions = (id: string | undefined) => useOrgQuery(["policy-versions", id], () => listed<PolicyVersion>(`/policies/${id}/versions`), Boolean(id), false);

/*
 * The server needs branch_id here (400 "branch_id must be a UUID"
 * without it) though N6 §2 lists none: the history is per branch.
 */
export const usePolicyHistory = (key: string | undefined, branchId: string) =>
  useOrgQuery(["policy-history", key, branchId], () => listed<PolicyVersion>(`/policies/${encodeURIComponent(key ?? "")}/history`, { branch_id: branchId }), Boolean(key && branchId), false);

export const usePolicyTimeline = (key: string | undefined, branchId: string) =>
  useOrgQuery(["policy-timeline", key, branchId], () => listed<PolicyTimelineEntry>(`/policies/${encodeURIComponent(key ?? "")}/timeline`, { branch_id: branchId || undefined }), Boolean(key), false);

export const usePolicyResolve = (key: string, branchId: string, at: string) =>
  useOrgQuery(["policy-resolve", key, branchId, at], () => get<PolicyResolution>(`/policies/${encodeURIComponent(key)}/resolve`, { branch_id: branchId || undefined, at: at || undefined }), Boolean(key && branchId), false);

export const usePolicyOverrides = (id: string | undefined) => useOrgQuery(["policy-overrides", id], () => listed<PolicyOverride>(`/policies/${id}/overrides`), Boolean(id), false);

export const useRequestOverride = () => useOrgMutation(({ policyId, body }: { policyId: string; body: Record<string, unknown> }) => send<PolicyOverride>("post", `/policies/${policyId}/overrides`, body));

export const useOverrideAction = () =>
  useOrgMutation(({ policyId, overrideId, action, body }: { policyId: string; overrideId: string; action: "approve" | "reject" | "end" | "extend"; body?: Record<string, unknown> }) =>
    send<PolicyOverride>("post", `/policies/${policyId}/overrides/${overrideId}/actions/${action}`, body ?? {}),
  );

export const usePolicyAudit = (params: Params) => useOrgQuery(["policy-audit", params], () => listed<PolicyAuditRow>("/policies/audit", params));

export const exportPolicyAudit = (params: Params) => downloadFile(`${ROOT}/policies/audit/export`, params, "policy-audit.csv");

// ---------- §3 cost centers ----------
export const useOrgCostCenters = (params: Params) => useOrgQuery(["cost-centers", params], () => listed<OrgCostCenter>("/cost-centers", params));

export const useSaveCostCenter = () =>
  useOrgMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<OrgCostCenter>("patch", `/cost-centers/${id}`, body) : send<OrgCostCenter>("post", "/cost-centers", body)));

export const useDeleteCostCenter = () => useOrgMutation((id: string) => send<unknown>("delete", `/cost-centers/${id}`));

// ---------- §4 dimensions ----------
export const useDimensions = () => useOrgQuery(["dimensions"], () => listed<Dimension>("/dimensions"));

export const useDimension = (id: string | undefined) => useOrgQuery(["dimension", id], () => get<Dimension>(`/dimensions/${id}`), Boolean(id), false);

export const useSaveDimension = () =>
  useOrgMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<Dimension>("patch", `/dimensions/${id}`, body) : send<Dimension>("post", "/dimensions", body)));

export const useDeleteDimension = () => useOrgMutation((id: string) => send<unknown>("delete", `/dimensions/${id}`));

export const useSaveDimensionValue = () =>
  useOrgMutation(({ dimensionId, id, body }: { dimensionId: string; id?: string; body: Record<string, unknown> }) =>
    id ? send<unknown>("patch", `/dimensions/${dimensionId}/values/${id}`, body) : send<unknown>("post", `/dimensions/${dimensionId}/values`, body),
  );

export const useDimensionTags = (entityType: string, entityId: string) =>
  useOrgQuery(["dimension-tags", entityType, entityId], async () => tagValueIds(await get<unknown>("/dimension-tags", { entity_type: entityType, entity_id: entityId })), Boolean(entityType && entityId), false);

export const useSaveDimensionTags = () =>
  useOrgMutation((body: { entity_type: string; entity_id: string; value_ids: string[] }) => send<unknown>("put", "/dimension-tags", body));

export const useDeleteDimensionValue = () => useOrgMutation(({ dimensionId, id }: { dimensionId: string; id: string }) => send<unknown>("delete", `/dimensions/${dimensionId}/values/${id}`));

// ---------- §5 intercompany ----------
export const useIcTransactions = (params: Params, page: number, limit: number) =>
  useOrgQuery(["ic", params, page, limit], () => paged<IntercompanyTransaction>("/intercompany-transactions", params, page, limit));

export const useCreateIc = () => useOrgMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => send<IntercompanyTransaction>("post", "/intercompany-transactions", body, key));

export const useIcAction = () =>
  useOrgMutation(({ id, action, body, key }: { id: string; action: "reverse" | "retry"; body?: Record<string, unknown>; key: string }) =>
    send<IntercompanyTransaction>("post", `/intercompany-transactions/${id}/actions/${action}`, body ?? {}, key),
  );

export const useReconciliations = (params: Params) => useOrgQuery(["ic-recon", params], () => listed<IntercompanyReconciliation>("/intercompany-reconciliations", params));

export const useRunReconciliation = () => useOrgMutation(({ body, key }: { body: Record<string, unknown>; key: string }) => send<unknown>("post", "/intercompany-reconciliations/actions/run", body, key));

export const useResolveReconciliation = () =>
  useOrgMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<IntercompanyReconciliation>("post", `/intercompany-reconciliations/${id}/actions/resolve`, body));

// ---------- §6 consolidation ----------
export const useConsolidationRuns = (params: Params) => useOrgQuery(["runs", params], () => listed<ConsolidationRun>("/consolidation-runs", params));

export const useConsolidationRun = (id: string | undefined) => useOrgQuery(["run", id], () => get<ConsolidationRun>(`/consolidation-runs/${id}`), Boolean(id), false);

export const useRunStatements = (id: string | undefined) => useOrgQuery(["run-statements", id], () => get<unknown>(`/consolidation-runs/${id}/statements`), Boolean(id), false);

export const useCreateRun = () => useOrgMutation((body: Record<string, unknown>) => send<ConsolidationRun>("post", "/consolidation-runs", body));

export const exportRun = (id: string, format: "csv" | "json") => downloadFile(`${ROOT}/consolidation-runs/${id}/export`, { format }, `consolidation.${format}`);

/*
 * The server needs the run's id (a bare list
 * answers 400 "UUID is not a string"), so the
 * entries are always asked for one run.
 */
export const useEliminations = (runId: string | undefined) =>
  useOrgQuery(["eliminations", runId], () => listed<EliminationEntry>("/elimination-entries", { consolidation_run_id: runId }), Boolean(runId));

// ---------- §7 activations ----------
export const useActivations = (params: Params) => useOrgQuery(["activations", params], () => listed<Activation>("/activations", params));

export const useCreateActivation = () =>
  useOrgMutation(({ bulk, body }: { bulk: boolean; body: Record<string, unknown> }) => send<unknown>("post", bulk ? "/activations/bulk" : "/activations", body));

export const useUpdateActivation = () => useOrgMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<Activation>("patch", `/activations/${id}`, body));

export const useRevokeActivation = () => useOrgMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<Activation>("post", `/activations/${id}/actions/revoke`, body));

export const checkPostingGuard = (params: { branch_id: string; module_code: string; date: string }) => get<PostingGuardResult>("/posting-guard/check", params);

// ---------- §8 hierarchy ----------
export const useHierarchy = (asOf: string) => useOrgQuery(["hierarchy", asOf], () => listed<HierarchyNode>("/hierarchy", { as_of: asOf || undefined }));

export const useHierarchyHistory = (branchId: string) => useOrgQuery(["hierarchy-history", branchId], () => listed<HierarchyHistoryRow>(`/branches/${branchId}/hierarchy-history`), Boolean(branchId), false);

export const useRestructure = () =>
  useOrgMutation(({ branchId, body }: { branchId: string; body: Record<string, unknown> }) => send<unknown>("post", `/branches/${branchId}/actions/restructure`, body), true);

export const useCancelRestructure = () =>
  useOrgMutation(({ branchId, historyId }: { branchId: string; historyId: string }) => send<unknown>("post", `/branches/${branchId}/hierarchy-history/${historyId}/actions/cancel`), true);

export const useLinkRules = () => useOrgQuery(["link-rules"], () => listed<ContractLinkRule>("/contract-linking-rules"));

export const useSaveLinkRules = () => useOrgMutation((rules: ContractLinkRule[]) => send<unknown>("put", "/contract-linking-rules", { rules }));

// ---------- §9 tax identities ----------
export const useTaxIdentities = (branchId: string) => useOrgQuery(["tax-identities", branchId], () => listed<TaxIdentity>(`/branches/${branchId}/tax-identities`), Boolean(branchId), false);

export const useActiveTaxIdentity = (branchId: string, date: string) =>
  useQuery({
    queryKey: [...KEY, "tax-identity-active", branchId, date],
    queryFn: () => get<TaxIdentity>(`/branches/${branchId}/tax-identities/active`, { date: date || undefined }),
    enabled: Boolean(branchId),
    retry: false,
  });

export const useExpiringTaxIdentities = (days: number) => useOrgQuery(["tax-identities-expiring", days], () => listed<TaxIdentity>("/tax-identities/expiring", { days }));

export const useSaveTaxIdentity = () =>
  useOrgMutation(({ branchId, id, body }: { branchId: string; id?: string; body: Record<string, unknown> }) =>
    id ? send<TaxIdentity>("patch", `/branches/${branchId}/tax-identities/${id}`, body) : send<TaxIdentity>("post", `/branches/${branchId}/tax-identities`, body),
  );

// ---------- §10 settings ----------
export const useOrgSettings = () => useOrgQuery(["settings"], () => get<OrgSettings>("/settings"), true, false);

export const useSaveOrgSettings = () => useOrgMutation((body: Record<string, unknown>) => send<OrgSettings>("patch", "/settings", body));

/*
 * ==========================================
 * DIMENSION REPORT — sources (built in the
 * browser until the backend adds a report,
 * findings §11)
 * ==========================================
 *
 * The tags of many records at once, and the
 * N7 cost-center report of each branch for a
 * period (revenue / expense / net, per center
 * and in total).
 */
export function useTagsOfMany(records: readonly { type: string; id: string }[]) {
  return useQueries({
    queries: records.map((record) => ({
      queryKey: [...KEY, "dimension-tags", record.type, record.id],
      queryFn: async () => tagValueIds(await get<unknown>("/dimension-tags", { entity_type: record.type, entity_id: record.id })),
      retry: false,
    })),
  });
}

export interface BranchCostReport {
  items: { cost_center_id: string | null; code?: string | null; total_revenue?: string; total_expense?: string; total_net?: string }[];
  totals?: { revenue?: string; expense?: string; net?: string } | null;
}

export function useBranchCostReports(branchIds: readonly string[], from: string, to: string, enabled: boolean) {
  return useQueries({
    queries: branchIds.map((branchId) => ({
      queryKey: ["accounting", "cost-centers", "report", "dimension-report", branchId, from, to],
      queryFn: async (): Promise<BranchCostReport> => {
        const data = await menuGet<unknown>("/accounting/cost-centers/report", { branch_id: branchId, from, to, include_children: true });
        const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Partial<BranchCostReport>;

        return { items: listOf<BranchCostReport["items"][number]>(data), totals: box.totals ?? null };
      },
      enabled,
      retry: false,
    })),
  });
}

export function useDimensionsWithValues(ids: readonly string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: [...KEY, "dimension", id],
      queryFn: () => get<Dimension>(`/dimensions/${id}`),
      retry: false,
    })),
  });
}
