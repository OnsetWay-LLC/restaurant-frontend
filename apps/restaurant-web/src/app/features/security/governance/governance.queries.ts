import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  cleanQuery,
  downloadFile,
} from "../../../lib/file-download";

import {
  toConflicts,
  toFieldResources,
  toSodDocuments,
  type FieldAccess,
  type FieldRule,
  type RoleMatrix,
  type SodMode,
  type SodRule,
  type SodViolation,
} from "./governance-logic";

/*
 * ==========================================
 * W5 §3 API — field permissions, SoD, matrix
 * ==========================================
 *
 * Everything under ["security", "governance"];
 * a write refreshes it. PATCH / DELETE carry
 * an Idempotency-Key.
 */
const api = () => getApiClient();

const idem = () => ({ headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } });

const KEY = ["security", "governance"] as const;

function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const items = data && typeof data === "object" ? (data as { items?: unknown }).items : null;

  return Array.isArray(items) ? (items as T[]) : [];
}

function useGovMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

// ---------- §3.1 ----------
export function useFieldResources() {
  return useQuery({
    queryKey: [...KEY, "field-resources"],
    queryFn: async () => toFieldResources((await api().get("/security/field-permissions/resources")).data),
    staleTime: 5 * 60_000,
  });
}

export function useFieldRules(resource?: string, roleId?: string) {
  return useQuery({
    queryKey: [...KEY, "field-rules", resource ?? "", roleId ?? ""],
    queryFn: async () => listOf<FieldRule>((await api().get("/security/field-permissions", { params: cleanQuery({ resource, role_id: roleId }) })).data),
    placeholderData: keepPreviousData,
  });
}

export function useCreateFieldRule() {
  return useGovMutation(async (body: { resource: string; field_name: string; role_id: string; access: FieldAccess; note?: string }) =>
    (await api().post<FieldRule>("/security/field-permissions", body)).data);
}

export function useUpdateFieldRule() {
  return useGovMutation(async ({ id, body }: { id: string; body: { access?: FieldAccess; note?: string | null } }) =>
    (await api().patch<FieldRule>(`/security/field-permissions/${id}`, body, idem())).data);
}

export function useDeleteFieldRule() {
  return useGovMutation(async (id: string) => {
    await api().delete(`/security/field-permissions/${id}`, idem());
  });
}

// ---------- §3.2 ----------
export function useSodRules() {
  return useQuery({
    queryKey: [...KEY, "sod-rules"],
    queryFn: async () => listOf<SodRule>((await api().get("/security/sod-rules")).data),
  });
}

/*
 * Steps a same-document rule can use
 * (catalog, 2026-11-15).
 */
export function useSodActions(enabled = true) {
  return useQuery({
    queryKey: [...KEY, "sod-actions"],
    queryFn: async () => toSodDocuments((await api().get("/security/sod-actions")).data),
    enabled,
    staleTime: 10 * 60_000,
    retry: false,
  });
}

export function useCreateSodRule() {
  return useGovMutation(async (body: Record<string, unknown>) => (await api().post<SodRule>("/security/sod-rules", body)).data);
}

export function useUpdateSodRule() {
  return useGovMutation(async ({ id, body }: { id: string; body: { mode?: SodMode; is_active?: boolean; name?: string } }) =>
    (await api().patch<SodRule>(`/security/sod-rules/${id}`, body, idem())).data);
}

export function useDeleteSodRule() {
  return useGovMutation(async (id: string) => {
    await api().delete(`/security/sod-rules/${id}`, idem());
  });
}

export function useSodViolations(params: { rule_code?: string; outcome?: string; actor_user_id?: string; page: number; limit: number }, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "sod-violations", params],
    queryFn: async () => {
      const { data } = await api().get("/security/sod-violations", { params: cleanQuery(params) });
      const box = (data && typeof data === "object" ? data : {}) as { total?: number };

      return { items: listOf<SodViolation>(data), total: typeof box.total === "number" ? box.total : 0 };
    },
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useSodConflicts(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "sod-conflicts"],
    queryFn: async () => toConflicts((await api().get("/security/sod-conflicts")).data),
    enabled,
  });
}

// ---------- §3.3 ----------
export function useRoleMatrix() {
  return useQuery({
    queryKey: [...KEY, "role-matrix"],
    queryFn: async () => {
      const { data } = await api().get<RoleMatrix>("/security/role-matrix", { params: { format: "json" } });

      return { roles: data?.roles ?? [], rows: data?.rows ?? [] } satisfies RoleMatrix;
    },
  });
}

export function downloadRoleMatrix(format: "csv" | "xlsx") {
  return downloadFile("/security/role-matrix", { format }, `role-matrix.${format}`);
}
