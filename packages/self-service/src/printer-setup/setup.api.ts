import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  PrintLayout,
  PrinterPurpose,
} from "@onsetway/ui";

import {
  IDEMPOTENCY_HEADER,
  idempotencyKey as createIdempotencyKey,
} from "./idempotency";

import {
  assignmentsFrom,
  layoutFrom,
  stationSettingsFrom,
  type PrinterAssignments,
  type StationChange,
} from "./setup-logic";

/*
 * ==========================================
 * PRINTER SETUP — REQUESTS
 * ==========================================
 *
 * Proposed (2026-11-23, served by the dev
 * gateway mock until the backend ships them):
 *   GET/PUT /kds/printers/:id/layout
 *   GET/PUT /kds/printers/:id/assignments
 *   POST    /kds/printers/:id/test-receipt
 * Real (K1): POST /kds/printers/:id/test,
 *   GET /kds/station-settings,
 *   PUT /kds/stations/:id/settings.
 */
const KEY = ["settings-printers"] as const;

const api = () => getApiClient();

export const useLayout = (printerId: string | null, purpose: PrinterPurpose | null) =>
  useQuery({
    queryKey: [...KEY, "layout", printerId, purpose],
    queryFn: async () => layoutFrom(purpose!, (await api().get<unknown>(`/kds/printers/${printerId}/layout`)).data),
    enabled: Boolean(printerId && purpose),
    retry: false,
  });

export const useAssignments = (printerId: string | null, enabled = true) =>
  useQuery({
    queryKey: [...KEY, "assignments", printerId],
    queryFn: async () => assignmentsFrom((await api().get<unknown>(`/kds/printers/${printerId}/assignments`)).data),
    enabled: Boolean(printerId) && enabled,
    retry: false,
  });

/*
 * The assignments of the branch's other kiosk
 * printers, to warn about a kiosk served twice.
 */
export function useOtherAssignments(printers: readonly { id: string; name: string }[]) {
  const results = useQueries({
    queries: printers.map((printer) => ({
      queryKey: [...KEY, "assignments", printer.id],
      queryFn: async () => assignmentsFrom((await api().get<unknown>(`/kds/printers/${printer.id}/assignments`)).data),
      retry: false,
    })),
  });

  return printers.flatMap((printer, index) => {
    const data = results[index]?.data;

    return data ? [{ name: printer.name, assignments: data }] : [];
  });
}

export const useStationSettings = (branchId: string, enabled = true) =>
  useQuery({
    queryKey: [...KEY, "stations", branchId],
    queryFn: async () => stationSettingsFrom((await api().get<unknown>("/kds/station-settings", { params: { branch_id: branchId } })).data),
    enabled: Boolean(branchId) && enabled,
  });

/*
 * The branch issues e-invoices when a country
 * is switched on in e-invoicing. It is a
 * restaurant-wide setting (no per-branch flag
 * in the contracts), and someone without the
 * e-invoicing permission gets false — the
 * server still adds the QR by law.
 */
export function useEinvoiceOn(enabled: boolean): boolean {
  const countries = useQuery({
    queryKey: [...KEY, "einvoice-countries"],
    queryFn: async () => rowsOf<{ enabled?: boolean }>((await api().get<unknown>("/einvoicing/countries")).data),
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  });

  return Boolean(countries.data?.some((country) => country.enabled === true));
}

const rowsOf = <T,>(data: unknown): T[] => {
  if (Array.isArray(data)) return data as T[];

  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const inner = ["items", "data", "rows", "devices", "terminals"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
};

const named = (rows: Record<string, unknown>[]) =>
  rows.flatMap((row) => (typeof row?.id === "string" && row.id ? [{ id: row.id, name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : "", kind: typeof row.kind === "string" ? row.kind : null }] : []));

export interface NamedRow {
  id: string;
  name: string;
}

/*
 * The branch's kiosks (Q1 GET /pos/kiosk/devices)
 * and its POS devices (GET /pos/terminals, kiosks
 * left out) — names only, no device codes.
 */
export const useKioskList = (branchId: string, enabled = true) =>
  useQuery({
    queryKey: [...KEY, "kiosks", branchId],
    queryFn: async (): Promise<NamedRow[]> => named(rowsOf((await api().get<unknown>("/pos/kiosk/devices", { params: { branch_id: branchId } })).data)).map(({ id, name }) => ({ id, name })),
    enabled: Boolean(branchId) && enabled,
  });

export const useTerminalList = (branchId: string, enabled = true) =>
  useQuery({
    queryKey: [...KEY, "terminals", branchId],
    queryFn: async (): Promise<NamedRow[]> =>
      named(rowsOf((await api().get<unknown>("/pos/terminals", { params: { branch_id: branchId, status: "active", limit: 100 } })).data))
        .filter((row) => row.kind !== "kiosk")
        .map(({ id, name }) => ({ id, name })),
    enabled: Boolean(branchId) && enabled,
  });

/*
 * The restaurant's name and menu languages
 * (GET /organization/restaurant) for the sample
 * paper and the per-language texts. A device
 * without access gets the fallbacks.
 */
export function useRestaurantInfo() {
  const query = useQuery({
    queryKey: [...KEY, "restaurant"],
    queryFn: async () => (await api().get<Record<string, unknown>>("/organization/restaurant")).data,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const data = query.data ?? {};
  const languages = Array.isArray(data.menu_languages) ? data.menu_languages.filter((code): code is string => typeof code === "string") : [];

  return { name: typeof data.name === "string" ? data.name : "", languages: languages.length ? languages : ["ar"] };
}

/*
 * The restaurant's look on paper comes from the
 * menu identity (GET /menu/branding: the
 * published version, else the draft): logo,
 * name, address and phone. Nothing set (or no
 * access on a device) → null, the paper shows
 * the defaults.
 */
export interface PaperIdentity {
  logoUrl: string | null;
  name: string;
  address: string;
  phone: string;
}

const textIn = (value: unknown, language: string): string => {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";

  const box = value as Record<string, unknown>;
  const pick = [language, "ar", "en", ...Object.keys(box)].map((key) => box[key]).find((entry) => typeof entry === "string" && entry.trim());

  return typeof pick === "string" ? pick.trim() : "";
};

export function identityFrom(data: unknown, language: string): PaperIdentity | null {
  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const inner = box.data && typeof box.data === "object" ? (box.data as Record<string, unknown>) : box;
  const version = [inner.published, inner.draft].find((entry) => entry && typeof entry === "object") as Record<string, unknown> | undefined;

  if (!version) return null;

  const texts = (version.texts ?? {}) as Record<string, unknown>;
  const contact = (version.contact ?? {}) as Record<string, unknown>;
  const identity: PaperIdentity = {
    logoUrl: typeof version.logo_url === "string" && version.logo_url ? version.logo_url : null,
    name: textIn(texts.name, language),
    address: textIn(contact.address, language),
    phone: typeof contact.phone === "string" ? contact.phone.trim() : "",
  };

  return identity.logoUrl || identity.name || identity.address || identity.phone ? identity : null;
}

export function usePaperIdentity(language: string) {
  const query = useQuery({
    queryKey: [...KEY, "identity"],
    queryFn: async () => (await api().get<unknown>("/menu/branding")).data,
    retry: false,
    staleTime: 5 * 60_000,
  });

  return { identity: query.isSuccess ? identityFrom(query.data, language) : null, loading: query.isLoading };
}

export interface SaveAllInput {
  printerId: string;
  purpose: PrinterPurpose;
  layout: PrintLayout;
  assignments: PrinterAssignments | null;
  stations: StationChange[];
}

/*
 * Everything after the printer record: who uses
 * it, the kitchen stations, then the layout
 * (last, so `layout_configured` only turns on
 * when the rest went through).
 */
export function useSaveSetup() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ printerId, purpose, layout, assignments, stations }: SaveAllInput) => {
      if (assignments) await api().put<unknown>(`/kds/printers/${printerId}/assignments`, assignments, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } });

      for (const change of stations) {
        await api().put<unknown>(`/kds/stations/${change.stationId}/settings`, change.body);
      }

      return layoutFrom(purpose, (await api().put<unknown>(`/kds/printers/${printerId}/layout`, { layout }, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

export type TestOutcome = "printed" | "failed";

const outcomeOf = (data: unknown): TestOutcome => (data && typeof data === "object" && (data as { status?: unknown }).status === "failed" ? "failed" : "printed");

export const useTestPage = () =>
  useMutation({
    mutationFn: async (printerId: string) => outcomeOf((await api().post<unknown>(`/kds/printers/${printerId}/test`, {})).data),
  });

export const useTestReceipt = () =>
  useMutation({
    mutationFn: async ({ printerId, layout }: { printerId: string; layout: PrintLayout }) => outcomeOf((await api().post<unknown>(`/kds/printers/${printerId}/test-receipt`, { layout })).data),
  });
