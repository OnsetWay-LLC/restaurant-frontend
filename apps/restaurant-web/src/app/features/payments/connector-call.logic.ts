import {
  parseJson,
} from "./payments.logic";

import type {
  ConnectorCallResult,
  ConnectorEndpoint,
} from "./payments-types";

/*
 * ==========================================
 * CONNECTOR — TRY A CALL (N1_PAY §7) — PURE LOGIC
 * ==========================================
 *
 * POST /connectors/:id/actions/call
 *   { endpoint_code, input?, correlation_id? }
 * always answers 200: read ok/status/error/data.
 * The endpoint is picked by its name; its code
 * travels but is never shown.
 */
export interface CallTarget {
  value: string;
  label: string;
  method: string;
}

/*
 * Endpoints that can be called: active ones,
 * in the connector's order, labelled by name.
 */
export function callTargets(endpoints: readonly ConnectorEndpoint[] | null | undefined): CallTarget[] {
  return (endpoints ?? [])
    .filter((row) => row.is_active !== false && Boolean(row.code))
    .map((row) => ({ value: row.code, label: row.name || row.path, method: (row.method || "GET").toUpperCase() }));
}

export interface CallDraft {
  endpointCode: string;
  input: string;
}

export type CallProblem = "endpoint" | "errors.jsonInvalid" | "errors.jsonObject";

/*
 * The body, or what blocks the send. The input
 * must be a JSON object (or empty); it is
 * checked before anything leaves the browser.
 */
export function callRequest(draft: CallDraft, correlationId?: string): { body: Record<string, unknown> | null; problem: CallProblem | null } {
  if (!draft.endpointCode) return { body: null, problem: "endpoint" };

  const parsed = parseJson(draft.input, "object");

  if (parsed.problem) return { body: null, problem: parsed.problem === "errors.jsonInvalid" ? "errors.jsonInvalid" : "errors.jsonObject" };

  const body: Record<string, unknown> = { endpoint_code: draft.endpointCode };

  if (parsed.value !== undefined) body.input = parsed.value;
  if (correlationId) body.correlation_id = correlationId;

  return { body, problem: null };
}

/*
 * Starter input for the editor: the
 * {{input.x}} names the endpoint's templates
 * use, each with an empty value.
 */
export function inputSkeleton(endpoint: Pick<ConnectorEndpoint, "path" | "query_template" | "headers_template" | "body_template" | "request_mapping"> | null | undefined): string {
  if (!endpoint) return "";

  const source = JSON.stringify([endpoint.path, endpoint.query_template, endpoint.headers_template, endpoint.body_template, endpoint.request_mapping] as unknown[]);
  const names = new Set<string>();

  for (const match of source.matchAll(/\{\{\s*input\.([A-Za-z0-9_]+)/g)) {
    if (match[1]) names.add(match[1]);
  }

  // request_mapping rules read their `from` out of the input
  if (Array.isArray(endpoint.request_mapping)) {
    for (const rule of endpoint.request_mapping as unknown[]) {
      const from = rule && typeof rule === "object" ? (rule as { from?: unknown }).from : undefined;

      if (typeof from === "string" && /^[A-Za-z0-9_]+$/.test(from)) names.add(from);
    }
  }

  if (!names.size) return "";

  return JSON.stringify(Object.fromEntries([...names].map((name) => [name, ""])), null, 2);
}

/*
 * The reply's headline: success / refused by
 * the outside API / failed before an answer.
 */
export type CallOutcome = "ok" | "rejected" | "failed";

export function callOutcome(result: Pick<ConnectorCallResult, "ok" | "status">): CallOutcome {
  if (result.ok) return "ok";

  return typeof result.status === "number" && result.status > 0 ? "rejected" : "failed";
}

/*
 * Secrets never appear on screen: any key that
 * looks like a credential is masked, at any
 * depth (the server masks its log the same way).
 */
const SECRET_KEY = /(pass(word)?|secret|token|api[-_]?key|authorization|client[-_]?secret|cvv|card[-_]?number)/i;

export const MASK = "••••";

export function maskSecrets(value: unknown, depth = 0): unknown {
  if (depth > 20 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => maskSecrets(item, depth + 1));

  const out: Record<string, unknown> = {};

  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SECRET_KEY.test(key) && item !== null && item !== "" && typeof item !== "object" ? MASK : maskSecrets(item, depth + 1);
  }

  return out;
}
