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
  addSsRate,
  calculateRun,
  createRun,
  getBankSummary,
  getEndOfService,
  getPayrollSettings,
  getRun,
  getSsRates,
  listLines,
  listMyPayslips,
  listRuns,
  runAction,
  updatePayrollSettings,
  type LineParams,
  type RunAction,
  type RunListParams,
} from "./payroll.api";

import type {
  CalculateResult,
  CreateSsRateDto,
  UpdatePayrollSettingsDto,
} from "./payroll.types";

export const payrollKeys = {
  all: ["payroll"] as const,
  settings: ["payroll", "settings"] as const,
  rates: ["payroll", "ss-rates"] as const,
  runs: (params: RunListParams) => ["payroll", "runs", params] as const,
  run: (id: string) => ["payroll", "run", id] as const,
  lines: (id: string, params: LineParams) => ["payroll", "run", id, "lines", params] as const,
  /*
   * The last calculation's warnings, kept for
   * the run page (the run itself doesn't
   * carry them).
   */
  calculation: (id: string) => ["payroll", "calculation", id] as const,
  bank: (id: string) => ["payroll", "run", id, "bank"] as const,
  payslips: (year: number) => ["payroll", "me", "payslips", year] as const,
  eos: (employeeId: string, asOf: string) => ["payroll", "eos", employeeId, asOf] as const,
};

export function usePayrollSettings(enabled = true) {
  return useQuery({ queryKey: payrollKeys.settings, queryFn: getPayrollSettings, enabled });
}

export function useUpdatePayrollSettings() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdatePayrollSettingsDto) => updatePayrollSettings(body),
    onSuccess: (data) => client.setQueryData(payrollKeys.settings, data),
  });
}

export function useSsRates(enabled = true) {
  return useQuery({ queryKey: payrollKeys.rates, queryFn: getSsRates, enabled });
}

export function useAddSsRate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateSsRateDto) => addSsRate(body),
    onSuccess: () => client.invalidateQueries({ queryKey: payrollKeys.rates }),
  });
}

export function useRuns(params: RunListParams, enabled = true) {
  return useQuery({ queryKey: payrollKeys.runs(params), queryFn: () => listRuns(params), placeholderData: keepPreviousData, enabled });
}

export function useRun(id: string | undefined) {
  return useQuery({ queryKey: payrollKeys.run(id ?? ""), queryFn: () => getRun(id as string), enabled: Boolean(id) });
}

export function useRunLines(id: string, params: LineParams, enabled = true) {
  return useQuery({
    queryKey: payrollKeys.lines(id, params),
    queryFn: () => listLines(id, params),
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(id),
  });
}

/*
 * Filled by useCalculateRun; never fetched.
 */
export function useLastCalculation(id: string) {
  return useQuery<CalculateResult | null>({
    queryKey: payrollKeys.calculation(id),
    queryFn: () => null,
    enabled: false,
    initialData: null,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function useBankSummary(id: string, enabled = true) {
  return useQuery({ queryKey: payrollKeys.bank(id), queryFn: () => getBankSummary(id), enabled: enabled && Boolean(id) });
}

/*
 * Approving moves money: advance installments
 * get paid and a journal entry is made. The
 * kept calculation isn't refetched.
 */
function useRefresh() {
  const client = useQueryClient();

  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: payrollKeys.all, predicate: (query) => query.queryKey[1] !== "calculation" }),
      client.invalidateQueries({ queryKey: ["advances"] }),
      client.invalidateQueries({ queryKey: ["accounting"] }),
    ]);
}

export function useCreateRun() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: (period: string) => createRun(period), onSuccess: refresh });
}

export function useCalculateRun() {
  const client = useQueryClient();
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (id: string) => calculateRun(id),
    onSuccess: async (result) => {
      client.setQueryData(payrollKeys.calculation(result.run.id), result);
      client.setQueryData(payrollKeys.run(result.run.id), result.run);
      await refresh();
    },
  });
}

export function useRunAction() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: RunAction; reason?: string }) => runAction(id, action, reason),
    onSettled: refresh,
  });
}

/*
 * EMPLOYEE_PROFILE_NOT_FOUND / not linked is
 * an answer, not a failure: no retries.
 */
export function useMyPayslips(year: number, enabled = true) {
  return useQuery({
    queryKey: payrollKeys.payslips(year),
    queryFn: () => listMyPayslips(year),
    placeholderData: keepPreviousData,
    enabled,
    retry: (count, error) => count < 2 && toApiError(error).status !== 404 && toApiError(error).status !== 403,
  });
}

export function useEndOfService(employeeId: string, asOf: string, enabled = true) {
  return useQuery({
    queryKey: payrollKeys.eos(employeeId, asOf),
    queryFn: () => getEndOfService(employeeId, asOf),
    enabled: enabled && Boolean(employeeId),
    retry: (count, error) => count < 2 && toApiError(error).status !== 422 && toApiError(error).status !== 404,
  });
}
