import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  acknowledgeReview,
  createCriterion,
  createReview,
  getReview,
  listCriteria,
  listMyReviews,
  listReviews,
  submitReview,
  updateCriterion,
  updateReview,
  type ReviewParams,
} from "./performance.api";

import type {
  AcknowledgeReviewDto,
  CreateCriterionDto,
  CreateReviewDto,
  UpdateCriterionDto,
  UpdateReviewDto,
} from "./performance.types";

export const performanceKeys = {
  all: ["performance"] as const,
  criteria: (includeInactive: boolean) => ["performance", "criteria", includeInactive] as const,
  list: (params: ReviewParams) => ["performance", "list", params] as const,
  detail: (id: string) => ["performance", "detail", id] as const,
  mine: ["performance", "me"] as const,
};

export function useReviewCriteria(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: performanceKeys.criteria(includeInactive),
    queryFn: () => listCriteria(includeInactive),
    enabled,
  });
}

export function useReviews(params: ReviewParams, enabled = true) {
  return useQuery({
    queryKey: performanceKeys.list(params),
    queryFn: () => listReviews(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useReview(id: string | null) {
  return useQuery({
    queryKey: performanceKeys.detail(id ?? ""),
    queryFn: () => getReview(id as string),
    enabled: Boolean(id),
  });
}

export function useMyReviews(enabled = true) {
  return useQuery({
    queryKey: performanceKeys.mine,
    queryFn: listMyReviews,
    enabled,
  });
}

/*
 * Every change refreshes all lists (the HR
 * list, the employee's tab, «My account»).
 */
function useRefresh() {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: performanceKeys.all });
}

export function useSaveCriterion() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, create, update }: { id: string | null; create?: CreateCriterionDto; update?: UpdateCriterionDto }) =>
      id ? updateCriterion(id, update ?? {}) : createCriterion(create as CreateCriterionDto),
    onSuccess: refresh,
  });
}

export function useSaveReview() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, create, update }: { id: string | null; create?: CreateReviewDto; update?: UpdateReviewDto }) =>
      id ? updateReview(id, update ?? {}) : createReview(create as CreateReviewDto),
    onSuccess: refresh,
  });
}

export function useSubmitReview() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (id: string) => submitReview(id),
    onSuccess: refresh,
  });
}

export function useAcknowledgeReview() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: AcknowledgeReviewDto }) => acknowledgeReview(id, body),
    onSuccess: refresh,
  });
}
