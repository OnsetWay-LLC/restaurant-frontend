/*
 * ==========================================
 * TABLE PAGER MOCK — PURE STATE RULES
 * ==========================================
 *
 * Development only (see table-pager-mock.mjs).
 * Everything here works on a plain JSON state
 * object, so it can be saved, inspected and
 * unit-tested without a server.
 *
 * state = {
 *   sessions: { [sessionToken]: { table_code, menu, pending[], batches[] } },
 *   drafts:   { [draftId]: DraftRecord },
 *   kitchen:  { [kdsItemId]: KitchenItem },
 *   settings: { [branchId]: { table_qr_mode, order_start } },
 * }
 *
 * Table QR mode (proposed contract
 * docs/backend-requests/table-qr-mode-2026-11-19.md):
 * the two owner settings per branch, and the
 * "mock-…" drafts a guest sends from an EMPTY
 * table in `anytime` mode (the real server
 * still answers QR_TABLE_NOT_OCCUPIED).
 *
 * The shape the guest page reads is the
 * proposed contract
 * docs/backend-requests/pager-order-ready-2026-11-19.md.
 */

export const BIND_WINDOW_MS = 10 * 60 * 1000;

const SLACK_MS = 60 * 1000;

export function createState() {
  return { sessions: {}, drafts: {}, kitchen: {}, settings: {} };
}

/*
 * ------------------------------------------
 * Small readers (the server's JSON may come
 * plain or inside { data } / { items } …).
 * ------------------------------------------
 */
const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

export const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : null);

export function listOf(data, keys = ["items", "data", "rows", "tickets", "drafts"]) {
  if (Array.isArray(data)) return data;
  if (!isObject(data)) return [];

  const inner = keys.map((key) => data[key]).find(Array.isArray);

  if (inner) return inner;

  return isObject(data.data) ? listOf(data.data, keys) : [];
}

const unwrap = (data) => (isObject(data) && isObject(data.data) && !Array.isArray(data.data) ? data.data : data);

const quantityOf = (value) => {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
};

const normName = (value) => (text(value) ?? "").toLowerCase().replace(/\s+/g, " ");

const timeOf = (iso) => {
  const parsed = Date.parse(iso ?? "");

  return Number.isNaN(parsed) ? null : parsed;
};

function sessionOf(state, token) {
  state.sessions[token] ??= { table_code: null, menu: null, pending: [], batches: [] };

  return state.sessions[token];
}

function draftOf(state, id) {
  state.drafts[id] ??= {
    id,
    session: null,
    table_code: null,
    status: null,
    submitted_at: null,
    lines: [],
    accepted_at: null,
    converted_at: null,
    kitchen_sent_at: null,
    order_id: null,
    order_no: null,
    kitchen_item_ids: [],
    ready_at: null,
    served_at: null,
    vibrated: false,
    bound: false,
  };

  return state.drafts[id];
}

/*
 * ------------------------------------------
 * Menu: item id → name (walks categories,
 * sub-categories and their items).
 * ------------------------------------------
 */
export function menuNames(data) {
  const names = {};
  const seen = new Set();

  const walk = (node, depth) => {
    if (!node || typeof node !== "object" || depth > 8 || seen.has(node)) return;

    seen.add(node);

    if (Array.isArray(node)) {
      node.forEach((entry) => walk(entry, depth + 1));

      return;
    }

    for (const key of ["menu", "data", "categories", "subcategories", "children", "items"]) {
      const value = node[key];

      if (key === "items" && Array.isArray(value)) {
        for (const item of value) {
          const id = isObject(item) ? text(item.id) : null;
          const name = isObject(item) ? text(item.name) ?? text(item.names?.ar) ?? text(item.names?.en) : null;

          if (id && name) names[id] = name;
        }
      }

      if (value && typeof value === "object") walk(value, depth + 1);
    }
  };

  walk(data, 0);

  return names;
}

export function setMenu(state, token, data) {
  sessionOf(state, token).menu = menuNames(data);
}

export const needsMenu = (state, token) => !state.sessions[token]?.menu;

/*
 * The table's open draft lines, when a reply
 * carries them ({ draft | open_draft: { items } }).
 * null = the reply doesn't say.
 */
export function openDraftLines(data) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const draft = [box.open_draft, box.draft, box.current_draft].find(isObject);

  if (!draft || !Array.isArray(draft.items)) return null;

  return draft.items.filter(isObject).map((item) => ({
    item_id: text(item.item_id) ?? text(item.menu_item_id),
    name: text(item.item_name) ?? text(item.name) ?? text(item.item_names?.ar) ?? text(item.item_names?.en),
    quantity: quantityOf(item.quantity),
    notes: text(item.notes),
  }));
}

const lineName = (session, line) => line.name ?? (line.item_id ? session.menu?.[line.item_id] ?? null : null);

/*
 * POST …/draft/items succeeded: remember the
 * line (the reply's open draft wins when it
 * lists the lines).
 */
export function recordDraftItem(state, token, body, reply) {
  const session = sessionOf(state, token);
  const fromReply = openDraftLines(reply);

  if (fromReply) {
    session.pending = fromReply;

    return;
  }

  const itemId = text(body?.item_id);

  if (!itemId) return;

  const notes = text(body?.notes);
  const same = session.pending.find((line) => line.item_id === itemId && line.notes === notes);

  if (same) same.quantity += quantityOf(body?.quantity);
  else session.pending.push({ item_id: itemId, name: null, quantity: quantityOf(body?.quantity), notes });
}

/*
 * PATCH / DELETE on a draft line: only the
 * reply's open draft can be trusted.
 */
export function recordDraftLines(state, token, reply) {
  const fromReply = openDraftLines(reply);

  if (fromReply) sessionOf(state, token).pending = fromReply;
}

/*
 * POST …/draft/submit succeeded: freeze the
 * remembered lines as a batch waiting for its
 * draft id.
 */
export function freezeBatch(state, token, now) {
  const session = sessionOf(state, token);
  const lines = session.pending.map((line) => ({ ...line, name: lineName(session, line) }));

  session.pending = [];
  session.batches.push({ lines, frozen_at: now, draft_id: null });

  return session.batches.at(-1);
}

/*
 * Bind the session's waiting batches to the
 * newest sent drafts nobody owns yet (oldest
 * batch ↔ oldest unowned draft).
 */
export function bindBatches(state, token, sentDrafts) {
  const session = sessionOf(state, token);
  const waiting = session.batches.filter((batch) => !batch.draft_id);

  if (!waiting.length) return;

  const owned = new Set(session.batches.map((batch) => batch.draft_id).filter(Boolean));
  const open = (Array.isArray(sentDrafts) ? sentDrafts : [])
    .filter((row) => isObject(row) && text(row.id) && !owned.has(row.id) && !state.drafts[row.id]?.bound)
    .sort((a, b) => (timeOf(a.submitted_at) ?? 0) - (timeOf(b.submitted_at) ?? 0));
  const pairs = Math.min(waiting.length, open.length);
  const batches = waiting.slice(-pairs);
  const rows = open.slice(-pairs);

  batches.forEach((batch, index) => {
    const row = rows[index];
    const draft = draftOf(state, row.id);

    batch.draft_id = row.id;
    draft.bound = true;
    draft.session = token;
    draft.table_code ??= session.table_code;
    draft.lines = batch.lines;
    draft.submitted_at ??= text(row.submitted_at) ?? batch.frozen_at;
  });
}

/*
 * The table code behind a session (from
 * GET /public/qr/t/:token/session or the
 * session's own state).
 */
export function recordSession(state, token, data) {
  const box = unwrap(data);

  if (!isObject(box)) return;

  const session = sessionOf(state, token);
  const code = text(box.table?.code) ?? text(box.table_code);
  const branchId = text(box.branch_id) ?? text(box.branch?.id);
  const tableId = text(box.table?.id) ?? text(box.table_id);

  if (code) session.table_code = code;
  if (branchId) session.branch_id = branchId;
  if (tableId) session.table_id = tableId;
}

/*
 * GET /pos/qr/drafts: table code and lines for
 * drafts the mock didn't see being sent (e.g.
 * the gateway restarted).
 */
export function recordWaiterDrafts(state, data) {
  for (const row of listOf(data)) {
    const id = isObject(row) ? text(row.id) : null;

    if (!id) continue;

    const draft = draftOf(state, id);

    draft.table_code ??= text(row.table_code);
    draft.status = text(row.status) ?? draft.status;
    draft.submitted_at ??= text(row.submitted_at);
    draft.order_id ??= text(row.order_id);

    if (!draft.lines.length && Array.isArray(row.items)) {
      draft.lines = row.items.filter(isObject).map((item) => ({
        item_id: text(item.item_id),
        name: text(item.item_name) ?? text(item.item_names?.ar) ?? text(item.item_names?.en),
        quantity: quantityOf(item.quantity),
        notes: text(item.notes),
      }));
    }
  }
}

/*
 * POST /pos/qr/drafts/:id/convert succeeded.
 */
export function orderFromReply(data) {
  const box = unwrap(data);

  if (!isObject(box)) return { orderId: null, orderNo: null };

  const order = isObject(box.order) ? box.order : {};

  return {
    orderId: text(box.order_id) ?? text(order.id),
    orderNo: text(box.order_no) ?? text(order.order_no) ?? text(order.daily_no) ?? text(box.daily_no),
  };
}

export function recordConvert(state, draftId, sendToKitchen, reply, now) {
  const draft = draftOf(state, draftId);
  const { orderId, orderNo } = orderFromReply(reply);

  draft.status = "converted";
  draft.accepted_at ??= now;
  draft.converted_at ??= now;
  draft.order_id = orderId ?? draft.order_id;
  draft.order_no = orderNo ?? draft.order_no;

  if (sendToKitchen) draft.kitchen_sent_at ??= now;
}

export function recordReject(state, draftId) {
  draftOf(state, draftId).status = "rejected";
}

/*
 * POST /pos/orders/:id/actions/send: the
 * table's order went to the kitchen.
 */
export function recordOrderSent(state, orderId, now) {
  for (const draft of Object.values(state.drafts)) {
    if (draft.order_id === orderId && draft.converted_at) draft.kitchen_sent_at ??= now;
  }
}

/*
 * ------------------------------------------
 * Kitchen cache
 * ------------------------------------------
 */
function upsertKitchenItem(state, raw, ticket, now) {
  const id = text(raw.id);

  if (!id) return;

  const kept = state.kitchen[id] ?? { kds_item_id: id, first_seen_at: now };

  state.kitchen[id] = {
    ...kept,
    ticket_id: text(ticket?.id) ?? kept.ticket_id ?? null,
    order_id: text(ticket?.order_id) ?? kept.order_id ?? null,
    order_no: text(ticket?.order_no) ?? text(ticket?.daily_no) ?? kept.order_no ?? null,
    table_code: text(ticket?.table_code) ?? kept.table_code ?? null,
    fired_at: text(ticket?.fired_at) ?? kept.fired_at ?? null,
    name: text(raw.name) ?? kept.name ?? null,
    quantity: raw.quantity === undefined ? kept.quantity ?? 1 : quantityOf(raw.quantity),
    notes: raw.notes === undefined ? kept.notes ?? null : text(raw.notes),
    status: text(raw.status) ?? kept.status ?? "queued",
  };
}

/*
 * GET /kds/tickets (or one `kds` stream
 * event): the live board. Items missing from
 * it are kept (a bumped ticket leaves the
 * board).
 */
export function recordTickets(state, data, now) {
  for (const ticket of listOf(data, ["items", "data", "rows", "tickets"])) {
    if (!isObject(ticket) || !Array.isArray(ticket.items)) continue;

    for (const item of ticket.items) if (isObject(item)) upsertKitchenItem(state, item, ticket, now);
  }
}

/*
 * POST /kds/items/:id/:action → { item, ticket_id }.
 */
export function recordItemAction(state, itemId, data, now) {
  const box = unwrap(data);
  const item = isObject(box?.item) ? box.item : null;
  const kept = state.kitchen[itemId];

  if (!item) return;

  upsertKitchenItem(state, { ...item, id: text(item.id) ?? itemId }, { id: text(box.ticket_id) ?? kept?.ticket_id }, now);
}

/*
 * When an item reached the kitchen. A line added
 * to an open ticket keeps the ticket's old
 * fired_at, so the moment the mock first saw it
 * counts first.
 */
const kitchenTime = (item) => timeOf(item.first_seen_at) ?? timeOf(item.fired_at);

/*
 * Give each converted draft its kitchen items:
 * - no order yet → the table's ticket fired
 *   within 10 min after the convert gives it;
 * - then the order's unclaimed items fired
 *   after the convert, matched by name.
 */
export function assignKitchen(state) {
  const claimed = new Set(Object.values(state.drafts).flatMap((draft) => draft.kitchen_item_ids));
  const items = Object.values(state.kitchen).sort((a, b) => (kitchenTime(a) ?? 0) - (kitchenTime(b) ?? 0));
  const drafts = Object.values(state.drafts)
    .filter((draft) => draft.converted_at && draft.status !== "rejected")
    .sort((a, b) => (timeOf(a.converted_at) ?? 0) - (timeOf(b.converted_at) ?? 0));

  for (const draft of drafts) {
    const since = (timeOf(draft.converted_at) ?? 0) - SLACK_MS;

    /*
     * A second order from the same table is
     * added to the table's open order: take the
     * order of the table's earlier batch.
     */
    if (!draft.order_id) {
      const earlier = drafts.find((other) => other !== draft && other.order_id && other.table_code === draft.table_code && (timeOf(other.converted_at) ?? 0) <= (timeOf(draft.converted_at) ?? 0) && !other.served_at);

      if (earlier) draft.order_id = earlier.order_id;
    }

    if (!draft.order_id && draft.table_code) {
      const match = items.find((item) => item.order_id && item.table_code === draft.table_code && kitchenTime(item) >= since && kitchenTime(item) <= since + SLACK_MS + BIND_WINDOW_MS);

      if (match) draft.order_id = match.order_id;
    }

    if (!draft.order_id) continue;

    // What this batch still waits for: its lines minus the kitchen items it already has.
    const left = draft.lines.map((line) => ({ key: normName(line.name), quantity: line.quantity }));

    draft.kitchen_item_ids.forEach((itemId) => {
      const item = state.kitchen[itemId];
      const line = item && (left.find((entry) => entry.quantity > 0 && entry.key === normName(item.name)) ?? left.find((entry) => entry.quantity > 0));

      if (line) line.quantity -= item.quantity;
    });

    if (!left.some((entry) => entry.quantity > 0)) continue;

    const free = items.filter((item) => item.order_id === draft.order_id && !claimed.has(item.kds_item_id) && (kitchenTime(item) ?? Infinity) >= since);

    if (!free.length) continue;

    draft.order_no ??= free[0].order_no;

    const take = (item) => {
      draft.kitchen_item_ids.push(item.kds_item_id);
      claimed.add(item.kds_item_id);
    };
    const before = draft.kitchen_item_ids.length;

    for (const item of free) {
      const key = normName(item.name);
      const line = left.find((entry) => entry.quantity > 0 && entry.key && entry.key === key);

      if (!line) continue;

      line.quantity -= item.quantity;
      take(item);
    }

    /*
     * Names didn't match at all (another
     * language?): the items fired with this
     * convert belong to it, up to its count.
     */
    if (draft.kitchen_item_ids.length === before && before === 0 && draft.lines.length) {
      const first = kitchenTime(free[0]) ?? 0;

      free.filter((item) => (kitchenTime(item) ?? 0) - first <= SLACK_MS).slice(0, draft.lines.length).forEach(take);
    }
  }
}

/*
 * ------------------------------------------
 * What the guest sees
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

/*
 * order_status from the draft and its kitchen
 * items (null = still with the waiter).
 */
export function computeOrderStatus({ draftStatus, converted, kitchenSent, kitchenItems }) {
  if (draftStatus === "rejected") return "cancelled";
  if (!converted && draftStatus !== "converted") return null;

  const items = kitchenItems ?? [];

  if (!items.length) return kitchenSent ? "in_kitchen" : "accepted";

  const active = items.filter((item) => item.status !== "voided");

  if (!active.length) return "cancelled";
  if (active.every((item) => item.status === "bumped")) return "served";
  if (active.every((item) => item.status === "ready" || item.status === "bumped")) return "ready";

  return "in_kitchen";
}

const LINE_STATUS_BY_ORDER = {
  cancelled: "cancelled",
  ready: "ready",
  served: "served",
};

/*
 * items[]: the kitchen's items when known,
 * plus the batch lines the kitchen doesn't
 * cook (shown with the order's stage).
 */
export function computeItems({ lines, kitchenItems, orderStatus }) {
  const fromKitchen = (kitchenItems ?? []).map((item) => ({
    name: item.name ?? "",
    quantity: item.quantity ?? 1,
    status: KITCHEN_TO_GUEST[item.status] ?? "waiting",
    notes: item.notes ?? (lines ?? []).find((line) => line.notes && normName(line.name) === normName(item.name))?.notes ?? null,
  }));
  const left = new Map();

  for (const item of kitchenItems ?? []) {
    const key = normName(item.name);

    left.set(key, (left.get(key) ?? 0) + (item.quantity ?? 1));
  }

  /*
   * The kitchen names none of the lines
   * (another language?): its items stand for
   * the whole batch.
   */
  if (fromKitchen.length && !(lines ?? []).some((line) => left.has(normName(line.name)))) return fromKitchen;

  const lineStatus = LINE_STATUS_BY_ORDER[orderStatus] ?? "waiting";
  const rest = [];

  for (const line of lines ?? []) {
    const key = normName(line.name);
    const done = fromKitchen.length ? left.get(key) ?? 0 : 0;
    const quantity = line.quantity - done;

    if (done) left.set(key, Math.max(0, done - line.quantity));
    if (fromKitchen.length && !key) continue;
    if (quantity > 0) rest.push({ name: line.name ?? "", quantity, status: lineStatus, notes: line.notes ?? null });
  }

  return [...fromKitchen, ...rest];
}

/*
 * Move the stage clocks forward. Returns the
 * new record fields and whether this reply
 * should vibrate (once, the first reply after
 * ready). A recall back to the kitchen clears
 * ready, so the next ready rings again.
 */
export function advance(record, orderStatus, now) {
  const next = { ready_at: record.ready_at ?? null, served_at: record.served_at ?? null, vibrated: record.vibrated === true };
  let vibrate = false;

  if (orderStatus === "ready" || orderStatus === "served") {
    next.ready_at ??= now;

    if (orderStatus === "ready" && !next.vibrated) {
      vibrate = true;
      next.vibrated = true;
    }
  }

  if (orderStatus === "served") {
    next.served_at ??= now;
    next.vibrated = true;
  }

  if (orderStatus === "in_kitchen" || orderStatus === "accepted") {
    next.ready_at = null;
    next.served_at = null;
    next.vibrated = false;
  }

  return { next, vibrate };
}

/*
 * GET /public/qr/s/:session reply → the same
 * reply with sent_drafts[] enriched. Returns
 * null when nothing changes.
 */
export function enrichSessionReply(state, token, data, now) {
  const box = unwrap(data);

  if (!isObject(box) || !Array.isArray(box.sent_drafts)) return null;

  recordSession(state, token, box);
  bindBatches(state, token, box.sent_drafts);

  for (const row of box.sent_drafts) {
    const id = isObject(row) ? text(row.id) : null;

    if (id && state.drafts[id]) {
      const draft = state.drafts[id];

      draft.status = text(row.status) ?? draft.status;
      draft.session ??= token;
    }
  }

  assignKitchen(state);

  let changed = false;
  const sent = box.sent_drafts.map((row) => {
    const id = isObject(row) ? text(row.id) : null;
    const draft = id ? state.drafts[id] : null;

    if (!draft) return row;

    const kitchenItems = draft.kitchen_item_ids.map((itemId) => state.kitchen[itemId]).filter(Boolean);
    const converted = Boolean(draft.converted_at) || row.status === "converted";
    const orderStatus = computeOrderStatus({ draftStatus: text(row.status), converted, kitchenSent: Boolean(draft.kitchen_sent_at), kitchenItems });
    const { next, vibrate } = advance(draft, orderStatus, now);

    Object.assign(draft, next);
    changed = true;

    return {
      ...row,
      order_no: row.order_no ?? draft.order_no ?? null,
      order_status: orderStatus,
      accepted_at: row.accepted_at ?? draft.accepted_at ?? null,
      ready_at: next.ready_at,
      served_at: next.served_at,
      items: computeItems({ lines: draft.lines, kitchenItems, orderStatus }),
      vibrate,
    };
  });

  if (!changed) return null;

  const enriched = { ...box, sent_drafts: sent };

  return isObject(data) && isObject(data.data) && data.data === box ? { ...data, data: enriched } : enriched;
}

/*
 * ==========================================
 * TABLE QR MODE — what the table QR allows
 * ==========================================
 *
 * Proposed contract:
 * docs/backend-requests/table-qr-mode-2026-11-19.md
 */
export const TABLE_QR_MODES = ["menu_and_call", "order"];

export const ORDER_STARTS = ["after_waiter_opens", "anytime"];

export const TABLE_QR_DEFAULTS = Object.freeze({ table_qr_mode: "order", order_start: "after_waiter_opens" });

export const TABLE_QR_FIELDS = ["table_qr_mode", "order_start"];

export const MOCK_ID_PREFIX = "mock-";

export const isMockDraftId = (id) => typeof id === "string" && id.startsWith(MOCK_ID_PREFIX);

/*
 * A saved state from before this feature.
 */
export function upgradeState(state) {
  if (!isObject(state.settings)) state.settings = {};

  return state;
}

/*
 * The branch's two settings (defaults = today's
 * behaviour).
 */
export function settingsFor(state, branchId) {
  const saved = branchId ? state.settings?.[branchId] : null;

  return {
    table_qr_mode: TABLE_QR_MODES.includes(saved?.table_qr_mode) ? saved.table_qr_mode : TABLE_QR_DEFAULTS.table_qr_mode,
    order_start: ORDER_STARTS.includes(saved?.order_start) ? saved.order_start : TABLE_QR_DEFAULTS.order_start,
  };
}

/*
 * PUT /pos/qr/settings body → what goes on to
 * the real server (`rest`, without the two new
 * fields), what the mock keeps (`patch`), and a
 * validation message when a value is wrong.
 * order_start may be null (kept as it was).
 */
export function splitSettingsBody(body) {
  const source = isObject(body) ? body : {};
  const rest = { ...source };
  const patch = {};

  for (const field of TABLE_QR_FIELDS) delete rest[field];

  if (source.table_qr_mode !== undefined) {
    if (!TABLE_QR_MODES.includes(source.table_qr_mode)) return { rest, patch, error: `table_qr_mode must be one of: ${TABLE_QR_MODES.join(", ")}` };

    patch.table_qr_mode = source.table_qr_mode;
  }

  if (source.order_start !== undefined && source.order_start !== null) {
    if (!ORDER_STARTS.includes(source.order_start)) return { rest, patch, error: `order_start must be one of: ${ORDER_STARTS.join(", ")}` };

    patch.order_start = source.order_start;
  }

  return { rest, patch, error: null };
}

export function saveSettings(state, branchId, patch) {
  if (!branchId) return;

  upgradeState(state);
  state.settings[branchId] = { ...settingsFor(state, branchId), ...patch };
}

/*
 * Put fields into a reply, whether it comes
 * plain or inside { data }.
 */
function merged(data, fields) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const next = { ...box, ...fields };

  return isObject(data) && isObject(data.data) && data.data === box ? { ...data, data: next } : next;
}

/*
 * GET /pos/qr/settings reply + the branch's
 * stored values.
 */
export function withSettings(data, settings) {
  return merged(data, settings);
}

/*
 * Can the guest order? menu_and_call → never;
 * anytime → always (an empty table too);
 * after_waiter_opens → what the server says.
 */
export function guestCanOrder(settings, serverCanOrder) {
  if (settings.table_qr_mode === "menu_and_call") return false;
  if (settings.order_start === "anytime") return true;

  return serverCanOrder;
}

/*
 * The session's branch settings, or null while
 * the mock doesn't know the session's branch.
 */
export function guestMode(state, token) {
  const branchId = state.sessions[token]?.branch_id;

  return branchId ? settingsFor(state, branchId) : null;
}

/*
 * Does the mock answer this guest's ordering
 * calls itself? (menu_and_call → refuse,
 * anytime → maybe keep the draft.)
 */
export function mockHandlesOrdering(state, token) {
  const mode = guestMode(state, token);

  return Boolean(mode) && (mode.table_qr_mode === "menu_and_call" || mode.order_start === "anytime");
}

/*
 * GET /public/qr/t/:token/session and
 * GET /public/qr/s/:session replies + the
 * mode; can_order follows the mode. null =
 * the branch is unknown.
 */
export function guestView(state, token, data) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const branchId = text(box.branch_id) ?? state.sessions[token]?.branch_id ?? null;

  if (!branchId) return null;

  const settings = settingsFor(state, branchId);
  const serverCanOrder = typeof box.can_order === "boolean" ? box.can_order : true;

  return merged(data, {
    table_qr_mode: settings.table_qr_mode,
    order_start: settings.table_qr_mode === "order" ? settings.order_start : null,
    can_order: guestCanOrder(settings, serverCanOrder),
  });
}

/*
 * The real server's error code ({ code } or
 * { error: { code } }).
 */
export function errorCodeOf(data) {
  if (!isObject(data)) return null;

  return text(data.code) ?? (isObject(data.error) ? text(data.error.code) : null) ?? (isObject(data.data) ? text(data.data.code) : null);
}

/*
 * ------------------------------------------
 * Drafts from an empty table (anytime)
 * ------------------------------------------
 */
const modifiersOf = (value) =>
  (Array.isArray(value) ? value : [])
    .filter(isObject)
    .map((entry) => ({ group_id: text(entry.group_id), option_id: text(entry.option_id) }))
    .filter((entry) => entry.group_id && entry.option_id);

const pendingReply = (token, lines) => ({
  id: `${MOCK_ID_PREFIX}open-${token.slice(0, 8)}`,
  status: "open",
  items: lines.map((line, index) => ({ id: `${MOCK_ID_PREFIX}line-${index + 1}`, item_id: line.item_id, item_name: line.name, quantity: line.quantity, notes: line.notes })),
});

export const hasMockPending = (state, token) => Boolean(state.sessions[token]?.mock_pending?.length);

/*
 * POST …/draft/items refused with
 * QR_TABLE_NOT_OCCUPIED (or a mock draft is
 * already open): keep the line. Returns the
 * open draft as the guest gets it, or null.
 */
export function addMockLine(state, token, body) {
  const session = sessionOf(state, token);
  const itemId = text(body?.item_id);

  if (!itemId) return null;

  session.mock_pending ??= [];
  session.mock_pending.push({
    item_id: itemId,
    name: session.menu?.[itemId] ?? null,
    quantity: quantityOf(body?.quantity),
    modifiers: modifiersOf(body?.modifiers),
    notes: text(body?.notes),
  });

  return pendingReply(token, session.mock_pending);
}

/*
 * POST …/draft/submit with mock lines: a
 * "mock-…" draft waiting for the waiter.
 */
export function submitMockDraft(state, token, body, now, id) {
  const session = sessionOf(state, token);
  const lines = (session.mock_pending ?? []).map((line) => ({ ...line, name: line.name ?? session.menu?.[line.item_id] ?? null }));

  if (!lines.length) return null;

  session.mock_pending = [];

  const draft = draftOf(state, id);

  Object.assign(draft, {
    mock: true,
    session: token,
    branch_id: session.branch_id ?? null,
    table_id: session.table_id ?? null,
    table_code: session.table_code ?? null,
    status: "submitted",
    submitted_at: now,
    note: text(body?.note),
    reject_reason: null,
    order_lines: lines,
    lines: lines.map(({ item_id, name, quantity, notes }) => ({ item_id, name, quantity, notes })),
    lines_done: 0,
    mock_order_id: null,
    bound: true,
  });

  return draft;
}

export const submitReply = (draft) => ({
  id: draft.id,
  status: draft.status,
  submitted_at: draft.submitted_at,
  note: draft.note,
  items: draft.order_lines.map((line, index) => ({ id: `${draft.id}-${index + 1}`, item_id: line.item_id, item_name: line.name, quantity: line.quantity, notes: line.notes })),
});

const mockDrafts = (state) => Object.values(state.drafts).filter((draft) => draft.mock === true);

/*
 * The session's mock drafts as sent_drafts[]
 * rows (the pager enriches them like real ones).
 */
export function mockSentRows(state, token) {
  return mockDrafts(state)
    .filter((draft) => draft.session === token)
    .map((draft) => ({
      id: draft.id,
      status: draft.status,
      submitted_at: draft.submitted_at,
      note: draft.note ?? null,
      reject_reason: draft.reject_reason ?? null,
      ...(draft.order_id ? { order_id: draft.order_id } : {}),
    }));
}

export function withMockSentRows(data, rows) {
  if (!rows.length) return null;

  const box = unwrap(data);

  if (!isObject(box)) return null;

  const sent = Array.isArray(box.sent_drafts) ? box.sent_drafts : [];
  const known = new Set(sent.map((row) => (isObject(row) ? row.id : null)));

  return merged(data, { sent_drafts: [...sent, ...rows.filter((row) => !known.has(row.id))] });
}

/*
 * The branch's waiting mock drafts, shaped like
 * GET /pos/qr/drafts rows (pos-web QrDraft).
 */
export function mockWaiterRows(state, branchId) {
  return mockDrafts(state)
    .filter((draft) => draft.status === "submitted" && (!branchId || draft.branch_id === branchId))
    .sort((a, b) => (timeOf(a.submitted_at) ?? 0) - (timeOf(b.submitted_at) ?? 0))
    .map((draft) => ({
      id: draft.id,
      table_id: draft.table_id ?? "",
      ...(draft.table_code ? { table_code: draft.table_code } : {}),
      status: "submitted",
      note: draft.note ?? null,
      submitted_at: draft.submitted_at,
      items: draft.order_lines.map((line, index) => ({
        id: `${draft.id}-${index + 1}`,
        item_id: line.item_id,
        ...(line.name ? { item_name: line.name } : {}),
        quantity: line.quantity,
        notes: line.notes ?? null,
        modifiers: [],
      })),
    }));
}

/*
 * GET /pos/qr/drafts reply + the mock rows (a
 * plain list, or a list inside the object).
 */
export function withWaiterRows(data, rows) {
  if (!rows.length) return null;
  if (Array.isArray(data)) return [...data, ...rows];
  if (!isObject(data)) return null;

  const key = ["items", "data", "rows", "drafts"].find((name) => Array.isArray(data[name]));

  if (key) return { ...data, [key]: [...data[key], ...rows] };

  if (isObject(data.data)) {
    const inner = withWaiterRows(data.data, rows);

    return inner ? { ...data, data: inner } : null;
  }

  return null;
}

/*
 * ------------------------------------------
 * Opening the table for a mock draft
 * ------------------------------------------
 */

/*
 * The draft's table on GET /pos/tables/floor
 * (sections[].tables[], or a flat list); a
 * merged table → its primary.
 */
export function findTable(floor, { tableId, code }) {
  const box = unwrap(floor);
  const sections = isObject(box) && Array.isArray(box.sections) ? box.sections : [];
  const tables = [...sections.flatMap((section) => (isObject(section) && Array.isArray(section.tables) ? section.tables : [])), ...listOf(box, ["tables", "items", "rows"])].filter(isObject);
  const wanted = normName(code);
  const found = tables.find((table) => tableId && text(table.id) === tableId) ?? tables.find((table) => wanted && normName(table.code) === wanted);

  if (!found) return null;

  const primary = text(found.merged_into) ? tables.find((table) => text(table.id) === text(found.merged_into)) : null;

  return primary ?? found;
}

/*
 * A POS terminal for the order: one with an open
 * shift first, else an active (not kiosk) one.
 */
export function pickTerminal(shifts, terminals) {
  const shift = (shifts ?? []).filter(isObject).find((row) => (row.status ?? "open") === "open" && (text(row.terminal_id) ?? text(row.terminal?.id)));

  if (shift) return text(shift.terminal_id) ?? text(shift.terminal?.id);

  const terminal = (terminals ?? []).filter(isObject).find((row) => text(row.id) && row.status !== "revoked" && row.kind !== "kiosk");

  return terminal ? text(terminal.id) : null;
}

/*
 * The table's open order on the floor (the
 * waiter opened it meanwhile → the lines go
 * there).
 */
export function openOrderOf(table) {
  const order = isObject(table?.order) ? table.order : null;

  if (!order || !text(order.id) || ["closed", "paid", "cancelled", "voided"].includes(order.status)) return null;

  return { orderId: text(order.id), orderNo: text(order.daily_no) ?? text(order.order_no) };
}

/*
 * POST /pos/orders/:id/lines bodies.
 */
export function orderLineBodies(draft) {
  return (draft.order_lines ?? []).map((line) => ({
    item_id: line.item_id,
    quantity: line.quantity,
    ...(line.modifiers?.length ? { modifiers: line.modifiers } : {}),
    ...(line.notes ? { notes: line.notes } : {}),
  }));
}

export function markMockConverted(state, draftId, { orderId, orderNo, sendToKitchen }, now) {
  recordConvert(state, draftId, sendToKitchen, { order_id: orderId, order_no: orderNo }, now);
}

export function markMockRejected(state, draftId, reason) {
  const draft = draftOf(state, draftId);

  draft.status = "rejected";
  draft.reject_reason = text(reason);
}

/*
 * The inspector: settings and mock drafts first.
 */
export function inspect(state) {
  return {
    settings: state.settings ?? {},
    mock_drafts: mockDrafts(state).map(({ id, session, branch_id, table_code, status, submitted_at, order_id, order_no, lines_done, reject_reason, order_lines }) => ({ id, session, branch_id, table_code, status, submitted_at, order_id, order_no, lines_done, reject_reason, lines: order_lines })),
    ...state,
  };
}
