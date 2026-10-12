import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  approveCorrection,
  approveOvertime,
  bulkAssign,
  createAssignment,
  createTemplate,
  deleteAssignment,
  getBranchSettings,
  getMyToday,
  listAssignments,
  listCorrections,
  listMyAssignments,
  listMyCorrections,
  listMyPunches,
  listOvertime,
  listPunches,
  listSummaries,
  listTemplates,
  punch,
  recompute,
  rejectCorrection,
  rejectOvertime,
  requestCorrection,
  updateBranchSettings,
  updateTemplate,
  type AssignmentParams,
  type DecisionListParams,
  type SummaryParams,
} from "./attendance.api";

import type {
  CorrectionRequestDto,
  PunchRequestDto,
  ShiftTemplateRequestDto,
  UpdateBranchSettingsDto,
} from "./attendance.types";

export const attendanceKeys = {
  all: ["attendance"] as const,
  settings: (branchId: string) => ["attendance", "settings", branchId] as const,
  templates: (params: { branchId?: string; includeInactive?: boolean }) => ["attendance", "templates", params] as const,
  assignments: (params: AssignmentParams) => ["attendance", "assignments", params] as const,
  today: ["attendance", "me", "today"] as const,
  myAssignments: (params: { from: string; to: string }) => ["attendance", "me", "assignments", params] as const,
  myPunches: (params: { from: string; to: string }) => ["attendance", "me", "punches", params] as const,
  myCorrections: (params: DecisionListParams) => ["attendance", "me", "corrections", params] as const,
  punches: (params: AssignmentParams) => ["attendance", "punches", params] as const,
  corrections: (params: DecisionListParams) => ["attendance", "corrections", params] as const,
  summaries: (params: SummaryParams) => ["attendance", "summaries", params] as const,
  overtime: (params: DecisionListParams) => ["attendance", "overtime", params] as const,
};

const refreshAll = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({ queryKey: attendanceKeys.all });

// ---------- §7 ----------
export function useBranchSettings(branchId: string | null) {
  return useQuery({
    queryKey: attendanceKeys.settings(branchId ?? ""),
    queryFn: () => getBranchSettings(branchId ?? ""),
    enabled: Boolean(branchId),
  });
}

export function useUpdateBranchSettings(branchId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateBranchSettingsDto) => updateBranchSettings(branchId, body),
    onSuccess: (data) => {
      queryClient.setQueryData(attendanceKeys.settings(branchId), data);
    },
  });
}

// ---------- §8 ----------
export function useTemplates(params: { branchId?: string; includeInactive?: boolean }, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.templates(params),
    queryFn: () => listTemplates(params),
    enabled,
  });
}

export function useSaveTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ templateId, body }: { templateId: string | null; body: ShiftTemplateRequestDto }) =>
      templateId ? updateTemplate(templateId, body) : createTemplate(body),
    onSuccess: () => refreshAll(queryClient),
  });
}

export function useAssignments(params: AssignmentParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.assignments(params),
    queryFn: () => listAssignments(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * My schedule, the home "coming up" card and
 * the swap request's shift.
 */
export function useMyAssignments(params: { from: string; to: string }, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.myAssignments(params),
    queryFn: () => listMyAssignments(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAssignShift() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAssignment,
    onSuccess: () => refreshAll(queryClient),
  });
}

export function useBulkAssign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: bulkAssign,
    onSuccess: () => refreshAll(queryClient),
  });
}

export function useDeleteAssignment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAssignment,
    onSuccess: () => refreshAll(queryClient),
  });
}

// ---------- §9 ----------
/*
 * NOT_LINKED_TO_EMPLOYEE is an answer, not a
 * failure: the screen shows a calm empty
 * state, so no retries.
 */
export function useMyToday(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.today,
    queryFn: getMyToday,
    enabled,
    retry: (count, error) => {
      const status = toApiError(error).status;

      return count < 2 && status !== 403 && status !== 422;
    },
  });
}

export function usePunch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: PunchRequestDto) => punch(body),
    /*
     * Also after a refusal: the state may have
     * moved on (INVALID_PUNCH_SEQUENCE).
     */
    onSettled: () => refreshAll(queryClient),
  });
}

export function useMyPunches(params: { from: string; to: string }, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.myPunches(params),
    queryFn: () => listMyPunches(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePunches(params: AssignmentParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.punches(params),
    queryFn: () => listPunches(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

// ---------- §10 ----------
export function useMyCorrections(params: DecisionListParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.myCorrections(params),
    queryFn: () => listMyCorrections(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCorrections(params: DecisionListParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.corrections(params),
    queryFn: () => listCorrections(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRequestCorrection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CorrectionRequestDto) => requestCorrection(body),
    onSuccess: () => refreshAll(queryClient),
  });
}

export function useDecideCorrection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reject }: { id: string; reject?: string }) =>
      reject === undefined ? approveCorrection(id) : rejectCorrection(id, reject),
    onSuccess: () => refreshAll(queryClient),
  });
}

// ---------- §11 ----------
export function useSummaries(params: SummaryParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.summaries(params),
    queryFn: () => listSummaries(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRecompute() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: recompute,
    onSuccess: () => refreshAll(queryClient),
  });
}

export function useOvertime(params: DecisionListParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.overtime(params),
    queryFn: () => listOvertime(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useDecideOvertime() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reject }: { id: string; reject?: string }) =>
      reject === undefined ? approveOvertime(id) : rejectOvertime(id, reject),
    onSuccess: () => refreshAll(queryClient),
  });
}
