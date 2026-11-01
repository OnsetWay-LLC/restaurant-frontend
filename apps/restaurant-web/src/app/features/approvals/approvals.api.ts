import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapInboxItem,
  mapPolicy,
} from "./approvals-logic";

import type {
  ApprovalDocumentType,
  ApprovalPolicy,
  ApprovalPolicyDto,
  InboxItem,
  InboxItemDto,
  PutPolicyRequestDto,
} from "./approvals.types";

/*
 * ==========================================
 * APPROVALS API (APR v1.0)
 * ==========================================
 *
 *   GET    /approvals/policies?document_type=     apr.policy.view
 *   PUT    /approvals/policies                    apr.policy.configure (upsert)
 *   DELETE /approvals/policies/:id                apr.policy.configure → the old way
 *   GET    /approvals/inbox                       signed in (the policy decides)
 *
 * Signing goes through each module's own
 * route (same rules), so the document comes
 * back in its own shape:
 *   /inventory/vouchers/:id/actions/submit|approve|reject
 *   /inventory/stock-counts/:id/actions/submit|approve|reject
 *   /transfers/requests/:id/actions/approve|reject
 */
export async function listPolicies(documentType?: ApprovalDocumentType): Promise<ApprovalPolicy[]> {
  const { data } = await getApiClient().get<ApprovalPolicyDto[]>("/approvals/policies", {
    params: { document_type: documentType },
  });

  return data.map(mapPolicy);
}

export async function putPolicy(body: PutPolicyRequestDto): Promise<ApprovalPolicy> {
  const { data } = await getApiClient().put<ApprovalPolicyDto>("/approvals/policies", body);

  return mapPolicy(data);
}

export async function deletePolicy(policyId: string): Promise<void> {
  await getApiClient().delete(`/approvals/policies/${policyId}`);
}

export async function listInbox(): Promise<InboxItem[]> {
  const { data } = await getApiClient().get<InboxItemDto[] | { items: InboxItemDto[] }>("/approvals/inbox");

  return (Array.isArray(data) ? data : data.items).map(mapInboxItem);
}

/*
 * Purchasing documents sign only through the
 * shared route (PUR v1.1 §0.8).
 */
const ACTION_BASE: Record<ApprovalDocumentType, (id: string, decision: Decision) => string> = {
  inv_voucher: (id, decision) => `/inventory/vouchers/${id}/actions/${decision}`,
  inv_stock_count: (id, decision) => `/inventory/stock-counts/${id}/actions/${decision}`,
  trf_transfer: (id, decision) => `/transfers/requests/${id}/actions/${decision}`,
  pur_request: (id, decision) => `/approvals/documents/pur_request/${id}/${decision}`,
  pur_order: (id, decision) => `/approvals/documents/pur_order/${id}/${decision}`,
  pur_invoice: (id, decision) => `/approvals/documents/pur_invoice/${id}/${decision}`,
};

export type Decision = "approve" | "reject";

/*
 * Approve (an optional note) or reject (a
 * reason, required).
 */
export async function decide(documentType: ApprovalDocumentType, documentId: string, decision: Decision, text: string): Promise<void> {
  await getApiClient().post(
    ACTION_BASE[documentType](documentId, decision),
    decision === "reject" ? { reason: text } : text ? { note: text } : {},
  );
}

/*
 * Send for approval (vouchers and counts; a
 * transfer already has its own submit).
 */
export async function submitForApproval(documentType: Exclude<ApprovalDocumentType, "trf_transfer">, documentId: string): Promise<void> {
  await getApiClient().post(`${ACTION_BASE[documentType]}/${documentId}/actions/submit`);
}
