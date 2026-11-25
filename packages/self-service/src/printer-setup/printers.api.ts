import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  IDEMPOTENCY_HEADER,
  idempotencyKey as createIdempotencyKey,
} from "./idempotency";

import {
  printersFrom,
  type PaperWidth,
  type PrinterConnection,
  type PrinterPurpose,
} from "./printers";

/*
 * K1: GET/POST/PATCH /kds/printers,
 * POST /kds/printers/:id/test. connection_type
 * is always sent with address or device_id
 * (the server checks the pair then).
 */
const KEY = ["settings-printers"] as const;

export interface PrinterBody {
  name: string;
  address: string | null;
  device_id: string | null;
  purpose: PrinterPurpose;
  connection_type: PrinterConnection;
  paper_width: PaperWidth;
  copies: number;
  is_default_for_purpose: boolean;
  is_active?: boolean;
}

/*
 * Network sends the address, USB / Bluetooth
 * the device id; the other one is left out.
 */
/*
 * A new printer (branchId given) is created
 * active by the server, which refuses
 * `is_active` on create (400 "property
 * is_active should not exist"); only a PATCH
 * may switch it.
 */
export function printerRequest(body: PrinterBody, branchId?: string) {
  const { address, device_id: deviceId, is_active: isActive, ...rest } = body;
  const link = body.connection_type === "network" ? (address ? { address } : {}) : deviceId ? { device_id: deviceId } : {};

  return { ...(branchId ? { branch_id: branchId } : {}), ...rest, ...link, ...(branchId || isActive === undefined ? {} : { is_active: isActive }) };
}

export const usePrinters = (branchId: string, enabled = true) =>
  useQuery({
    queryKey: [...KEY, branchId],
    queryFn: async () => printersFrom((await getApiClient().get<unknown>("/kds/printers", { params: { branch_id: branchId } })).data),
    enabled: Boolean(branchId) && enabled,
  });

export function useSavePrinter() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, branchId, body }: { id?: string; branchId: string; body: PrinterBody }) =>
      id
        ? (await getApiClient().patch<unknown>(`/kds/printers/${id}`, printerRequest(body), { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data
        : (await getApiClient().post<unknown>("/kds/printers", printerRequest(body, branchId), { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

export const useTestPrinter = () =>
  useMutation({
    mutationFn: async (id: string) => (await getApiClient().post<unknown>(`/kds/printers/${id}/test`, {})).data,
  });

/*
 * Owner setting (proposed 2026-11-23): may the
 * kitchen screens / cashier devices of a branch
 * add printers themselves (their "Add printer"
 * button)? Both on unless the owner turns them
 * off. GET/PUT /kds/printers/device-settings.
 */
export interface PrinterDeviceSettings {
  allow_add_from_kds: boolean;
  allow_add_from_pos: boolean;
}

export function deviceSettingsFrom(data: unknown): PrinterDeviceSettings {
  const box = data && typeof data === "object" ? (data as Record<string, unknown>) : {};

  return { allow_add_from_kds: box.allow_add_from_kds !== false, allow_add_from_pos: box.allow_add_from_pos !== false };
}

export const usePrinterDeviceSettings = (branchId: string, enabled = true) =>
  useQuery({
    queryKey: [...KEY, "device-settings", branchId],
    queryFn: async () => deviceSettingsFrom((await getApiClient().get<unknown>("/kds/printers/device-settings", { params: { branch_id: branchId } })).data),
    enabled: Boolean(branchId) && enabled,
  });

export function useSavePrinterDeviceSettings() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ branchId, settings }: { branchId: string; settings: PrinterDeviceSettings }) =>
      deviceSettingsFrom((await getApiClient().put<unknown>("/kds/printers/device-settings", { branch_id: branchId, ...settings }, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data),
    onSuccess: async (data, { branchId }) => {
      client.setQueryData([...KEY, "device-settings", branchId], data);
    },
  });
}
