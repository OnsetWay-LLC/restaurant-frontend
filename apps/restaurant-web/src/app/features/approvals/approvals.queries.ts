import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  decide,
  deletePolicy,
  listInbox,
  listPolicies,
  putPolicy,
  submitForApproval,
  type Decision,
} from "./approvals.api";

import type {
  ApprovalDocumentType,
  PutPolicyRequestDto,
} from "./approvals.types";

export const approvalKeys = {
  policies: ["approvals", "policies"] as const,
  inbox: ["approvals", "inbox"] as const,
};

/*
 * Where each kind of document is cached, to
 * refresh it after a signature.
 */
const DOCUMENT_KEYS: Record<ApprovalDocumentType, readonly string[]> = {
  inv_voucher: ["inventory", "vouchers"],
  inv_stock_count: ["inventory", "counts"],
  trf_transfer: ["transfers"],
  pur_request: ["purchasing"],
  pur_order: ["purchasing"],
  pur_invoice: ["purchasing"],
};

export function usePolicies(enabled = true) {
  return useQuery({ queryKey: approvalKeys.policies, queryFn: () => listPolicies(), enabled });
}

export function usePutPolicy() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: PutPolicyRequestDto) => putPolicy(body),
    onSuccess: () => client.invalidateQueries({ queryKey: approvalKeys.policies }),
  });
}

export function useDeletePolicy() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (policyId: string) => deletePolicy(policyId),
    onSuccess: () => client.invalidateQueries({ queryKey: approvalKeys.policies }),
  });
}

/*
 * What waits for my signature. Also tells a
 * document page whether to show Approve /
 * Reject to me.
 */
export function useApprovalInbox(enabled = true) {
  return useQuery({ queryKey: approvalKeys.inbox, queryFn: listInbox, enabled, staleTime: 15_000 });
}

export function useIsMyTurn(documentType: ApprovalDocumentType, documentId: string | null | undefined, enabled = true) {
  const inbox = useApprovalInbox(enabled && Boolean(documentId));

  return Boolean(documentId && inbox.data?.some((item) => item.documentType === documentType && item.documentId === documentId));
}

function useRefresh(documentType: ApprovalDocumentType) {
  const client = useQueryClient();

  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: approvalKeys.inbox }),
      client.invalidateQueries({ queryKey: DOCUMENT_KEYS[documentType] }),
      // a posted voucher / count moves stock
      client.invalidateQueries({ queryKey: ["inventory"] }),
    ]);
}

export function useDecide(documentType: ApprovalDocumentType, documentId: string) {
  const refresh = useRefresh(documentType);

  return useMutation({
    mutationFn: ({ decision, text }: { decision: Decision; text: string }) => decide(documentType, documentId, decision, text),
    onSuccess: refresh,
  });
}

export function useSubmitForApproval(documentType: Exclude<ApprovalDocumentType, "trf_transfer">, documentId: string) {
  const refresh = useRefresh(documentType);

  return useMutation({
    mutationFn: () => submitForApproval(documentType, documentId),
    onSuccess: refresh,
  });
}
