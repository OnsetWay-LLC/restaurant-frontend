import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useMemo,
} from "react";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

import {
  listOf,
  pagedOf,
} from "./payments.logic";

import type {
  ImportLine,
} from "./recon-csv";

import type {
  WeighResult,
} from "./scale-weigh.logic";

import type {
  Connector,
  ConnectorCallResult,
  ConnectorEndpoint,
  ConnectorLog,
  PaymentDispute,
  PaymentFee,
  PaymentIntent,
  PaymentProvider,
  PaymentRefund,
  ProviderConfig,
  Reconciliation,
  Scale,
  ScaleItemConfig,
  ScaleReading,
} from "./payments-types";

/*
 * ==========================================
 * PAYMENTS — PERMISSIONS + REQUESTS (N1_PAY)
 * ==========================================
 *
 * Seed 084. Queries live under ["payments", …];
 * every write refreshes them.
 */
export const PAY = {
  providerView: "pay.provider.view",
  providerManage: "pay.provider.manage",
  intentView: "pay.intent.view",
  intentCreate: "pay.intent.create",
  intentManage: "pay.intent.manage",
  refundCreate: "pay.refund.create",
  reconcileView: "pay.reconcile.view",
  reconcileManage: "pay.reconcile.manage",
  disputeView: "pay.dispute.view",
  disputeManage: "pay.dispute.manage",
} as const;

export const CNX = {
  view: "cnx.connector.view",
  manage: "cnx.connector.manage",
  call: "cnx.connector.call",
  logView: "cnx.log.view",
} as const;

export const SCL = {
  view: "scl.scale.view",
  manage: "scl.scale.manage",
  read: "scl.scale.read",
  consume: "scl.reading.consume",
  manual: "scl.reading.manual",
} as const;

type Params = Record<string, string | number | boolean | undefined>;

function usePayQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true, refetchInterval?: number) {
  return useQuery({ queryKey: ["payments", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData, refetchInterval });
}

function usePayMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["payments"] });
    },
  });
}

const get = menuGet;
const send = menuSend;

// ---------- §4 providers + configs ----------
export const useProviders = (enabled = true) => usePayQuery(["providers"], async () => listOf<PaymentProvider>(await get<unknown>("/payments/providers")), enabled);

export const useConfigs = (enabled = true) => usePayQuery(["configs"], async () => listOf<ProviderConfig>(await get<unknown>("/payments/configs")), enabled);

/*
 * Names for any config_id (never the id).
 */
export function useConfigNames(enabled = true) {
  const query = useConfigs(enabled);
  const configs = useMemo(() => query.data ?? [], [query.data]);
  const byId = useMemo(() => new Map(configs.map((row) => [row.id, row])), [configs]);

  return { query, configs, nameOf: (id: string | null | undefined) => (id ? (byId.get(id)?.display_name ?? "—") : "—") };
}

export const useSaveConfig = () =>
  usePayMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<ProviderConfig>("patch", `/payments/configs/${id}`, body) : send<ProviderConfig>("post", "/payments/configs", body)));

export const useTestConfig = () => usePayMutation((id: string) => send<{ ok: boolean; message?: string | null }>("post", `/payments/configs/${id}/actions/test`));

export const useToggleConfig = () => usePayMutation(({ id, enable }: { id: string; enable: boolean }) => send<ProviderConfig>("post", `/payments/configs/${id}/actions/${enable ? "enable" : "disable"}`));

export const useDeleteConfig = () => usePayMutation((id: string) => send<void>("delete", `/payments/configs/${id}`));

export const useFees = (enabled = true) => usePayQuery(["fees"], async () => listOf<PaymentFee>(await get<unknown>("/payments/fees")), enabled);

/*
 * PUT /payments/fees = add or replace the row
 * for provider + method + currency.
 */
export const useSaveFee = () => usePayMutation((body: Record<string, unknown>) => send<PaymentFee>("put", "/payments/fees", body));

export const useDeleteFee = () => usePayMutation((id: string) => send<void>("delete", `/payments/fees/${id}`));

// ---------- §2–3 intents ----------
export const useIntents = (params: Params) => usePayQuery(["intents", params], async () => pagedOf<PaymentIntent>(await get<unknown>("/payments/intents", params)));

export const useIntent = (id: string | undefined) => usePayQuery(["intent", id], () => get<PaymentIntent>(`/payments/intents/${id}`), Boolean(id));

export const useCaptureIntent = () => usePayMutation(({ id, amount }: { id: string; amount?: string }) => send<PaymentIntent>("post", `/payments/intents/${id}/actions/capture`, amount ? { amount } : {}));

export const useCancelIntent = () => usePayMutation(({ id, reason }: { id: string; reason?: string }) => send<PaymentIntent>("post", `/payments/intents/${id}/actions/cancel`, reason ? { reason } : {}));

export const useRefreshIntent = () => usePayMutation((id: string) => send<PaymentIntent>("post", `/payments/intents/${id}/actions/refresh`));

export const useRefundIntent = () =>
  usePayMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<{ refund: PaymentRefund; idempotent_replay?: boolean }>("post", `/payments/intents/${id}/refunds`, body));

// ---------- §5 reconciliation + disputes ----------
export const useReconciliations = (params: Params) => usePayQuery(["recons", params], async () => pagedOf<Reconciliation>(await get<unknown>("/payments/reconciliations", params)));

export const useReconciliation = (id: string | undefined, params: Params) => usePayQuery(["recon", id, params], () => get<Reconciliation>(`/payments/reconciliations/${id}`, params), Boolean(id));

export const useCreateReconciliation = () => usePayMutation((body: { config_id: string; from: string; to: string; note?: string }) => send<Reconciliation>("post", "/payments/reconciliations", body));

export const useImportReconciliation = () =>
  usePayMutation((body: { config_id: string; from: string; to: string; note?: string; lines: ImportLine[] }) => send<Reconciliation>("post", "/payments/reconciliations/import", body));

export const useAcknowledgeLine = () =>
  usePayMutation(({ id, lineId, note }: { id: string; lineId: string; note: string }) => send<unknown>("post", `/payments/reconciliations/${id}/lines/${lineId}/actions/acknowledge`, { note }));

export const useCloseReconciliation = () => usePayMutation(({ id, note }: { id: string; note?: string }) => send<Reconciliation>("post", `/payments/reconciliations/${id}/actions/close`, note ? { note } : {}));

export const useDisputes = (params: Params) => usePayQuery(["disputes", params], async () => pagedOf<PaymentDispute>(await get<unknown>("/payments/disputes", params)));

export const useDisputeNote = () => usePayMutation(({ id, note }: { id: string; note: string }) => send<PaymentDispute>("patch", `/payments/disputes/${id}/note`, { note }));

// ---------- §7 connectors ----------
export const useConnectors = (enabled = true) => usePayQuery(["connectors"], async () => listOf<Connector>(await get<unknown>("/connectors")), enabled);

export const useConnector = (id: string | undefined) => usePayQuery(["connector", id], () => get<Connector>(`/connectors/${id}`), Boolean(id));

export const useSaveConnector = () =>
  usePayMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<Connector>("patch", `/connectors/${id}`, body) : send<Connector>("post", "/connectors", body)));

export const useDeleteConnector = () => usePayMutation((id: string) => send<void>("delete", `/connectors/${id}`));

export const useConnectorCredentials = () => usePayMutation(({ id, values }: { id: string; values: Record<string, string> }) => send<unknown>("put", `/connectors/${id}/credentials`, { values }));

export const useToggleConnector = () => usePayMutation(({ id, enable }: { id: string; enable: boolean }) => send<Connector>("post", `/connectors/${id}/actions/${enable ? "enable" : "disable"}`));

export const useSaveEndpoint = () =>
  usePayMutation(({ connectorId, id, body }: { connectorId: string; id?: string; body: Record<string, unknown> }) =>
    id ? send<ConnectorEndpoint>("patch", `/connectors/${connectorId}/endpoints/${id}`, body) : send<ConnectorEndpoint>("post", `/connectors/${connectorId}/endpoints`, body),
  );

export const useDeleteEndpoint = () => usePayMutation(({ connectorId, id }: { connectorId: string; id: string }) => send<void>("delete", `/connectors/${connectorId}/endpoints/${id}`));

export const useTestEndpoint = () =>
  usePayMutation(({ connectorId, id, input, dryRun }: { connectorId: string; id: string; input?: unknown; dryRun: boolean }) =>
    send<ConnectorCallResult>("post", `/connectors/${connectorId}/endpoints/${id}/actions/test`, { ...(input === undefined ? {} : { input }), dry_run: dryRun }),
  );

/*
 * A live call (cnx.connector.call). Always 200:
 * the result says ok / status / error / data.
 * Refreshes the logs.
 */
export const useCallConnector = () =>
  usePayMutation(({ connectorId, body }: { connectorId: string; body: Record<string, unknown> }) => send<ConnectorCallResult>("post", `/connectors/${connectorId}/actions/call`, body));

export const useConnectorLogs = (params: Params) => usePayQuery(["logs", params], async () => pagedOf<ConnectorLog>(await get<unknown>("/connectors/logs", params)));

export const useConnectorLog = (id: string | null) => usePayQuery(["log", id], () => get<ConnectorLog>(`/connectors/logs/${id}`), Boolean(id));

// ---------- §8.1 scales ----------
export const useScales = (params: Params = {}, enabled = true) => usePayQuery(["scales", params], async () => listOf<Scale>(await get<unknown>("/devices/scales", params)), enabled, 30_000);

export const useScale = (id: string | undefined) => usePayQuery(["scale", id], () => get<Scale>(`/devices/scales/${id}`), Boolean(id), 15_000);

export const useSaveScale = () =>
  usePayMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<Scale>("patch", `/devices/scales/${id}`, body) : send<Scale>("post", "/devices/scales", body)));

export const useDeleteScale = () => usePayMutation((id: string) => send<void>("delete", `/devices/scales/${id}`));

export const useRotateScaleToken = () => usePayMutation((id: string) => send<{ id: string; bridge_token: string }>("post", `/devices/scales/${id}/actions/rotate-token`));

export const useScaleCommand = () =>
  usePayMutation(({ id, action, body }: { id: string; action: "tare" | "clear-tare" | "zero"; body?: Record<string, unknown> }) => send<unknown>("post", `/devices/scales/${id}/actions/${action}`, body ?? {}));

export const useScaleReadings = (id: string | undefined, limit: number) => usePayQuery(["readings", id, limit], async () => listOf<ScaleReading>(await get<unknown>(`/devices/scales/${id}/readings`, { limit })), Boolean(id), 15_000);

export const useManualReading = () => usePayMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<ScaleReading>("post", `/devices/scales/${id}/readings/manual`, body));

// ---------- §8.2 weigh + consume ----------
/*
 * A fresh weight (scl.scale.read). Never cached:
 * every press asks the scale again.
 */
export const weighScale = (id: string, query: Record<string, string | number>) => get<WeighResult>(`/devices/scales/${id}/weigh`, query);

export const useWeighScale = () => usePayMutation(({ id, query }: { id: string; query: Record<string, string | number> }) => weighScale(id, query));

/*
 * Marks a reading as used (scl.reading.consume);
 * once only.
 */
export const useConsumeReading = () =>
  usePayMutation(({ readingId, body }: { readingId: string; body: Record<string, unknown> }) => send<unknown>("post", `/devices/scales/readings/${readingId}/actions/consume`, body));

export const useScaleItemConfigs =(params: Params = {}) => usePayQuery(["item-config", params], async () => pagedOf<ScaleItemConfig>(await get<unknown>("/devices/scales/item-config", params)));

/*
 * PUT = add or replace the row for scope + item.
 */
export const useSaveItemConfig = () => usePayMutation((body: Record<string, unknown>) => send<ScaleItemConfig>("put", "/devices/scales/item-config", body));

export const useDeleteItemConfig = () => usePayMutation((id: string) => send<void>("delete", `/devices/scales/item-config/${id}`));


/*
 * Branch names for any branch_id (never the id).
 */
export function useBranchName() {
  const { branches } = useBranchContext();

  return (id: string | null | undefined, empty = "—") => (id ? (branches.find((branch) => branch.id === id)?.name ?? "—") : empty);
}
