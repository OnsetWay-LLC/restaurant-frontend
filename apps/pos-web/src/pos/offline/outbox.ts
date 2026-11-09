/*
 * ==========================================
 * OUTBOX — pure queue rules (offline)
 * ==========================================
 *
 * Writes made while the server can't be
 * reached wait here, in order, and replay
 * when the network is back. Every create
 * carries its client_generated_id and every
 * write its Idempotency-Key, so a replay that
 * already reached the server returns the
 * first result instead of a duplicate
 * (contract part 1 §0.4).
 *
 * Things made offline get a local id
 * ("local-…"). When the server answers the
 * create, the local id maps to the server id
 * and every later queued call is rewritten.
 */
export const LOCAL_PREFIX = "local-";

export const isLocalId = (id: string | null | undefined): boolean => Boolean(id && id.startsWith(LOCAL_PREFIX));

export type OutboxStatus = "pending" | "failed" | "blocked";

export interface OutboxItem {
  id: string;
  seq: number;
  method: "post" | "patch" | "delete" | "put";
  path: string;
  body?: unknown;
  key: string;

  /*
   * The order this call belongs to (local or
   * server id): a failure stops the rest of
   * the same order.
   */
  chain: string;

  /*
   * What the server's answer creates:
   * - order: reply.id ← localId
   * - line: the new line in the reply ←
   *   localId (matched by item_id)
   */
  creates?: { kind: "order" | "line"; localId: string; itemId?: string };

  /*
   * For the sync panel ("Add line", "Cash
   * payment"…): an i18n key + values.
   */
  label: { key: string; values?: Record<string, string | number> };
  status: OutboxStatus;
  error?: string;
  createdAt: number;
}

export type IdMap = Record<string, string>;

export function enqueue(queue: readonly OutboxItem[], item: Omit<OutboxItem, "seq" | "status" | "createdAt">, now = Date.now()): OutboxItem[] {
  const seq = queue.reduce((max, row) => Math.max(max, row.seq), 0) + 1;

  return [...queue, { ...item, seq, status: "pending", createdAt: now }];
}

const LOCAL_TOKEN = /local-[0-9a-zA-Z-]+/g;

/*
 * Replace every known local id in a text.
 */
export function rewriteText(text: string, map: IdMap): string {
  return text.replace(LOCAL_TOKEN, (token) => map[token] ?? token);
}

/*
 * The call as it must be sent now: path and
 * body with local ids replaced.
 */
export function rewriteItem(item: OutboxItem, map: IdMap): OutboxItem {
  return {
    ...item,
    path: rewriteText(item.path, map),
    chain: map[item.chain] ?? item.chain,
    body: item.body === undefined ? undefined : (JSON.parse(rewriteText(JSON.stringify(item.body), map)) as unknown),
  };
}

/*
 * Still points at something not created yet?
 */
export function hasUnmappedLocal(item: OutboxItem, map: IdMap): boolean {
  const rewritten = rewriteItem(item, map);
  const text = `${rewritten.path} ${JSON.stringify(rewritten.body ?? null)}`;

  return (text.match(LOCAL_TOKEN) ?? []).length > 0;
}

/*
 * The next call to send: the first pending
 * one (strict order).
 */
export function nextPending(queue: readonly OutboxItem[]): OutboxItem | null {
  return [...queue].sort((a, b) => a.seq - b.seq).find((row) => row.status === "pending") ?? null;
}

export function removeItem(queue: readonly OutboxItem[], id: string): OutboxItem[] {
  return queue.filter((row) => row.id !== id);
}

/*
 * The server refused a call: it fails, and the
 * later calls of the same order wait blocked
 * (they depend on it).
 */
export function failItem(queue: readonly OutboxItem[], id: string, error: string, map: IdMap = {}): OutboxItem[] {
  const failed = queue.find((row) => row.id === id);

  if (!failed) {
    return [...queue];
  }

  const chain = map[failed.chain] ?? failed.chain;

  return queue.map((row) => {
    if (row.id === id) {
      return { ...row, status: "failed" as const, error };
    }

    const sameChain = row.chain === failed.chain || (map[row.chain] ?? row.chain) === chain;

    return row.status === "pending" && sameChain && row.seq > failed.seq ? { ...row, status: "blocked" as const } : row;
  });
}

/*
 * "Try again": the failed call and the ones it
 * blocked go back to pending.
 */
export function retryChain(queue: readonly OutboxItem[], id: string): OutboxItem[] {
  const failed = queue.find((row) => row.id === id);

  if (!failed) {
    return [...queue];
  }

  return queue.map((row) => (row.id === id || (row.chain === failed.chain && row.status === "blocked") ? { ...row, status: "pending" as const, error: undefined } : row));
}

/*
 * "Discard": drop the failed call and every
 * call of the same order queued after it.
 */
export function discardChain(queue: readonly OutboxItem[], id: string): OutboxItem[] {
  const failed = queue.find((row) => row.id === id);

  if (!failed) {
    return [...queue];
  }

  return queue.filter((row) => !(row.id === id || (row.chain === failed.chain && row.seq > failed.seq && row.status !== "pending")));
}

/*
 * A line created by an addLine reply: the
 * newest active line of that item.
 */
export function newLineId(reply: unknown, itemId: string | undefined): string | null {
  const lines = ((reply ?? {}) as { lines?: { id: string; item_id: string; line_no: number; status: string }[] }).lines ?? [];
  const candidates = lines.filter((line) => line.status === "active" && (!itemId || line.item_id === itemId)).sort((a, b) => b.line_no - a.line_no);

  return candidates[0]?.id ?? null;
}

/*
 * After a successful call: what new id
 * mappings its reply gives.
 */
export function mappingsFrom(item: OutboxItem, reply: unknown): IdMap {
  if (!item.creates) {
    return {};
  }

  if (item.creates.kind === "order") {
    const id = ((reply ?? {}) as { id?: string }).id;

    return id ? { [item.creates.localId]: id } : {};
  }

  /*
   * W2 §3: a duplicate names its new line.
   */
  const named = ((reply ?? {}) as { duplicate?: { new_line_id?: string } }).duplicate?.new_line_id;
  const lineId = named ?? newLineId(reply, item.creates.itemId);

  return lineId ? { [item.creates.localId]: lineId } : {};
}

/*
 * Retry delay after a network failure: 10 s,
 * doubling, at most 2 minutes.
 */
export function backoffMs(attempt: number): number {
  return Math.min(120_000, 10_000 * 2 ** Math.max(0, Math.min(attempt, 4)));
}

export const countByStatus = (queue: readonly OutboxItem[], status: OutboxStatus) => queue.filter((row) => row.status === status).length;
