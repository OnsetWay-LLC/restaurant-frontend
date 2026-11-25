/*
 * ==========================================
 * KIOSK / TAKEAWAY TRACKER MOCK — PURE RULES
 * ==========================================
 *
 * Development only (loaded by
 * table-pager-mock.mjs, same flag
 * ONSETWAY_DEV_MOCK_PAGER=1).
 *
 * The real server builds the tracker
 * (GET /public/qr/o/:token) and the ready board
 * (GET /public/qr/board?branch=), but its
 * onOrderReady / kitchen-send hooks are not
 * wired yet, so the status never moves on its
 * own. These rules work out the status from the
 * kitchen cache the table pager already keeps
 * (state.kitchen, fed by the KDS traffic).
 *
 * state.kiosk = {
 *   trackers: { [trackerToken]: TrackerRecord },
 *   orders:   { [posOrderId]: { order_no, order_type, branch_id, table_code, first_seen_at } },
 * }
 *
 * Also adds the proposed optional fields the
 * tracker card shows (items with a status chip
 * each, order_type, pickup, created_at): the
 * order's kitchen items, or — before the kitchen
 * has them — the lines the kiosk sent
 * (POST /public/kiosk/orders body) named from
 * the kiosk menu (GET /public/kiosk/setup).
 *
 * Proposed contract:
 * docs/backend-requests/kiosk-tracking-2026-11-19.md
 */

import { menuNames } from "./table-pager-state.mjs";

export const SLACK_MS = 60 * 1000;

export const WINDOW_MS = 12 * 60 * 60 * 1000;

/*
 * A ready number stays on the board this long
 * after the order is completed.
 */
export const BOARD_KEEP_MS = 10 * 60 * 1000;

/*
 * "Ready" stays at least this long before
 * "completed" (a bump straight away still rings
 * the phone and shows the green screen).
 */
export const READY_HOLD_MS = 60 * 1000;

/*
 * Poll faster while the order is on its way.
 */
export const LIVE_POLL_SECONDS = 4;

const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : null);

const unwrap = (data) => (isObject(data) && isObject(data.data) && !Array.isArray(data.data) ? data.data : data);

const timeOf = (iso) => {
  const parsed = Date.parse(iso ?? "");

  return Number.isNaN(parsed) ? null : parsed;
};

function listOf(data, keys = ["items", "data", "rows", "orders", "tickets"]) {
  if (Array.isArray(data)) return data;
  if (!isObject(data)) return [];

  const inner = keys.map((key) => data[key]).find(Array.isArray);

  if (inner) return inner;

  return isObject(data.data) ? listOf(data.data, keys) : [];
}

function merged(data, fields) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const next = { ...box, ...fields };

  return isObject(data) && isObject(data.data) && data.data === box ? { ...data, data: next } : next;
}

export function kioskOf(state) {
  if (!isObject(state.kiosk)) state.kiosk = {};
  if (!isObject(state.kiosk.trackers)) state.kiosk.trackers = {};
  if (!isObject(state.kiosk.orders)) state.kiosk.orders = {};

  return state.kiosk;
}

function trackerOf(state, token) {
  const kiosk = kioskOf(state);

  kiosk.trackers[token] ??= {
    token,
    source: null,
    kiosk_order_id: null,
    pos_order_id: null,
    order_no: null,
    branch_id: null,
    payment: null,
    order_type: null,
    created_at: null,
    status: null,
    ready_at: null,
    completed_at: null,
    vibrated: false,
  };

  return kiosk.trackers[token];
}

/*
 * The tracker token inside a reply: the field,
 * or the last part of a `/o/<token>` url.
 */
export function trackerTokenOf(box) {
  if (!isObject(box)) return null;

  const direct = text(box.tracker_token) ?? text(box.token);

  if (direct) return direct;

  const url = text(box.url) ?? text(box.tracker_url);
  const found = url ? url.match(/\/o\/([A-Za-z0-9_-]{4,256})(?:[/?#]|$)/) : null;

  return found ? found[1] : null;
}

/*
 * ------------------------------------------
 * Watching replies
 * ------------------------------------------
 */

/*
 * GET /public/kiosk/setup: item id → name, to
 * name the lines a kiosk order sent.
 */
export function recordKioskSetup(state, data) {
  const kiosk = kioskOf(state);

  kiosk.menu = { ...(isObject(kiosk.menu) ? kiosk.menu : {}), ...menuNames(data) };

  /*
   * The restaurant's look for the tracker page
   * (proposed tracker fields §11): the kiosk's
   * own branding, names and branch code.
   */
  const box = unwrap(data);
  const inner = isObject(box?.menu) ? box.menu : {};
  const branch = isObject(box?.branch) ? box.branch : {};
  const branding = box?.branding ?? inner.branding ?? null;

  if (isObject(branding)) {
    kiosk.look = {
      branding,
      restaurant_name: text(box.restaurant_name) ?? text(inner.restaurant_name),
      branch_code: text(box.branch_code) ?? text(branch.code),
    };
  }

  return kiosk.menu;
}

/*
 * The look fields a tracker reply lacks
 * (never overrides what the server sends).
 */
export function lookFields(state, box) {
  const look = kioskOf(state).look;

  if (!isObject(look) || !isObject(box)) return {};

  const extra = {};

  if (!isObject(box.branding)) extra.branding = look.branding;
  if (!text(box.restaurant_name) && look.restaurant_name) extra.restaurant_name = look.restaurant_name;
  if (!text(box.branch_code) && look.branch_code) extra.branch_code = look.branch_code;

  return extra;
}

/*
 * The lines of a POST /public/kiosk/orders
 * body: [{ item_id, quantity }] (whole, ≥ 1).
 */
export function kioskLinesOf(body) {
  const lines = isObject(body) && Array.isArray(body.lines) ? body.lines : [];

  return lines
    .filter((line) => isObject(line) && text(line.item_id))
    .map((line) => ({ item_id: text(line.item_id), quantity: Math.max(1, Math.round(Number(line.quantity) || 1)) }));
}

/*
 * POST /public/kiosk/orders and
 * GET /public/kiosk/orders/:id replies (with
 * the request body when the kiosk placed it).
 */
export function recordKioskOrder(state, data, now, requestBody = null) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const token = text(box.tracker_token);
  const kioskId = text(box.id);
  const lines = kioskLinesOf(requestBody);

  if (!token) {
    // tracker_token may be null for a moment: keep the order until it shows up.
    if (kioskId) kioskOf(state).pending ??= {};
    if (kioskId) kioskOf(state).pending[kioskId] = { order_no: text(box.order_no), payment: text(box.payment), order_type: text(box.order_type), status: text(box.status), created_at: text(box.created_at) ?? now, lines };

    return null;
  }

  const record = trackerOf(state, token);
  const waiting = kioskId ? kioskOf(state).pending?.[kioskId] : null;

  record.source ??= "kiosk";
  record.kiosk_order_id = kioskId ?? record.kiosk_order_id;
  record.pos_order_id = text(box.pos_order_id) ?? record.pos_order_id;
  record.order_no = text(box.order_no) ?? waiting?.order_no ?? record.order_no;
  record.payment = text(box.payment) ?? record.payment;
  record.order_type = text(box.order_type) ?? record.order_type;
  record.created_at ??= text(box.created_at) ?? waiting?.created_at ?? now;
  record.status = text(box.status) ?? record.status;
  record.branch_id = text(box.branch_id) ?? record.branch_id;
  if (lines.length) record.lines = lines;
  else if (waiting?.lines?.length && !record.lines?.length) record.lines = waiting.lines;

  if (waiting) delete kioskOf(state).pending[kioskId];

  return record;
}

/*
 * GET /pos/kiosk/orders (staff list): the POS
 * order behind each kiosk order.
 */
export function recordStaffKioskOrders(state, data, branchId, now) {
  for (const row of listOf(data)) {
    if (!isObject(row)) continue;

    const token = text(row.tracker_token);
    const kioskId = text(row.id);
    const record = token ? trackerOf(state, token) : Object.values(kioskOf(state).trackers).find((entry) => kioskId && entry.kiosk_order_id === kioskId);

    if (!record) continue;

    record.source ??= "kiosk";
    record.kiosk_order_id ??= kioskId;
    record.pos_order_id = text(row.pos_order_id) ?? record.pos_order_id;
    record.order_no = text(row.order_no) ?? record.order_no;
    record.payment = text(row.payment) ?? record.payment;
    record.order_type = text(row.order_type) ?? record.order_type;
    record.created_at ??= text(row.created_at) ?? now;
    record.status = text(row.status) ?? record.status;
    record.branch_id = text(row.branch_id) ?? record.branch_id ?? branchId ?? null;
  }
}

/*
 * POST /pos/qr/trackers { order_id } and
 * GET /pos/qr/trackers/by-order/:orderId: the
 * cashier's receipt tracker for a POS order.
 */
export function recordPosTracker(state, orderId, data, now) {
  const box = unwrap(data);
  const token = trackerTokenOf(box) ?? trackerTokenOf(isObject(box?.tracker) ? box.tracker : null);

  if (!token) return null;

  const record = trackerOf(state, token);

  record.source ??= "pos";
  record.pos_order_id = text(orderId) ?? text(box?.order_id) ?? record.pos_order_id;
  record.order_no = text(box?.order_no) ?? record.order_no;
  record.created_at ??= text(box?.created_at) ?? now;

  return record;
}

/*
 * GET /public/qr/o/:token (the real reply):
 * learn the number of a tracker the mock didn't
 * see being made (receipt QR, gateway restart).
 */
export function recordTrackerReply(state, token, data, now) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const record = trackerOf(state, token);

  record.order_no ??= text(box.order_no);
  record.created_at ??= now;

  const real = text(box.status);

  if (real === "cancelled") record.status = "cancelled";
  else if (!record.status && real === "confirmed") record.status = "confirmed";

  return record;
}

/*
 * KDS tickets (GET /kds/tickets?branch_id= or a
 * stream event): remember the POS orders that
 * have no table, with their branch.
 */
export function learnKitchenOrders(state, data, branchId, now) {
  const kiosk = kioskOf(state);

  for (const ticket of listOf(data, ["items", "data", "rows", "tickets"])) {
    if (!isObject(ticket)) continue;

    const orderId = text(ticket.order_id);

    if (!orderId || text(ticket.table_code)) continue;

    const kept = kiosk.orders[orderId] ?? { first_seen_at: now };

    kiosk.orders[orderId] = {
      ...kept,
      order_no: text(ticket.order_no) ?? text(ticket.daily_no) ?? kept.order_no ?? null,
      order_type: text(ticket.order_type) ?? kept.order_type ?? null,
      branch_id: text(branchId) ?? kept.branch_id ?? null,
      table_code: null,
    };
  }
}

/*
 * The no-table POS orders the kitchen cache
 * knows (also items seen before this feature,
 * or only through item actions).
 */
export function noTableOrders(state) {
  const kiosk = kioskOf(state);
  const orders = {};

  for (const item of Object.values(state.kitchen ?? {})) {
    if (!isObject(item) || !item.order_id || item.table_code) continue;

    const seen = timeOf(item.first_seen_at) ?? timeOf(item.fired_at);
    const kept = orders[item.order_id];

    orders[item.order_id] = {
      order_id: item.order_id,
      order_no: kept?.order_no ?? item.order_no ?? null,
      branch_id: kiosk.orders[item.order_id]?.branch_id ?? null,
      first_seen: kept ? Math.min(kept.first_seen, seen ?? Infinity) : seen ?? Infinity,
    };
  }

  for (const [orderId, order] of Object.entries(kiosk.orders)) {
    if (orders[orderId]) {
      orders[orderId].order_no ??= order.order_no;

      continue;
    }

    orders[orderId] = { order_id: orderId, order_no: order.order_no, branch_id: order.branch_id, first_seen: timeOf(order.first_seen_at) ?? Infinity };
  }

  return Object.values(orders);
}

const kitchenItemsOf = (state, orderId) => Object.values(state.kitchen ?? {}).filter((item) => isObject(item) && item.order_id === orderId);

/*
 * The POS order behind a tracker: its id when
 * known, else the no-table order with the same
 * number that reached the kitchen from a minute
 * before the tracker on, within 12 h.
 */
export function matchOrder(state, record) {
  if (record.pos_order_id) return record.pos_order_id;
  if (!record.order_no) return null;

  const created = timeOf(record.created_at);
  const claimed = new Set(
    Object.values(kioskOf(state).trackers)
      .filter((other) => other !== record && other.pos_order_id)
      .map((other) => other.pos_order_id),
  );
  const found = noTableOrders(state)
    .filter((order) => !claimed.has(order.order_id) && order.order_no === record.order_no)
    .filter((order) => created === null || (order.first_seen >= created - SLACK_MS && order.first_seen <= created + WINDOW_MS))
    .sort((a, b) => a.first_seen - b.first_seen)[0];

  return found ? found.order_id : null;
}

/*
 * ------------------------------------------
 * Status
 * ------------------------------------------
 */

/*
 * From the kiosk status and the order's kitchen
 * items: null = the mock can't tell (pass the
 * real reply through).
 */
export function computeTrackerStatus({ baseStatus, kitchenItems }) {
  if (baseStatus === "cancelled") return "cancelled";

  const items = kitchenItems ?? [];

  if (!items.length) return baseStatus === "confirmed" || baseStatus === "in_kitchen" ? baseStatus : null;

  const active = items.filter((item) => item.status !== "voided");

  if (!active.length) return "cancelled";
  if (active.every((item) => item.status === "bumped")) return "completed";
  if (active.every((item) => item.status === "ready" || item.status === "bumped")) return "ready";

  return "in_kitchen";
}

/*
 * Move the clocks. A recall back to the kitchen
 * clears ready (the next ready rings again).
 * "completed" waits READY_HOLD_MS after ready,
 * so the phone always rings first.
 */
export function advanceTracker(record, status, now) {
  const at = timeOf(now) ?? Date.now();
  const next = { ready_at: record.ready_at ?? null, completed_at: record.completed_at ?? null, vibrated: record.vibrated === true };
  let shown = status;
  let vibrate = false;

  if (status === "ready" || status === "completed") {
    next.ready_at ??= now;

    if (status === "completed" && at - (timeOf(next.ready_at) ?? at) < READY_HOLD_MS) shown = "ready";
    if (shown === "ready" && !next.vibrated) {
      vibrate = true;
      next.vibrated = true;
    }
    if (shown === "completed") {
      next.completed_at ??= now;
      next.vibrated = true;
    }
  }

  if (status === "in_kitchen" || status === "confirmed") {
    next.ready_at = null;
    next.completed_at = null;
    next.vibrated = false;
  }

  return { next, shown, vibrate };
}

/*
 * The tracker's status right now (also used by
 * the board). Changes the record's clocks.
 */
function evaluate(state, record, baseStatus, now) {
  const orderId = matchOrder(state, record);

  if (orderId && !record.pos_order_id) record.pos_order_id = orderId;

  // No POS order found: the real reply knows better.
  if (!orderId) return null;

  const kitchenItems = orderId ? kitchenItemsOf(state, orderId) : [];
  const status = computeTrackerStatus({ baseStatus, kitchenItems });

  if (!status) return null;

  const { next, shown, vibrate } = advanceTracker(record, status, now);

  Object.assign(record, next);

  return { status: shown, vibrate, ready_at: next.ready_at };
}

/*
 * ------------------------------------------
 * The card's dishes (proposed `items`)
 * ------------------------------------------
 */
const KITCHEN_TO_GUEST = {
  queued: "waiting",
  cooking: "cooking",
  void_requested: "cooking",
  ready: "ready",
  bumped: "served",
  voided: "cancelled",
};

const STATUS_TO_LINE = {
  confirmed: "waiting",
  in_kitchen: "cooking",
  ready: "ready",
  completed: "served",
  cancelled: "cancelled",
};

/*
 * The order's dishes with a status each: the
 * kitchen's items once it has them, else the
 * kiosk's lines (named from its menu; unnamed
 * ones skipped), all at the order's stage.
 */
export function trackerItems(state, record, status) {
  const orderId = record ? matchOrder(state, record) : null;
  const kitchen = orderId ? kitchenItemsOf(state, orderId) : [];
  const named = kitchen
    .filter((item) => text(item.name))
    .map((item) => ({ name: text(item.name), quantity: Math.max(1, Math.round(Number(item.quantity) || 1)), status: KITCHEN_TO_GUEST[item.status] ?? "waiting" }));

  if (named.length) return named;

  const menu = kioskOf(state).menu ?? {};
  const lineStatus = STATUS_TO_LINE[status] ?? "waiting";

  return (record?.lines ?? [])
    .filter((line) => text(menu[line.item_id]))
    .map((line) => ({ name: text(menu[line.item_id]), quantity: line.quantity, status: lineStatus }));
}

/*
 * The proposed optional fields the reply lacks
 * (the server's own win): items, order_type,
 * pickup (a kiosk / receipt order is collected
 * at the counter), created_at.
 */
function cardFields(state, record, box, status) {
  const extra = {};

  if (!record?.source) return extra;

  const items = Array.isArray(box.items) ? [] : trackerItems(state, record, status);
  const orderId = matchOrder(state, record);
  const orderType = record.order_type ?? (orderId ? kioskOf(state).orders[orderId]?.order_type : null);

  if (items.length) extra.items = items;
  if (!text(box.order_type) && orderType) extra.order_type = orderType;
  if (!text(box.pickup)) extra.pickup = "counter";
  if (!text(box.created_at) && record.created_at) extra.created_at = record.created_at;

  return extra;
}

/*
 * GET /public/qr/o/:token reply → the same reply
 * with status / ready_at / vibrate worked out
 * from the kitchen, plus the card's optional
 * fields. null = unchanged.
 */
export function enrichTrackerReply(state, token, data, now) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const record = recordTrackerReply(state, token, data, now);
  const real = text(box.status);
  const base = real === "cancelled" || record.status === "cancelled" ? "cancelled" : record.status === "confirmed" || real === "confirmed" ? "confirmed" : real ?? record.status;
  const result = evaluate(state, record, base, now);

  if (!result) {
    const extra = { ...cardFields(state, record, box, real), ...lookFields(state, box) };

    return Object.keys(extra).length ? merged(data, extra) : null;
  }

  const live = result.status === "confirmed" || result.status === "in_kitchen" || result.status === "ready";
  const realPoll = Number(box.poll_after_seconds);

  return merged(data, {
    ...lookFields(state, box),
    ...cardFields(state, record, box, result.status),
    order_no: text(box.order_no) ?? record.order_no,
    status: result.status,
    ready_at: result.ready_at,
    vibrate: result.vibrate,
    poll_after_seconds: live ? Math.min(Number.isFinite(realPoll) && realPoll > 0 ? realPoll : LIVE_POLL_SECONDS, LIVE_POLL_SECONDS) : Number.isFinite(realPoll) && realPoll > 0 ? realPoll : 15,
  });
}

/*
 * ------------------------------------------
 * Ready board
 * ------------------------------------------
 */
const statusOfKitchen = (items) => computeTrackerStatus({ baseStatus: null, kitchenItems: items });

/*
 * The branch's preparing / ready numbers the
 * mock works out: no-table orders seen in the
 * last 12 h (orders of an unknown branch count
 * too — dev has one branch at a time). Ready
 * numbers leave ~10 min after completed.
 */
export function computeBoard(state, branchId, now) {
  const at = timeOf(now) ?? Date.now();
  const kiosk = kioskOf(state);
  const preparing = new Set();
  const ready = new Set();
  const done = new Set();
  const handled = new Set();
  const inBranch = (value) => !branchId || !value || value === branchId;

  for (const record of Object.values(kiosk.trackers)) {
    const created = timeOf(record.created_at);

    if (!record.order_no || (created !== null && at - created > WINDOW_MS)) continue;

    const orderId = matchOrder(state, record);
    const orderBranch = orderId ? kiosk.orders[orderId]?.branch_id : null;

    if (!inBranch(record.branch_id ?? orderBranch)) continue;
    if (orderId) handled.add(orderId);

    const kitchen = orderId ? kitchenItemsOf(state, orderId) : [];
    const status = computeTrackerStatus({ baseStatus: record.status === "confirmed" ? "confirmed" : record.status === "cancelled" ? "cancelled" : null, kitchenItems: kitchen });

    if (!status || status === "cancelled") {
      if (status === "cancelled") done.add(record.order_no);

      continue;
    }

    if (status === "confirmed" || status === "in_kitchen") preparing.add(record.order_no);
    else if (status === "ready") ready.add(record.order_no);
    else {
      // Its own clock: the board must not use up the phone's one ring.
      record.board_done_at ??= record.completed_at ?? now;

      if (at - (timeOf(record.board_done_at) ?? at) < BOARD_KEEP_MS) ready.add(record.order_no);
      else done.add(record.order_no);
    }
  }

  for (const order of noTableOrders(state)) {
    if (handled.has(order.order_id) || !order.order_no || !inBranch(order.branch_id)) continue;
    if (Number.isFinite(order.first_seen) && at - order.first_seen > WINDOW_MS) continue;

    const items = kitchenItemsOf(state, order.order_id);
    const status = statusOfKitchen(items);

    if (status === "in_kitchen") preparing.add(order.order_no);
    else if (status === "ready") ready.add(order.order_no);
    else if (status === "completed") {
      const kept = kiosk.orders[order.order_id] ?? (kiosk.orders[order.order_id] = { order_no: order.order_no, order_type: null, branch_id: order.branch_id, table_code: null, first_seen_at: now });

      kept.completed_at ??= now;

      if (at - (timeOf(kept.completed_at) ?? at) < BOARD_KEEP_MS) ready.add(order.order_no);
      else done.add(order.order_no);
    } else if (status === "cancelled") done.add(order.order_no);
  }

  for (const no of ready) preparing.delete(no);

  return { preparing: [...preparing], ready: [...ready], done: [...done] };
}

const numbersOf = (value) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

/*
 * GET /public/qr/board reply + the mock's
 * numbers (no duplicates; a number the mock
 * knows is ready or gone leaves "preparing").
 */
export function enrichBoardReply(state, branchId, data, now) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const mine = computeBoard(state, branchId, now);
  const gone = new Set(mine.done);
  const ready = [...new Set([...numbersOf(box.ready).filter((no) => !gone.has(no) || mine.ready.includes(no)), ...mine.ready])];
  const readySet = new Set(ready);
  const preparing = [...new Set([...numbersOf(box.preparing), ...mine.preparing])].filter((no) => !readySet.has(no) && !gone.has(no));

  return merged(data, { ready, preparing });
}

/*
 * The inspector's `kiosk` section.
 */
export function inspectKiosk(state, now) {
  const kiosk = kioskOf(state);

  return {
    trackers: Object.values(kiosk.trackers).map((record) => {
      const orderId = matchOrder(state, record);
      const items = orderId ? kitchenItemsOf(state, orderId) : [];

      return {
        token: record.token,
        source: record.source,
        order_no: record.order_no,
        payment: record.payment,
        order_type: record.order_type,
        kiosk_status: record.status,
        pos_order_id: orderId,
        kitchen: items.map((item) => `${item.quantity ?? 1}× ${item.name ?? "?"} (${item.status})`),
        tracker_status: computeTrackerStatus({ baseStatus: record.status, kitchenItems: items }),
        ready_at: record.ready_at,
        completed_at: record.completed_at,
        created_at: record.created_at,
      };
    }),
    no_table_orders: noTableOrders(state).map(({ order_id, order_no, branch_id }) => ({ order_id, order_no, branch_id, kitchen_status: statusOfKitchen(kitchenItemsOf(state, order_id)) })),
    board_unknown_branch: computeBoard(state, null, now),
    pending_tracker_token: kiosk.pending ?? {},
  };
}
