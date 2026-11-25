/*
 * ==========================================
 * THE TABLE PAGER — PURE RULES
 * ==========================================
 *
 * Each order a table sends (a "batch") walks
 * four stages: with the waiter → in the
 * kitchen → ready → served (or refused /
 * cancelled). The server's `order_status`
 * decides when it sends one; else the draft's
 * own status (today's server). The phone rings
 * once per batch when it turns ready, and a
 * reload doesn't ring again.
 */
export type OrderStatus = "accepted" | "in_kitchen" | "ready" | "served" | "cancelled";

export type ItemStatus = "waiting" | "cooking" | "ready" | "served" | "cancelled";

export interface TableBatchItem {
  name: string;
  quantity: number;
  status: ItemStatus | string;
  notes?: string | null;
}

/*
 * One element of `sent_drafts[]` (all the
 * kitchen fields optional: today's server
 * sends the draft only).
 */
export interface TableBatch {
  id: string;
  status: string;
  submitted_at: string | null;
  reject_reason: string | null;
  order_no?: string | null;
  order_status?: OrderStatus | string | null;
  accepted_at?: string | null;
  ready_at?: string | null;
  served_at?: string | null;
  items?: TableBatchItem[] | null;
  vibrate?: boolean | null;
}

export type BatchStage = "waiter" | "accepted" | "kitchen" | "ready" | "served" | "refused" | "cancelled";

/*
 * Where a batch is: the kitchen's word when
 * the server sends it, else the draft's
 * (submitted / converting → with the waiter,
 * converted → in the kitchen, rejected →
 * refused).
 */
export function batchStage(row: Pick<TableBatch, "status" | "order_status">): BatchStage {
  switch (row.order_status) {
    case "accepted":
      return "accepted";
    case "in_kitchen":
      return "kitchen";
    case "ready":
      return "ready";
    case "served":
      return "served";
    case "cancelled":
      return "cancelled";
    default:
      break;
  }

  switch (row.status) {
    case "converted":
      return "kitchen";
    case "rejected":
      return "refused";
    case "cancelled":
      return "cancelled";
    default:
      return "waiter";
  }
}

/*
 * The highlighted step on the bar (0–3), or -1
 * when refused / cancelled. "Accepted" already
 * lights the kitchen step (it's on its way).
 */
export function batchStageIndex(stage: BatchStage): number {
  switch (stage) {
    case "waiter":
      return 0;
    case "accepted":
    case "kitchen":
      return 1;
    case "ready":
      return 2;
    case "served":
      return 3;
    default:
      return -1;
  }
}

export function isStopped(stage: BatchStage): boolean {
  return stage === "refused" || stage === "cancelled";
}

export function isActive(stage: BatchStage): boolean {
  return stage === "waiter" || stage === "accepted" || stage === "kitchen";
}

/*
 * The line under the bar ("being prepared",
 * "ready — the waiter is on the way", …).
 */
export function stageLineKey(stage: BatchStage, reason: string | null | undefined): string {
  if (stage === "refused" && reason?.trim()) return "tracker.line.refusedReason";

  return `tracker.line.${stage}`;
}

export function stageBadgeKey(stage: BatchStage): string {
  return `tracker.badge.${stage}`;
}

/*
 * The server tracks the kitchen once any batch
 * carries `order_status` (even null): the
 * "alerts aren't connected" note goes.
 */
export function serverTracksKitchen(rows: readonly object[]): boolean {
  return rows.some((row) => Object.prototype.hasOwnProperty.call(row, "order_status"));
}

const ITEM_STATUSES: readonly ItemStatus[] = ["waiting", "cooking", "ready", "served", "cancelled"];

export function itemStatus(value: unknown): ItemStatus {
  return ITEM_STATUSES.includes(value as ItemStatus) ? (value as ItemStatus) : "waiting";
}

export function itemChipKey(value: unknown): string {
  return `tracker.item.${itemStatus(value)}`;
}

/*
 * The items to list: named ones only, with a
 * whole quantity of at least 1.
 */
export function batchItems(row: Pick<TableBatch, "items">): { name: string; quantity: number; status: ItemStatus; notes: string | null }[] {
  return (Array.isArray(row.items) ? row.items : [])
    .filter((item) => item && typeof item.name === "string" && item.name.trim())
    .map((item) => ({
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
      status: itemStatus(item.status),
      notes: typeof item.notes === "string" && item.notes.trim() ? item.notes.trim() : null,
    }));
}

/*
 * The table's batches to show: sent ones of
 * the last 12 h (not abandoned / expired /
 * still open), newest first.
 */
export const TABLE_BATCH_HOURS = 12;

export function tableBatches<T extends Pick<TableBatch, "status" | "submitted_at">>(rows: readonly T[], now = Date.now()): T[] {
  return rows
    .filter((row) => row.status !== "abandoned" && row.status !== "expired" && row.status !== "open")
    .filter((row) => {
      const at = row.submitted_at ? Date.parse(row.submitted_at) : NaN;

      return Number.isNaN(at) || now - at < TABLE_BATCH_HOURS * 3600 * 1000;
    })
    .sort((a, b) => (b.submitted_at ?? "").localeCompare(a.submitted_at ?? ""));
}

/*
 * Ring for: batches that are ready (or the
 * server asks to vibrate, unless stopped) and
 * didn't ring before.
 */
export function batchesToAlert(rows: readonly TableBatch[], alerted: ReadonlySet<string>): string[] {
  return rows
    .filter((row) => !alerted.has(row.id))
    .filter((row) => {
      const stage = batchStage(row);

      return stage === "ready" || (row.vibrate === true && isActive(stage));
    })
    .map((row) => row.id);
}

export function readyBatchIds(rows: readonly TableBatch[]): string[] {
  return rows.filter((row) => batchStage(row) === "ready").map((row) => row.id);
}

/*
 * Ask often while the guest watches, or while
 * a batch is on its way and the server tracks
 * the kitchen (the ring can come on any
 * screen); else the table's slow round is
 * enough.
 */
export function fastPollMs(onOrderScreen: boolean, rows: readonly TableBatch[]): number | null {
  if (onOrderScreen) return 4_000;
  if (serverTracksKitchen(rows) && rows.some((row) => isActive(batchStage(row)))) return 5_000;

  return null;
}

/*
 * Rung batches, remembered per table session
 * for this tab (a reload doesn't ring again).
 * Storage can be off (private mode): never
 * breaks the page.
 */
type KeyStore = Pick<Storage, "getItem" | "setItem">;

const alertedKey = (session: string) => `mr.pager.alerted.${session}`;

function sessionStore(): KeyStore | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function loadAlerted(session: string, store: KeyStore | null = sessionStore()): Set<string> {
  try {
    const raw = store?.getItem(alertedKey(session));
    const list: unknown = raw ? JSON.parse(raw) : [];

    return new Set(Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

export function saveAlerted(session: string, ids: ReadonlySet<string>, store: KeyStore | null = sessionStore()): void {
  try {
    store?.setItem(alertedKey(session), JSON.stringify([...ids].slice(-50)));
  } catch {
    // storage full or off: the ring may repeat after a reload, nothing worse
  }
}

/*
 * The server doesn't send a table order's items
 * yet: this phone remembers what it sent (name +
 * quantity, at the time of sending) so the guest
 * still sees their dishes under each order. The
 * server's own items win once it sends them.
 */
const sentKey = (session: string) => `mr.pager.sent.${session}`;

interface SentRecord {
  at: number;
  items: { name: string; quantity: number }[];
}

function localStore(): KeyStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function rememberSentItems(session: string, items: readonly { name: string; quantity: number }[], at = Date.now(), store: KeyStore | null = localStore()): void {
  if (!session || items.length === 0) return;

  try {
    const raw = store?.getItem(sentKey(session));
    const list: SentRecord[] = raw ? (JSON.parse(raw) as SentRecord[]) : [];
    const fresh = list.filter((row) => at - row.at < TABLE_BATCH_HOURS * 3600 * 1000);

    store?.setItem(sentKey(session), JSON.stringify([...fresh, { at, items: items.map((item) => ({ name: item.name, quantity: item.quantity })) }].slice(-20)));
  } catch {
    // storage off: the order still shows, just without its items
  }
}

/*
 * The items this phone sent closest to the
 * order's time (within 3 minutes), else none.
 */
export function sentItemsFor(session: string, submittedAt: string | null, store: KeyStore | null = localStore()): { name: string; quantity: number }[] {
  if (!session) return [];

  try {
    const raw = store?.getItem(sentKey(session));
    const list: SentRecord[] = raw ? (JSON.parse(raw) as SentRecord[]) : [];
    const when = submittedAt ? Date.parse(submittedAt) : Date.now();
    const best = list
      .map((row) => ({ row, gap: Math.abs(row.at - when) }))
      .filter(({ gap }) => gap <= 3 * 60 * 1000)
      .sort((a, b) => a.gap - b.gap)[0];

    return best ? best.row.items : [];
  } catch {
    return [];
  }
}

/*
 * A batch without the server's items gets the
 * remembered ones, each showing where the whole
 * order is (with the waiter → waiting, in the
 * kitchen → being prepared, refused → cancelled).
 */
export function withSentItems<T extends TableBatch>(batch: T, remembered: readonly { name: string; quantity: number }[]): T {
  if (batchItems(batch).length > 0 || remembered.length === 0) return batch;

  const stage = batchStage(batch);
  const status: ItemStatus = stage === "refused" || stage === "cancelled" ? "cancelled" : stage === "kitchen" ? "cooking" : stage === "ready" ? "ready" : stage === "served" ? "served" : "waiting";

  return { ...batch, items: remembered.map((item) => ({ name: item.name, quantity: item.quantity, status })) };
}

