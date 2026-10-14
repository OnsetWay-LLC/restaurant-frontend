import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
  Paged,
} from "../attendance/attendance.types";

import {
  mapCriterion,
  mapReview,
} from "./performance-logic";

import type {
  AcknowledgeReviewDto,
  CreateCriterionDto,
  CreateReviewDto,
  PerformanceReview,
  PerformanceReviewDto,
  ReviewCriterion,
  ReviewCriterionDto,
  ReviewStatus,
  UpdateCriterionDto,
  UpdateReviewDto,
} from "./performance.types";

/*
 * ==========================================
 * PERFORMANCE REVIEWS API (HR v1.2 §5)
 * ==========================================
 *
 * GET   /hr/review-criteria?include_inactive   hr.performance.review
 * POST  /hr/review-criteria                    hr.performance.configure
 * PATCH /hr/review-criteria/:id                hr.performance.configure
 *
 * POST  /hr/performance-reviews                hr.performance.review
 * PATCH /hr/performance-reviews/:id            the reviewer, draft only
 * POST  …/:id/actions/submit                   the reviewer
 * GET   /hr/performance-reviews (+ /:id)       hr.performance.view
 * GET   /hr/me/performance-reviews             any linked employee
 * POST  /hr/me/performance-reviews/:id/acknowledge   the reviewed employee
 */
const client = () => getApiClient();

export interface ReviewParams {
  branchId?: string;
  employeeId?: string;
  status?: ReviewStatus;
  page: number;
  limit: number;
}

// ---------- criteria ----------
export async function listCriteria(includeInactive: boolean): Promise<ReviewCriterion[]> {
  const { data } = await client().get<ReviewCriterionDto[]>("/hr/review-criteria", {
    params: includeInactive ? { include_inactive: true } : undefined,
  });

  return data.map(mapCriterion);
}

export async function createCriterion(body: CreateCriterionDto): Promise<ReviewCriterion> {
  const { data } = await client().post<ReviewCriterionDto>("/hr/review-criteria", body);

  return mapCriterion(data);
}

export async function updateCriterion(id: string, body: UpdateCriterionDto): Promise<ReviewCriterion> {
  const { data } = await client().patch<ReviewCriterionDto>(`/hr/review-criteria/${id}`, body);

  return mapCriterion(data);
}

// ---------- reviews ----------
export async function createReview(body: CreateReviewDto): Promise<PerformanceReview> {
  const { data } = await client().post<PerformanceReviewDto>("/hr/performance-reviews", body);

  return mapReview(data);
}

export async function updateReview(id: string, body: UpdateReviewDto): Promise<PerformanceReview> {
  const { data } = await client().patch<PerformanceReviewDto>(`/hr/performance-reviews/${id}`, body);

  return mapReview(data);
}

export async function submitReview(id: string): Promise<PerformanceReview> {
  const { data } = await client().post<PerformanceReviewDto>(`/hr/performance-reviews/${id}/actions/submit`);

  return mapReview(data);
}

export async function listReviews(p: ReviewParams): Promise<Paged<PerformanceReview>> {
  const { data } = await client().get<PageDto<PerformanceReviewDto>>("/hr/performance-reviews", {
    params: {
      branch_id: p.branchId,
      employee_id: p.employeeId,
      status: p.status,
      page: p.page,
      limit: p.limit,
    },
  });

  return {
    items: data.items.map(mapReview),
    total: data.total,
  };
}

export async function getReview(id: string): Promise<PerformanceReview> {
  const { data } = await client().get<PerformanceReviewDto>(`/hr/performance-reviews/${id}`);

  return mapReview(data);
}

/*
 * Sent and acknowledged ones only. Read as a
 * page or a plain array (the contract shows
 * neither).
 */
export async function listMyReviews(): Promise<PerformanceReview[]> {
  const { data } = await client().get<PageDto<PerformanceReviewDto> | PerformanceReviewDto[]>("/hr/me/performance-reviews");

  return (Array.isArray(data) ? data : data.items).map(mapReview);
}

export async function acknowledgeReview(id: string, body: AcknowledgeReviewDto): Promise<PerformanceReview> {
  const { data } = await client().post<PerformanceReviewDto>(`/hr/me/performance-reviews/${id}/acknowledge`, body);

  return mapReview(data);
}
