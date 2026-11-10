import {
  getApiClient,
} from "@onsetway/api-client";

import {
  pagedOf,
} from "./platform-logic";

import type {
  AdapterCode,
  AdapterConfig,
  AdapterDefaults,
  MenuSyncPreviewRow,
  MenuSyncRunResult,
  MenuSyncStateRow,
  QueueItem,
  QueueParams,
  QueueStats,
  RatingParams,
  RatingRow,
  RatingSummary,
  SaveAdapterDto,
  SaveRatingDto,
  SaveRatingResult,
  SyncPendingResult,
  TestConnectionResult,
} from "./platform.types";

/*
 * ==========================================
 * DELIVERY PLATFORMS API (N5_DLV_PLAT)
 * ==========================================
 */
const api = () => getApiClient();

const BASE = "/delivery/platform";

const listOf = <T>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : pagedOf<T>(data).items);

// ---------- §2 adapters ----------
export async function listAdapters(): Promise<AdapterConfig[]> {
  const { data } = await api().get<unknown>(`${BASE}/adapters`);

  return listOf<AdapterConfig>(data);
}

export async function getAdapterDefaults(adapter: AdapterCode): Promise<AdapterDefaults> {
  const { data } = await api().get<AdapterDefaults>(`${BASE}/adapters/defaults/${adapter}`);

  return data;
}

export async function getAdapter(providerId: string): Promise<AdapterConfig> {
  const { data } = await api().get<AdapterConfig>(`${BASE}/adapters/${providerId}`);

  return data;
}

export async function saveAdapter(providerId: string, body: SaveAdapterDto): Promise<AdapterConfig> {
  const { data } = await api().put<AdapterConfig>(`${BASE}/adapters/${providerId}`, body);

  return data;
}

export async function setAdapterEnabled(providerId: string, enabled: boolean): Promise<AdapterConfig> {
  const { data } = await api().post<AdapterConfig>(`${BASE}/adapters/${providerId}/actions/${enabled ? "enable" : "disable"}`);

  return data;
}

export async function testConnection(providerId: string, path?: string): Promise<TestConnectionResult> {
  const { data } = await api().post<TestConnectionResult>(`${BASE}/adapters/${providerId}/actions/test-connection`, path ? { path } : {});

  return data;
}

export async function previewNormalize(providerId: string, payload: unknown): Promise<unknown> {
  const { data } = await api().post<unknown>(`${BASE}/adapters/${providerId}/actions/preview-normalize`, { payload });

  return data;
}

export async function installStatementTemplate(providerId: string): Promise<unknown> {
  const { data } = await api().post<unknown>(`${BASE}/adapters/${providerId}/actions/install-statement-template`);

  return data;
}

export async function installCommissionRule(
  providerId: string,
  body: { rate_percent: number; commission_base?: string; effective_from: string },
): Promise<unknown> {
  const { data } = await api().post<unknown>(`${BASE}/adapters/${providerId}/actions/install-commission-rule`, body);

  return data;
}

// ---------- §4 queue ----------
export async function listQueue(params: QueueParams): Promise<{ items: QueueItem[]; total: number }> {
  const { data } = await api().get<unknown>(`${BASE}/queue`, {
    params: {
      provider_id: params.providerId || undefined,
      status: params.status || undefined,
      action: params.action || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return pagedOf<QueueItem>(data);
}

export async function getQueueStats(): Promise<QueueStats> {
  const { data } = await api().get<QueueStats>(`${BASE}/queue/stats`);

  return data;
}

export async function getQueueItem(id: string): Promise<QueueItem> {
  const { data } = await api().get<QueueItem>(`${BASE}/queue/${id}`);

  return data;
}

export async function queueAction(id: string, action: "retry" | "discard"): Promise<QueueItem> {
  const { data } = await api().post<QueueItem>(`${BASE}/queue/${id}/actions/${action}`);

  return data;
}

// ---------- §5 menu sync ----------
export async function menuSyncPreview(providerId: string, branchId?: string): Promise<MenuSyncPreviewRow[]> {
  const { data } = await api().get<unknown>(`${BASE}/menu-sync/preview`, { params: { provider_id: providerId, branch_id: branchId || undefined } });

  return listOf<MenuSyncPreviewRow>(data);
}

export async function menuSyncState(providerId: string, branchId?: string): Promise<MenuSyncStateRow[]> {
  const { data } = await api().get<unknown>(`${BASE}/menu-sync/state`, { params: { provider_id: providerId, branch_id: branchId || undefined } });

  return listOf<MenuSyncStateRow>(data);
}

export async function runMenuSync(body: { provider_id: string; branch_id?: string; full?: boolean }): Promise<MenuSyncRunResult[]> {
  const { data } = await api().post<MenuSyncRunResult[] | MenuSyncRunResult>(`${BASE}/menu-sync/actions/run`, body);

  return Array.isArray(data) ? data : [data];
}

// ---------- §7 ratings ----------
const ratingQuery = (params: Omit<RatingParams, "page" | "limit"> & { page?: number; limit?: number }) => ({
  provider_id: params.providerId || undefined,
  branch_id: params.branchId || undefined,
  scope: params.scope || undefined,
  max_stars: params.maxStars || undefined,
  from: params.from || undefined,
  to: params.to || undefined,
  page: params.page,
  limit: params.limit,
});

export async function listRatings(params: RatingParams): Promise<{ items: RatingRow[]; total: number }> {
  const { data } = await api().get<unknown>(`${BASE}/ratings`, { params: ratingQuery(params) });

  return pagedOf<RatingRow>(data);
}

export async function getRatingSummary(params: Omit<RatingParams, "page" | "limit">): Promise<RatingSummary> {
  const { data } = await api().get<RatingSummary>(`${BASE}/ratings/summary`, { params: ratingQuery(params) });

  return data;
}

export async function addRating(body: SaveRatingDto): Promise<SaveRatingResult> {
  const { data } = await api().post<SaveRatingResult>(`${BASE}/ratings`, body);

  return data;
}

export async function syncPendingRatings(): Promise<SyncPendingResult> {
  const { data } = await api().post<SyncPendingResult>(`${BASE}/ratings/actions/sync-pending`);

  return data;
}
