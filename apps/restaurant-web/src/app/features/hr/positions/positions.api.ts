import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  flattenOrgChart,
  mapPosition,
} from "./position-logic";

import type {
  CreatePositionRequestDto,
  OrgChartDto,
  OrgChartRow,
  Position,
  PositionDto,
  PositionPageDto,
  UpdatePositionRequestDto,
} from "./positions.types";

/*
 * ==========================================
 * POSITIONS API (HR & Attendance v1.0 §3)
 * ==========================================
 *
 *   POST  /hr/positions                        hr.position.create
 *   GET   /hr/positions?page=&limit=&search=   hr.position.view
 *   GET   /hr/positions/:id                    hr.position.view
 *   PATCH /hr/positions/:id                    hr.position.update (null clears; active)
 *   GET   /hr/org-chart?branch_id=             hr.position.view
 */
export async function listPositions(params: {
  page: number;
  limit: number;
  search?: string;
  /*
   * Archive contract (2026-10-21): default
   * (active) | archived | all.
   */
  status?: "active" | "archived" | "all";
}): Promise<{
  items: Position[];
  total: number;
}> {
  const { data } = await getApiClient().get<PositionPageDto>("/hr/positions", {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search?.trim() || undefined,
      status: params.status,
    },
  });

  return { items: data.items.map(mapPosition), total: data.total };
}

/*
 * Every position (pickers and the "reports
 * to" names), 100 per page.
 */
export async function listAllPositions(
  status?: "active" | "archived" | "all",
): Promise<Position[]> {
  const all: Position[] = [];

  for (let page = 1; page <= 20; page += 1) {
    const { items, total } = await listPositions({ page, limit: 100, status });

    all.push(...items);

    if (all.length >= total || items.length === 0) {
      break;
    }
  }

  return all;
}

export async function getPosition(positionId: string): Promise<Position> {
  const { data } = await getApiClient().get<PositionDto>(`/hr/positions/${positionId}`);

  return mapPosition(data);
}

export async function createPosition(body: CreatePositionRequestDto): Promise<Position> {
  const { data } = await getApiClient().post<PositionDto>("/hr/positions", body);

  return mapPosition(data);
}

export async function updatePosition(positionId: string, body: UpdatePositionRequestDto): Promise<Position> {
  const { data } = await getApiClient().patch<PositionDto>(`/hr/positions/${positionId}`, body);

  return mapPosition(data);
}

export async function getOrgChart(branchId: string | null): Promise<OrgChartRow[]> {
  const { data } = await getApiClient().get<OrgChartDto>("/hr/org-chart", {
    params: {
      branch_id: branchId ?? undefined,
    },
  });

  return flattenOrgChart(data.roots ?? []);
}

/*
 * DELETE (after-test contract §A): never used
 * → { deleted }; has history → { archived }.
 * hr.position.update — employees / child titles → 409 POSITION_IN_USE
 */
export async function deletePosition(id: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/hr/positions/${id}`);

  return data ?? {};
}

/*
 * POST /hr/positions/:id/restore (hr.position.update, tenant)
 * 409 PARENT_POSITION_ARCHIVED when the title
 * it reports to is archived / stopped.
 */
export async function restorePosition(positionId: string): Promise<Position> {
  const { data } = await getApiClient().post<PositionDto>(`/hr/positions/${positionId}/restore`);

  return mapPosition(data);
}
