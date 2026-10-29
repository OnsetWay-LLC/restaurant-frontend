import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapFxRate,
  mapFxStatus,
} from "./fx-logic";

import type {
  CreateFxRateDto,
  FxFetchResultDto,
  FxRate,
  FxRateDto,
  FxRateParams,
  FxSettingsDto,
  FxStatus,
  FxStatusDto,
} from "./fx.types";

/*
 * ==========================================
 * EXCHANGE RATES API (ACC-FX §2)
 * ==========================================
 *
 * Head office only. View: org.fx_rate.view;
 * enter / delete / fetch / settings:
 * org.fx_rate.manage.
 */
const BASE = "/organization/exchange-rates";

export async function getFxStatus(): Promise<FxStatus> {
  const { data } = await getApiClient().get<FxStatusDto>(`${BASE}/status`);

  return mapFxStatus(data);
}

export async function listFxRates(params: FxRateParams): Promise<{ items: FxRate[]; total: number }> {
  const { data } = await getApiClient().get<{ items: FxRateDto[]; total: number }>(BASE, {
    params: {
      currency_code: params.currency || undefined,
      source: params.source || undefined,
      date_from: params.from || undefined,
      date_to: params.to || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return { items: data.items.map(mapFxRate), total: data.total };
}

export async function createFxRate(body: CreateFxRateDto): Promise<FxRate> {
  const { data } = await getApiClient().post<FxRateDto>(BASE, body);

  return mapFxRate(data);
}

export async function deleteFxRate(id: string): Promise<void> {
  await getApiClient().delete(`${BASE}/${id}`);
}

export async function putFxSettings(body: FxSettingsDto): Promise<FxStatus> {
  const { data } = await getApiClient().put<FxStatusDto>(`${BASE}/settings`, body);

  return mapFxStatus(data);
}

export async function fetchFxNow(): Promise<FxFetchResultDto> {
  const { data } = await getApiClient().post<FxFetchResultDto>(`${BASE}/fetch`);

  return data;
}
