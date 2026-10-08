import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapDocument,
} from "./document-logic";

import type {
  EmployeeDocument,
  EmployeeDocumentDto,
  ExpiringDocumentsParams,
  PageDto,
  UpdateDocumentRequestDto,
} from "./documents.types";

/*
 * ==========================================
 * EMPLOYEE DOCUMENTS API (HR & Attendance v1.0 §5)
 * ==========================================
 *
 *   POST  /hr/employees/:id/documents          hr.employee_document.create (multipart)
 *   GET   /hr/employees/:id/documents          hr.employee_document.view   (?include_archived)
 *   GET   /hr/documents/:id                    hr.employee_document.view   (unused: the list has it all)
 *   GET   /hr/documents/:id/file               hr.employee_document.view   (blob, with the token)
 *   PATCH /hr/documents/:id                    hr.employee_document.update (JSON, null clears)
 *   POST  /hr/documents/:id/file               hr.employee_document.update (multipart `file`)
 *   POST  /hr/documents/:id/actions/archive    hr.employee_document.update
 *   GET   /hr/documents/expiring               hr.employee_document.view
 */
export async function listEmployeeDocuments(employeeId: string, includeArchived: boolean): Promise<EmployeeDocument[]> {
  const { data } = await getApiClient().get<EmployeeDocumentDto[]>(`/hr/employees/${employeeId}/documents`, {
    params: { include_archived: includeArchived },
  });

  return data.map(mapDocument);
}

export async function createDocument(employeeId: string, body: FormData): Promise<EmployeeDocument> {
  const { data } = await getApiClient().post<EmployeeDocumentDto>(`/hr/employees/${employeeId}/documents`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return mapDocument(data);
}

export async function updateDocument(documentId: string, body: UpdateDocumentRequestDto): Promise<EmployeeDocument> {
  const { data } = await getApiClient().patch<EmployeeDocumentDto>(`/hr/documents/${documentId}`, body);

  return mapDocument(data);
}

export async function replaceDocumentFile(documentId: string, file: File): Promise<EmployeeDocument> {
  const body = new FormData();

  body.append("file", file);

  const { data } = await getApiClient().post<EmployeeDocumentDto>(`/hr/documents/${documentId}/file`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  });

  return mapDocument(data);
}

export async function archiveDocument(documentId: string): Promise<EmployeeDocument> {
  const { data } = await getApiClient().post<EmployeeDocumentDto>(`/hr/documents/${documentId}/actions/archive`);

  return mapDocument(data);
}

/*
 * The file itself: there is no public link,
 * so it comes through the client (with the
 * token) as a Blob.
 */
export async function fetchDocumentFile(documentId: string): Promise<Blob> {
  const { data } = await getApiClient().get<Blob>(`/hr/documents/${documentId}/file`, {
    responseType: "blob",
  });

  return data;
}

export async function listExpiringDocuments(params: ExpiringDocumentsParams): Promise<{
  items: EmployeeDocument[];
  total: number;
}> {
  const { data } = await getApiClient().get<PageDto<EmployeeDocumentDto>>("/hr/documents/expiring", {
    params: {
      within_days: params.withinDays,
      include_expired: params.includeExpired,
      branch_id: params.branchId,
      page: params.page,
      limit: params.limit,
    },
  });

  return { items: data.items.map(mapDocument), total: data.total };
}
