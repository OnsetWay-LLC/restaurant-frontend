import {
  getApiClient,
} from "@onsetway/api-client";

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
export async function listPositions(params: { page: number; limit: number; search?: string }): Promise<{
  items: Position[];
  total: number;
}> {
  const { data } = await getApiClient().get<PositionPageDto>("/hr/positions", {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search?.trim() || undefined,
    },
  });

  return { items: data.items.map(mapPosition), total: data.total };
}

/*
 * Every position (pickers and the "reports
 * to" names), 100 per page.
 */
export async function listAllPositions(): Promise<Position[]> {
  const all: Position[] = [];

  for (let page = 1; page <= 20; page += 1) {
    const { items, total } = await listPositions({ page, limit: 100 });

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
