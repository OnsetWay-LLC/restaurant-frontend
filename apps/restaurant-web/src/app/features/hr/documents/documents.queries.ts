import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  archiveDocument,
  createDocument,
  fetchDocumentFile,
  listEmployeeDocuments,
  listExpiringDocuments,
  replaceDocumentFile,
  updateDocument,
} from "./documents.api";

import type {
  ExpiringDocumentsParams,
  UpdateDocumentRequestDto,
} from "./documents.types";

export const documentKeys = {
  all: ["hr", "documents"] as const,
  employee: (employeeId: string, includeArchived: boolean) =>
    ["hr", "documents", "employee", employeeId, includeArchived] as const,
  expiring: (params: ExpiringDocumentsParams) => ["hr", "documents", "expiring", params] as const,
  file: (documentId: string) => ["hr", "documents", "file", documentId] as const,
};

export function useEmployeeDocuments(employeeId: string, includeArchived: boolean, enabled = true) {
  return useQuery({
    queryKey: documentKeys.employee(employeeId, includeArchived),
    queryFn: () => listEmployeeDocuments(employeeId, includeArchived),
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(employeeId),
  });
}

export function useExpiringDocuments(params: ExpiringDocumentsParams, enabled = true) {
  return useQuery({
    queryKey: documentKeys.expiring(params),
    queryFn: () => listExpiringDocuments(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * The file is fetched only while the preview
 * is open, and not kept around.
 */
export function useDocumentFile(documentId: string | null) {
  return useQuery({
    queryKey: documentKeys.file(documentId ?? ""),
    queryFn: () => fetchDocumentFile(documentId ?? ""),
    enabled: Boolean(documentId),
    gcTime: 0,
    staleTime: 0,
  });
}

function useRefresh() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: documentKeys.all });
}

export function useCreateDocument(employeeId: string) {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: FormData) => createDocument(employeeId, body),
    onSuccess: refresh,
  });
}

export function useUpdateDocument() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ documentId, body }: { documentId: string; body: UpdateDocumentRequestDto }) =>
      updateDocument(documentId, body),
    onSuccess: refresh,
  });
}

export function useReplaceDocumentFile() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ documentId, file }: { documentId: string; file: File }) => replaceDocumentFile(documentId, file),
    onSuccess: refresh,
  });
}

export function useArchiveDocument() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (documentId: string) => archiveDocument(documentId),
    onSuccess: refresh,
  });
}
