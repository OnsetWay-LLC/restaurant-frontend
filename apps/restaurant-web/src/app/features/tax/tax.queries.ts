import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  cancelRate,
  compute,
  createExemption,
  createGroup,
  createOverride,
  createRate,
  createReason,
  decideExemption,
  endOverride,
  fetchExemptionFile,
  getBranchRates,
  getCalcLog,
  getExemption,
  getGroup,
  getSettings,
  getSetupStatus,
  listAllOverrides,
  listAudit,
  listBranchOverrides,
  listCalcLog,
  listChannels,
  listExemptions,
  listGroups,
  listRates,
  listReasons,
  listTaxBranches,
  patchGroup,
  patchReason,
  putBranchConfig,
  putChannel,
  putExemptItems,
  putSettings,
  searchMenuItems,
  uploadExemptionFile,
  type AuditParams,
  type CalcLogParams,
  type ExemptionDecision,
  type ExemptionParams,
} from "./tax.api";

import type {
  ComputeRequestDto,
  CreateExemptionDto,
  CreateOverrideDto,
  CreateReasonDto,
  CreateTaxGroupDto,
  CreateTaxRateDto,
  PatchReasonDto,
  PatchTaxGroupDto,
  PutBranchTaxConfigDto,
  PutTaxSettingsDto,
  TaxChannel,
} from "./tax.types";

/*
 * Everything under ["tax"]: a change anywhere
 * may move the setup checklist, so a save
 * refreshes the whole module.
 */
export const taxKeys = {
  all: ["tax"] as const,
  settings: ["tax", "settings"] as const,
  setupStatus: ["tax", "setup-status"] as const,
  groups: ["tax", "groups"] as const,
  group: (id: string) => ["tax", "groups", id] as const,
  rates: ["tax", "rates"] as const,
  channels: ["tax", "channels"] as const,
  branches: ["tax", "branches"] as const,
  branchRates: (branchId: string) => ["tax", "branch-rates", branchId] as const,
  branchOverrides: (branchId: string, currentOnly: boolean) => ["tax", "branch-overrides", branchId, currentOnly] as const,
  overrides: (branchId: string, currentOnly: boolean) => ["tax", "overrides", branchId, currentOnly] as const,
  audit: (params: AuditParams) => ["tax", "audit", params] as const,
  calcLog: (params: CalcLogParams) => ["tax", "calculation-log", params] as const,
  calcLogEntry: (id: string) => ["tax", "calculation-log", "entry", id] as const,
  reasons: (all: boolean) => ["tax", "reasons", all] as const,
  exemptions: (params: ExemptionParams) => ["tax", "exemptions", params] as const,
  exemption: (id: string) => ["tax", "exemption", id] as const,
  exemptionFile: (id: string) => ["tax", "exemption-file", id] as const,
  menuItems: (search: string) => ["menu", "items", "tax-picker", search] as const,
};

function useTaxMutation<TArgs, TResult>(mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: taxKeys.all }),
  });
}

// ---------- settings ----------
export function useTaxSettings(enabled = true) {
  return useQuery({ queryKey: taxKeys.settings, queryFn: getSettings, enabled });
}

export function usePutTaxSettings() {
  return useTaxMutation((body: PutTaxSettingsDto) => putSettings(body));
}

export function usePutExemptItems() {
  return useTaxMutation((itemIds: string[]) => putExemptItems(itemIds));
}

export function useSetupStatus(enabled = true) {
  return useQuery({ queryKey: taxKeys.setupStatus, queryFn: getSetupStatus, enabled });
}

// ---------- groups ----------
/*
 * `GET /tax/groups` is open to any scope: it
 * is the list the menu (and the preview)
 * pick from.
 */
export function useTaxGroups(enabled = true) {
  return useQuery({ queryKey: taxKeys.groups, queryFn: () => listGroups(true), enabled });
}

export function useTaxGroup(id: string | null) {
  return useQuery({ queryKey: taxKeys.group(id ?? ""), queryFn: () => getGroup(id ?? ""), enabled: Boolean(id) });
}

export function useCreateGroup() {
  return useTaxMutation((body: CreateTaxGroupDto) => createGroup(body));
}

export function usePatchGroup() {
  return useTaxMutation(({ id, body }: { id: string; body: PatchTaxGroupDto }) => patchGroup(id, body));
}

// ---------- rates ----------
export function useTaxRates(enabled = true) {
  return useQuery({ queryKey: taxKeys.rates, queryFn: () => listRates(true), enabled });
}

export function useCreateRate() {
  return useTaxMutation((body: CreateTaxRateDto) => createRate(body));
}

export function useCancelRate() {
  return useTaxMutation((id: string) => cancelRate(id));
}

// ---------- channels ----------
export function useTaxChannels(enabled = true) {
  return useQuery({ queryKey: taxKeys.channels, queryFn: listChannels, enabled });
}

export function usePutChannel() {
  return useTaxMutation(({ channel, groupId }: { channel: TaxChannel; groupId: string | null }) => putChannel(channel, groupId));
}

// ---------- branches ----------
export function useTaxBranches(enabled = true) {
  return useQuery({ queryKey: taxKeys.branches, queryFn: listTaxBranches, enabled });
}

export function usePutBranchConfig() {
  return useTaxMutation(({ branchId, body }: { branchId: string; body: PutBranchTaxConfigDto }) => putBranchConfig(branchId, body));
}

export function useBranchRates(branchId: string) {
  return useQuery({ queryKey: taxKeys.branchRates(branchId), queryFn: () => getBranchRates(branchId), enabled: Boolean(branchId) });
}

// ---------- overrides ----------
export function useBranchOverrides(branchId: string, currentOnly: boolean) {
  return useQuery({
    queryKey: taxKeys.branchOverrides(branchId, currentOnly),
    queryFn: () => listBranchOverrides(branchId, currentOnly),
    enabled: Boolean(branchId),
    placeholderData: keepPreviousData,
  });
}

export function useAllOverrides(branchId: string, currentOnly: boolean) {
  return useQuery({
    queryKey: taxKeys.overrides(branchId, currentOnly),
    queryFn: () => listAllOverrides({ branchId, currentOnly }),
    placeholderData: keepPreviousData,
  });
}

export function useCreateOverride(branchId: string) {
  return useTaxMutation((body: CreateOverrideDto) => createOverride(branchId, body));
}

export function useEndOverride(branchId: string) {
  return useTaxMutation((id: string) => endOverride(branchId, id));
}

// ---------- logs ----------
export function useTaxAudit(params: AuditParams) {
  return useQuery({ queryKey: taxKeys.audit(params), queryFn: () => listAudit(params), placeholderData: keepPreviousData });
}

export function useCalcLog(params: CalcLogParams) {
  return useQuery({ queryKey: taxKeys.calcLog(params), queryFn: () => listCalcLog(params), placeholderData: keepPreviousData });
}

export function useCalcLogEntry(id: string | null) {
  return useQuery({ queryKey: taxKeys.calcLogEntry(id ?? ""), queryFn: () => getCalcLog(id ?? ""), enabled: Boolean(id) });
}

// ---------- compute ----------
export function useCompute() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: ComputeRequestDto) => compute(body),
    // each preview lands in the calculation log
    onSuccess: () => client.invalidateQueries({ queryKey: ["tax", "calculation-log"] }),
  });
}

// ---------- exemption reasons ----------
export function useExemptionReasons(all: boolean, enabled = true) {
  return useQuery({ queryKey: taxKeys.reasons(all), queryFn: () => listReasons(all), enabled });
}

export function useCreateReason() {
  return useTaxMutation((body: CreateReasonDto) => createReason(body));
}

export function usePatchReason() {
  return useTaxMutation(({ id, body }: { id: string; body: PatchReasonDto }) => patchReason(id, body));
}

// ---------- exemptions ----------
export function useExemptions(params: ExemptionParams, enabled = true) {
  return useQuery({
    queryKey: taxKeys.exemptions(params),
    queryFn: () => listExemptions(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useExemption(id: string | null) {
  return useQuery({ queryKey: taxKeys.exemption(id ?? ""), queryFn: () => getExemption(id ?? ""), enabled: Boolean(id) });
}

export function useExemptionFile(id: string, enabled: boolean) {
  return useQuery({ queryKey: taxKeys.exemptionFile(id), queryFn: () => fetchExemptionFile(id), enabled, staleTime: Infinity });
}

export function useCreateExemption() {
  return useTaxMutation((body: CreateExemptionDto) => createExemption(body));
}

export function useUploadExemptionFile() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => uploadExemptionFile(id, file),
    onSuccess: (_, { id }) =>
      Promise.all([
        client.invalidateQueries({ queryKey: taxKeys.all }),
        client.removeQueries({ queryKey: taxKeys.exemptionFile(id) }),
      ]),
  });
}

export function useDecideExemption() {
  return useTaxMutation(({ id, decision, reason }: { id: string; decision: ExemptionDecision; reason?: string }) =>
    decideExemption(id, decision, reason),
  );
}

// ---------- menu items ----------
export function useMenuItemSearch(search: string, enabled = true) {
  return useQuery({
    queryKey: taxKeys.menuItems(search),
    queryFn: () => searchMenuItems(search),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
