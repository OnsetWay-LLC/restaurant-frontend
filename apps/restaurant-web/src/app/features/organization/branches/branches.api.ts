import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import type {
  AccessibleBranchApiDto,
} from "../../../branch/branch.types";

import {
  mapBranch,
} from "./branch-logic";

import type {
  Branch,
  BranchDto,
  ContractType,
  CreateBranchRequestDto,
  UpdateBranchRequestDto,
} from "./branches.types";

/*
 * ==========================================
 * BRANCHES API
 * ==========================================
 *
 *   GET   /organization/branches             org.branch.view    tenant  (§7)
 *   GET   /organization/branches/accessible  (signed in)                (§8)
 *   GET   /organization/branches/:id         org.branch.view    branch  (§11)
 *   POST  /organization/branches             org.branch.create  tenant  (§12)
 *   PATCH /organization/branches/:id         org.branch.update  branch  (§18)
 *
 * No delete in the contract: a branch is
 * deactivated (status inactive).
 */
export async function listBranches(contractType?: ContractType, status?: "archived"): Promise<Branch[]> {
  /*
   * O1 §2: ?contract_type= (a wrong value →
   * 422 INVALID_CONTRACT_TYPE; we only send
   * known values).
   */
  const { data } = await getApiClient().get<BranchDto[]>("/organization/branches", {
    params: contractType || status ? { ...(contractType ? { contract_type: contractType } : {}), ...(status ? { status } : {}) } : undefined,
  });

  return data.map(mapBranch);
}

/*
 * A branch-scoped manager can't read the
 * admin list (§7 → 403). Their branches come
 * from /accessible (active only), and each
 * one's full record from GET /:id (§11,
 * branch scope). If a record can't load, the
 * short version is still shown.
 */
export async function listMyBranches(): Promise<Branch[]> {
  const { data } = await getApiClient().get<AccessibleBranchApiDto[]>(
    "/organization/branches/accessible",
  );

  const details = await Promise.allSettled(data.map((dto) => getBranch(dto.id)));

  return data.map((dto, index) => {
    const detail = details[index];

    return detail?.status === "fulfilled"
      ? detail.value
      : mapBranch({
          ...dto,
          parent_branch_id: null,
          contract_type: null,
        });
  });
}

export async function getBranch(branchId: string): Promise<Branch> {
  const { data } = await getApiClient().get<BranchDto>(
    `/organization/branches/${branchId}`,
  );

  return mapBranch(data);
}

export async function createBranch(body: CreateBranchRequestDto): Promise<Branch> {
  const { data } = await getApiClient().post<BranchDto>("/organization/branches", body);

  return mapBranch(data);
}

export async function updateBranch(
  branchId: string,
  body: UpdateBranchRequestDto,
): Promise<Branch> {
  const { data } = await getApiClient().patch<BranchDto>(
    `/organization/branches/${branchId}`,
    body,
  );

  return mapBranch(data);
}

/*
 * DELETE (after-test contract §A): never used
 * → { deleted }; has history → { archived }.
 * org.branch.update (tenant) — head office / in use → 409
 */
export async function deleteBranch(id: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/organization/branches/${id}`);

  return data ?? {};
}

/*
 * Archived branches (?status=archived) and
 * restoring one (POST /:id/restore), same
 * shape as warehouses. Requested from the
 * backend (findings §8) — until it lands the
 * list answers 400 and the page says so.
 */
export async function restoreBranch(id: string): Promise<Branch> {
  const { data } = await getApiClient().post<BranchDto>(`/organization/branches/${id}/restore`);

  return mapBranch(data);
}
