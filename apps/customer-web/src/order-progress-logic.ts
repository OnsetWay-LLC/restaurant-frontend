/*
 * ==========================================
 * THE PAGER — PURE RULES
 * ==========================================
 *
 * Where an order is (four stages), when to
 * ask the server again, and when to ring the
 * guest's phone (once, when it's ready).
 */
export type TrackerStatus = "confirmed" | "in_kitchen" | "ready" | "completed" | "cancelled";

/*
 * "sent": a table order that reached the
 * waiter and isn't tracked yet (no tracker
 * token from the server).
 */
export type ProgressStatus = TrackerStatus | "sent";

export type ProgressStage = "received" | "kitchen" | "ready" | "done";

export const PROGRESS_STAGES: readonly ProgressStage[] = ["received", "kitchen", "ready", "done"];

/*
 * The highlighted stage (0–3), or -1 when the
 * order was cancelled.
 */
export function stageIndex(status: ProgressStatus): number {
  switch (status) {
    case "sent":
    case "confirmed":
      return 0;
    case "in_kitchen":
      return 1;
    case "ready":
      return 2;
    case "completed":
      return 3;
    default:
      return -1;
  }
}

/*
 * The first stage's word: "with the waiter"
 * for a table order not confirmed yet, else
 * "received".
 */
export function stageLabelKey(stage: ProgressStage, status: ProgressStatus): string {
  if (stage === "received") return status === "sent" ? "tracker.stage.sent" : "tracker.stage.received";

  return `tracker.stage.${stage}`;
}

export function isFinal(status: ProgressStatus): boolean {
  return status === "completed" || status === "cancelled";
}

/*
 * Ask again when the server says (never sooner
 * than 3 s; 5 s when it says nothing); stop
 * once the order is completed or cancelled.
 */
export function nextPollMs(tracker: { status: ProgressStatus; poll_after_seconds?: number | null }): number | null {
  if (isFinal(tracker.status)) return null;

  return Math.max(3, Number(tracker.poll_after_seconds) || 5) * 1000;
}

/*
 * Ring once: the first time the order is
 * ready (or the server asks to vibrate), never
 * again on later polls.
 */
export function shouldAlert(alreadyAlerted: boolean, tracker: { status: ProgressStatus; vibrate?: boolean } | null): boolean {
  if (alreadyAlerted || !tracker) return false;

  return tracker.status === "ready" || (tracker.vibrate === true && tracker.status !== "cancelled");
}

/*
 * Where the guest gets the ready order: the
 * waiter brings it to a table, else the
 * counter.
 */
export type PickupKind = "table" | "counter";

export function pickupOf(value: unknown, fallback: PickupKind = "counter"): PickupKind {
  return value === "table" || value === "counter" ? value : fallback;
}

/*
 * A buzz pattern for phones that can (iPhones
 * can't: skipped quietly).
 */
export const READY_VIBRATION = [400, 150, 400, 150, 600];

export function buzz(pattern: readonly number[] = READY_VIBRATION, nav: { vibrate?: (pattern: number[]) => boolean } | undefined = globalThis.navigator): boolean {
  try {
    return typeof nav?.vibrate === "function" ? nav.vibrate([...pattern]) : false;
  } catch {
    return false;
  }
}

/*
 * The table submit reply (QR §1.3): the order's
 * tracker token and number when the server
 * gives them (it doesn't yet).
 */
export function readSubmitReply(value: unknown): { trackerToken: string | null; orderNo: string | null } {
  const data = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const order = data.order && typeof data.order === "object" && !Array.isArray(data.order) ? (data.order as Record<string, unknown>) : {};
  const text = (raw: unknown) => (typeof raw === "string" && raw.trim() ? raw.trim() : typeof raw === "number" ? String(raw) : null);
  const token = text(data.tracker_token) ?? text(order.tracker_token);

  return {
    trackerToken: token && /^[A-Za-z0-9_-]{8,256}$/.test(token) ? token : null,
    orderNo: text(data.order_no) ?? text(order.order_no) ?? text(order.daily_no),
  };
}

/*
 * ==========================================
 * THE TRACKER CARD (/o/:token) — kiosk and
 * takeaway orders, in the table pager's look
 * ==========================================
 *
 * Who brings the ready order: the server's
 * `pickup` when it says; else the counter (a
 * kiosk or takeaway order is collected there).
 */
export function trackerPickup(tracker: { pickup?: unknown }): PickupKind {
  return pickupOf(tracker.pickup);
}

/*
 * The step names: ① order received ② in the
 * kitchen ③ ready ④ picked up (served, when a
 * waiter brings it to a table).
 */
export function trackerStageLabelKey(stage: ProgressStage, pickup: PickupKind): string {
  if (stage === "received") return "tracker.stage.orderReceived";
  if (stage === "done") return pickup === "counter" ? "tracker.stage.pickedUp" : "tracker.stage.done";

  return `tracker.stage.${stage}`;
}

/*
 * The line under the bar, and its tone (the
 * same pills as the table's orders).
 */
export function trackerLineKey(status: ProgressStatus, pickup: PickupKind): string {
  const counter = pickup === "counter";

  switch (status) {
    case "sent":
      return "tracker.line.waiter";
    case "confirmed":
      return "tracker.line.received";
    case "in_kitchen":
      return "tracker.line.kitchen";
    case "ready":
      return counter ? "tracker.line.readyCounter" : "tracker.line.ready";
    case "completed":
      return counter ? "tracker.line.pickedUp" : "tracker.line.served";
    default:
      return "tracker.line.cancelled";
  }
}

export function trackerTone(status: ProgressStatus): "active" | "done" | "stopped" {
  if (status === "cancelled") return "stopped";
  if (status === "completed") return "done";

  return "active";
}
