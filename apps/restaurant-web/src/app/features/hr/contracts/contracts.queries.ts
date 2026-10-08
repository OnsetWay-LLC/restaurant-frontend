import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createContract,
  listEmployeeContracts,
  listExpiringContracts,
  renewContract,
  terminateContract,
} from "./contracts.api";

import type {
  CreateContractRequestDto,
  ExpiringContractsParams,
  RenewContractRequestDto,
  TerminateContractRequestDto,
} from "./contracts.types";

export const contractKeys = {
  all: ["hr", "contracts"] as const,
  employee: (employeeId: string) => ["hr", "contracts", "employee", employeeId] as const,
  expiring: (params: ExpiringContractsParams) => ["hr", "contracts", "expiring", params] as const,
};

export function useEmployeeContracts(employeeId: string, enabled = true) {
  return useQuery({
    queryKey: contractKeys.employee(employeeId),
    queryFn: () => listEmployeeContracts(employeeId),
    enabled: enabled && Boolean(employeeId),
  });
}

export function useExpiringContracts(params: ExpiringContractsParams, enabled = true) {
  return useQuery({
    queryKey: contractKeys.expiring(params),
    queryFn: () => listExpiringContracts(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * The active contract's salary is copied to
 * the employee: refresh the profile too.
 */
function useRefresh() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: contractKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["hr", "employees"] }),
    ]);
}

export function useCreateContract(employeeId: string) {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: CreateContractRequestDto) => createContract(employeeId, body),
    onSuccess: refresh,
  });
}

export function useRenewContract() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ contractId, body }: { contractId: string; body: RenewContractRequestDto }) =>
      renewContract(contractId, body),
    onSuccess: refresh,
  });
}

export function useTerminateContract() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ contractId, body }: { contractId: string; body: TerminateContractRequestDto }) =>
      terminateContract(contractId, body),
    onSuccess: refresh,
  });
}
