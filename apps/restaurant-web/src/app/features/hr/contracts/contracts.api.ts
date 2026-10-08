import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PageDto,
} from "../documents/documents.types";

import {
  mapContract,
} from "./contract-logic";

import type {
  Contract,
  ContractDto,
  CreateContractRequestDto,
  ExpiringContractsParams,
  RenewContractRequestDto,
  TerminateContractRequestDto,
} from "./contracts.types";

/*
 * ==========================================
 * CONTRACTS API (HR & Attendance v1.0 §6)
 * ==========================================
 *
 *   POST /hr/employees/:id/contracts          hr.contract.create
 *   GET  /hr/employees/:id/contracts          hr.contract.view   (history, newest first)
 *   GET  /hr/contracts/:id                    hr.contract.view   (unused: the history has it all)
 *   POST /hr/contracts/:id/renew              hr.contract.update (→ 201 the new contract)
 *   POST /hr/contracts/:id/actions/terminate  hr.contract.update
 *   GET  /hr/contracts/expiring               hr.contract.view
 */
export async function listEmployeeContracts(employeeId: string): Promise<Contract[]> {
  const { data } = await getApiClient().get<ContractDto[]>(`/hr/employees/${employeeId}/contracts`);

  return data.map(mapContract);
}

export async function createContract(employeeId: string, body: CreateContractRequestDto): Promise<Contract> {
  const { data } = await getApiClient().post<ContractDto>(`/hr/employees/${employeeId}/contracts`, body);

  return mapContract(data);
}

export async function renewContract(contractId: string, body: RenewContractRequestDto): Promise<Contract> {
  const { data } = await getApiClient().post<ContractDto>(`/hr/contracts/${contractId}/renew`, body);

  return mapContract(data);
}

export async function terminateContract(contractId: string, body: TerminateContractRequestDto): Promise<Contract> {
  const { data } = await getApiClient().post<ContractDto>(`/hr/contracts/${contractId}/actions/terminate`, body);

  return mapContract(data);
}

export async function listExpiringContracts(params: ExpiringContractsParams): Promise<{
  items: Contract[];
  total: number;
}> {
  const { data } = await getApiClient().get<PageDto<ContractDto>>("/hr/contracts/expiring", {
    params: {
      within_days: params.withinDays,
      branch_id: params.branchId,
      page: params.page,
      limit: params.limit,
    },
  });

  return { items: data.items.map(mapContract), total: data.total };
}
