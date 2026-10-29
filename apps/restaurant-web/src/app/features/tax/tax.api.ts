import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapAudit,
  mapBranch,
  mapBranchRates,
  mapChannel,
  mapExemption,
  mapGroup,
  mapOverride,
  mapRate,
  mapReason,
  mapSettings,
  mapSetupStatus,
} from "./tax-logic";

import type {
  AuditEntry,
  AuditEntryDto,
  BranchRates,
  BranchRatesDto,
  CalcLogDetailDto,
  CalcLogEntryDto,
  ChannelTaxGroup,
  ChannelTaxGroupDto,
  ComputeRequestDto,
  ComputeResultDto,
  CreateExemptionDto,
  CreateOverrideDto,
  CreateReasonDto,
  CreateTaxGroupDto,
  CreateTaxRateDto,
  Exemption,
  ExemptionDto,
  ExemptionReason,
  ExemptionReasonDto,
  ExemptionStatus,
  MenuItemOptionDto,
  Paged,
  PatchReasonDto,
  PatchTaxGroupDto,
  PutBranchTaxConfigDto,
  PutTaxSettingsDto,
  RateOverride,
  RateOverrideDto,
  SetupIssueDto,
  SetupStatus,
  TaxBranch,
  TaxBranchDto,
  TaxChannel,
  TaxGroup,
  TaxGroupDto,
  TaxRate,
  TaxRateDto,
  TaxSettings,
  TaxSettingsDto,
} from "./tax.types";

/*
 * ==========================================
 * TAX API (TAX v2.1)
 * ==========================================
 *
 * Settings, groups, rates, channels, branches
 * and the change log: the head office (tax.
 * config.view / configure, tenant). A branch
 * sees its own rates and overrides (branch).
 * Compute = preview only (never uses up an
 * exemption).
 */
const api = () => getApiClient();

// ---------- §2 settings ----------
export async function getSettings(): Promise<TaxSettings> {
  const { data } = await api().get<TaxSettingsDto>("/tax/settings");

  return mapSettings(data);
}

export async function putSettings(body: PutTaxSettingsDto): Promise<TaxSettings> {
  const { data } = await api().put<TaxSettingsDto>("/tax/settings", body);

  return mapSettings(data);
}

export async function putExemptItems(itemIds: string[]): Promise<TaxSettings> {
  const { data } = await api().put<TaxSettingsDto>("/tax/settings/service-charge-exempt-items", { item_ids: itemIds });

  return mapSettings(data);
}

// ---------- §3 groups ----------
export async function listGroups(includeInactive = true): Promise<TaxGroup[]> {
  const { data } = await api().get<TaxGroupDto[]>("/tax/groups", { params: { include_inactive: includeInactive } });

  return data.map(mapGroup);
}

export async function getGroup(id: string): Promise<TaxGroup> {
  const { data } = await api().get<TaxGroupDto>(`/tax/groups/${id}`);

  return mapGroup(data);
}

export async function createGroup(body: CreateTaxGroupDto): Promise<TaxGroup> {
  const { data } = await api().post<TaxGroupDto>("/tax/groups", body);

  return mapGroup(data);
}

export async function patchGroup(id: string, body: PatchTaxGroupDto): Promise<TaxGroup> {
  const { data } = await api().patch<TaxGroupDto>(`/tax/groups/${id}`, body);

  return mapGroup(data);
}

// ---------- §4 rates ----------
export async function listRates(includeCancelled = true): Promise<TaxRate[]> {
  const { data } = await api().get<TaxRateDto[]>("/tax/rates", { params: { include_cancelled: includeCancelled } });

  return data.map(mapRate);
}

export async function createRate(body: CreateTaxRateDto): Promise<TaxRate> {
  const { data } = await api().post<TaxRateDto>("/tax/rates", body);

  return mapRate(data);
}

export async function cancelRate(id: string): Promise<TaxRate> {
  const { data } = await api().post<TaxRateDto>(`/tax/rates/${id}/cancel`);

  return mapRate(data);
}

// ---------- §5 channels ----------
export async function listChannels(): Promise<ChannelTaxGroup[]> {
  const { data } = await api().get<ChannelTaxGroupDto[]>("/tax/channels");

  return data.map(mapChannel);
}

export async function putChannel(channel: TaxChannel, groupId: string | null): Promise<ChannelTaxGroup[]> {
  const { data } = await api().put<ChannelTaxGroupDto[]>(`/tax/channels/${channel}`, { tax_group_id: groupId });

  return data.map(mapChannel);
}

// ---------- §6 branches ----------
export async function listTaxBranches(): Promise<TaxBranch[]> {
  const { data } = await api().get<TaxBranchDto[]>("/tax/branches");

  return data.map(mapBranch);
}

export async function putBranchConfig(branchId: string, body: PutBranchTaxConfigDto): Promise<TaxBranch> {
  const { data } = await api().put<TaxBranchDto>(`/tax/branches/${branchId}/config`, body);

  return mapBranch(data);
}

export async function getBranchRates(branchId: string): Promise<BranchRates> {
  const { data } = await api().get<BranchRatesDto>(`/tax/branches/${branchId}/rates`);

  return mapBranchRates(data);
}

// ---------- §7 overrides ----------
export async function listBranchOverrides(branchId: string, currentOnly: boolean): Promise<RateOverride[]> {
  const { data } = await api().get<RateOverrideDto[]>(`/tax/branches/${branchId}/rate-overrides`, {
    params: { current_only: currentOnly },
  });

  return data.map(mapOverride);
}

export async function createOverride(branchId: string, body: CreateOverrideDto): Promise<RateOverride> {
  const { data } = await api().post<RateOverrideDto>(`/tax/branches/${branchId}/rate-overrides`, body);

  return mapOverride(data);
}

export async function endOverride(branchId: string, id: string): Promise<RateOverride> {
  const { data } = await api().post<RateOverrideDto>(`/tax/branches/${branchId}/rate-overrides/${id}/end`);

  return mapOverride(data);
}

export async function listAllOverrides(params: { branchId?: string; currentOnly: boolean }): Promise<RateOverride[]> {
  const { data } = await api().get<RateOverrideDto[]>("/tax/rate-overrides", {
    params: { branch_id: params.branchId || undefined, current_only: params.currentOnly },
  });

  return data.map(mapOverride);
}

// ---------- §8 setup status + change log ----------
export async function getSetupStatus(): Promise<SetupStatus> {
  const { data } = await api().get<{ ready: boolean; issues: SetupIssueDto[] }>("/tax/setup-status");

  return mapSetupStatus(data);
}

export interface AuditParams {
  entity?: string;
  branchId?: string;
  page: number;
  limit: number;
}

export async function listAudit(params: AuditParams): Promise<Paged<AuditEntry>> {
  const { data } = await api().get<Paged<AuditEntryDto>>("/tax/config-audit", {
    params: { entity: params.entity || undefined, branch_id: params.branchId || undefined, page: params.page, limit: params.limit },
  });

  return { ...data, items: data.items.map(mapAudit) };
}

// ---------- §10 compute ----------
export async function compute(body: ComputeRequestDto): Promise<ComputeResultDto> {
  const { data } = await api().post<ComputeResultDto>("/tax/compute", body);

  return data;
}

// ---------- §11 calculation log ----------
export interface CalcLogParams {
  dateFrom: string;
  dateTo: string;
  branchId?: string;
  sourceType?: string;
  page: number;
  limit: number;
}

export async function listCalcLog(params: CalcLogParams): Promise<Paged<CalcLogEntryDto>> {
  const { data } = await api().get<Paged<CalcLogEntryDto>>("/tax/calculation-log", {
    params: {
      date_from: params.dateFrom,
      date_to: params.dateTo,
      branch_id: params.branchId || undefined,
      source_document_type: params.sourceType || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return data;
}

export async function getCalcLog(id: string): Promise<CalcLogDetailDto> {
  const { data } = await api().get<CalcLogDetailDto>(`/tax/calculation-log/${id}`);

  return data;
}

// ---------- §12 exemption reasons ----------
export async function listReasons(all: boolean): Promise<ExemptionReason[]> {
  const { data } = await api().get<ExemptionReasonDto[]>("/tax/exemption-reasons", { params: all ? { all: true } : {} });

  return data.map(mapReason);
}

export async function createReason(body: CreateReasonDto): Promise<ExemptionReason> {
  const { data } = await api().post<ExemptionReasonDto>("/tax/exemption-reasons", body);

  return mapReason(data);
}

export async function patchReason(id: string, body: PatchReasonDto): Promise<ExemptionReason> {
  const { data } = await api().patch<ExemptionReasonDto>(`/tax/exemption-reasons/${id}`, body);

  return mapReason(data);
}

// ---------- §13 exemptions ----------
export interface ExemptionParams {
  branchId?: string;
  status?: ExemptionStatus;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  page: number;
  limit: number;
}

export async function listExemptions(params: ExemptionParams): Promise<Paged<Exemption>> {
  const { data } = await api().get<Paged<ExemptionDto>>("/tax/exemptions", {
    params: {
      branch_id: params.branchId || undefined,
      status: params.status || undefined,
      date_from: params.dateFrom || undefined,
      date_to: params.dateTo || undefined,
      q: params.q || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return { ...data, items: data.items.map(mapExemption) };
}

export async function getExemption(id: string): Promise<Exemption> {
  const { data } = await api().get<ExemptionDto>(`/tax/exemptions/${id}`);

  return mapExemption(data);
}

export async function createExemption(body: CreateExemptionDto): Promise<Exemption> {
  const { data } = await api().post<ExemptionDto>("/tax/exemptions", body);

  return mapExemption(data);
}

export async function uploadExemptionFile(id: string, file: File): Promise<Exemption> {
  const body = new FormData();

  body.append("file", file);

  const { data } = await api().post<ExemptionDto>(`/tax/exemptions/${id}/attachment`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return mapExemption(data);
}

export async function fetchExemptionFile(id: string): Promise<Blob> {
  const { data } = await api().get<Blob>(`/tax/exemptions/${id}/attachment`, { responseType: "blob" });

  return data;
}

export type ExemptionDecision = "approve" | "reject" | "cancel";

export async function decideExemption(id: string, decision: ExemptionDecision, reason?: string): Promise<Exemption> {
  const { data } = await api().post<ExemptionDto>(`/tax/exemptions/${id}/${decision}`, decision === "reject" ? { reason } : undefined);

  return mapExemption(data);
}

// ---------- menu items (MNU v1.1) ----------
export async function searchMenuItems(search: string): Promise<MenuItemOptionDto[]> {
  const { data } = await api().get<{ items: MenuItemOptionDto[] }>("/menu/items", {
    params: { search: search || undefined, status: "active", limit: 50 },
  });

  return data.items;
}
