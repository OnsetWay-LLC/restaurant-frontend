/*
 * ==========================================
 * KIOSK CARD READER — DEVELOPMENT SIMULATOR
 * ==========================================
 *
 * The backend's `mock` card provider approves a
 * kiosk card payment by itself within seconds,
 * so on the kiosk the "pay on the card reader"
 * screen flashes by and nobody can test the
 * wait, a decline or a retry.
 *
 * With the dev mock on, the Gateway HOLDS every
 * kiosk card order at `awaiting_payment` (in the
 * replies the kiosk reads) until the tester
 * answers on the simulator page /__mock/card:
 * - approve → the server's real reply passes
 *   through (confirmed → number, QR, ticket);
 * - decline → `payment_declined` + `can_retry`;
 *   "try again" holds it again, "pay at the
 *   counter" turns it into a counter ticket
 *   (answered here: the server already took the
 *   card).
 *
 * state.kiosk.card = {
 *   [kioskOrderId]: {
 *     id, order_no, total, currency_code,
 *     order_type, created_at,
 *     decision: "waiting" | "approved" |
 *               "declined" | "counter" |
 *               "cancelled",
 *     reply: the last real reply (for answers
 *            made here)
 *   }
 * }
 *
 * Once the real card provider (or
 * POST /pos/kiosk/orders/:id/card-result) is in
 * use, turn the mock off and nothing here runs.
 */

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : null);
const unwrap = (data) => (isObject(data) && isObject(data.data) ? data.data : data);

const KEEP_MS = 12 * 60 * 60 * 1000;

function rewrap(data, box) {
  return isObject(data) && isObject(data.data) ? { ...data, data: box } : box;
}

export function cardOf(state) {
  if (!isObject(state.kiosk)) state.kiosk = {};
  if (!isObject(state.kiosk.card)) state.kiosk.card = {};

  return state.kiosk.card;
}

function prune(card, now) {
  const at = Date.parse(now);

  for (const [id, entry] of Object.entries(card)) {
    const created = Date.parse(entry.created_at ?? "");

    if (Number.isFinite(at) && Number.isFinite(created) && at - created > KEEP_MS) delete card[id];
  }
}

/*
 * A kiosk order reply (create, status, cancel,
 * retry) → the reply the kiosk should see, or
 * null to pass it through untouched.
 */
export function holdCardReply(state, data, now) {
  const box = unwrap(data);

  if (!isObject(box)) return null;

  const id = text(box.id);
  const card = cardOf(state);

  if (!id) return null;

  let entry = card[id];

  if (!entry) {
    // only card orders the kiosk has not seen settled yet
    if (box.payment !== "card" || (box.status !== "awaiting_payment" && box.status !== "confirmed")) return null;

    prune(card, now);
    entry = {
      id,
      order_no: text(box.order_no),
      total: box.total ?? null,
      currency_code: text(box.currency_code),
      order_type: text(box.order_type),
      created_at: text(box.created_at) ?? now,
      decision: "waiting",
      reply: null,
    };
    card[id] = entry;
  }

  entry.reply = box;
  entry.order_no = text(box.order_no) ?? entry.order_no;

  if (box.status === "cancelled") {
    entry.decision = "cancelled";

    return null;
  }

  switch (entry.decision) {
    case "waiting":
      return rewrap(data, { ...box, payment: "card", status: "awaiting_payment", can_retry: false });

    case "declined":
      return rewrap(data, { ...box, payment: "card", status: "payment_declined", can_retry: true });

    case "counter":
      return rewrap(data, { ...box, payment: "counter", status: "awaiting_payment" });

    default:
      return null;
  }
}

/*
 * The simulator's answer for one order.
 * `approve` also ends a counter ticket made
 * here (the cashier "collected" it).
 */
export function decideCard(state, id, decision) {
  const entry = cardOf(state)[id];

  if (!entry || entry.decision === "cancelled" || entry.decision === "approved") return null;
  if (decision !== "approve" && decision !== "decline") return null;
  if (decision === "decline" && entry.decision !== "waiting") return null;

  entry.decision = decision === "approve" ? "approved" : "declined";

  return entry;
}

/*
 * POST /public/kiosk/orders/:id/retry-payment on
 * an order the simulator declined is answered
 * here (the server took the card already and
 * would refuse it). null = not ours, forward it.
 */
export function retryHeldCard(state, id, payment) {
  const entry = cardOf(state)[id];

  if (!entry || entry.decision !== "declined" || !entry.reply) return null;

  entry.decision = payment === "counter" ? "counter" : "waiting";

  return holdCardReply(state, entry.reply, entry.created_at);
}

export function isHeldDecline(state, id) {
  return cardOf(state)[id]?.decision === "declined";
}

/*
 * Still held here (waiting, declined, or the
 * counter ticket made here): the server took the
 * card already and would refuse a cancel ("paid
 * already"), so the cancel is answered here too.
 * Dev only: the server's order stays paid.
 */
export function isHeld(state, id) {
  const decision = cardOf(state)[id]?.decision;

  return decision === "waiting" || decision === "declined" || decision === "counter";
}

export function cancelHeldCard(state, id) {
  const entry = cardOf(state)[id];

  if (!entry || !isHeld(state, id) || !entry.reply) return null;

  entry.decision = "cancelled";

  return { ...entry.reply, status: "cancelled", can_retry: false };
}

/*
 * The simulator page's list: newest first, the
 * ones still waiting on top.
 */
export function inspectCard(state) {
  const order = { waiting: 0, declined: 1, counter: 2, approved: 3, cancelled: 4 };

  return Object.values(cardOf(state))
    .map(({ reply: _reply, ...entry }) => entry)
    .sort((a, b) => (order[a.decision] ?? 9) - (order[b.decision] ?? 9) || String(b.created_at).localeCompare(String(a.created_at)));
}

/*
 * GET /__mock/card — the "card reader" a tester
 * answers (approve / decline), refreshed every
 * 1.5 s. Dev-only page, Arabic with English.
 */
export const CARD_READER_PAGE = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>محاكي جهاز البطاقة · Card reader (dev)</title>
<style>
  :root { color-scheme: light dark; --bg:#f6f4ef; --card:#fff; --text:#1d1b16; --muted:#6b675e; --line:#e3ded3; --ok:#15803d; --bad:#b91c1c; --warn:#b45309; }
  @media (prefers-color-scheme: dark) { :root { --bg:#16150f; --card:#211f18; --text:#f3efe4; --muted:#a9a395; --line:#38342a; } }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font: 16px/1.5 system-ui, "Segoe UI", Tahoma, sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 24px 16px 48px; }
  h1 { font-size: 1.5rem; margin: 0 0 4px; }
  p.hint { color: var(--muted); margin: 0 0 20px; }
  ul { list-style:none; padding:0; margin:0; display:grid; gap:12px; }
  li { background:var(--card); border:1px solid var(--line); border-radius:16px; padding:16px; display:grid; gap:10px; }
  .top { display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; }
  .no { font-size:1.6rem; font-weight:800; font-variant-numeric: tabular-nums; }
  .amount { font-size:1.2rem; font-weight:700; font-variant-numeric: tabular-nums; }
  .badge { border-radius:999px; padding:2px 12px; font-size:.85rem; font-weight:700; border:1px solid currentColor; }
  .waiting { color:var(--warn); } .approved { color:var(--ok); } .declined, .cancelled { color:var(--bad); } .counter { color:var(--muted); }
  .actions { display:flex; gap:8px; flex-wrap:wrap; }
  button { font:inherit; font-weight:700; border-radius:999px; padding:10px 22px; border:0; cursor:pointer; }
  button.ok { background:var(--ok); color:#fff; } button.bad { background:transparent; color:var(--bad); border:1px solid var(--bad); }
  button:disabled { opacity:.5; cursor:default; }
  .empty { color:var(--muted); text-align:center; padding:40px 0; }
  small { color:var(--muted); }
</style>
</head>
<body>
<main>
  <h1>محاكي جهاز البطاقة <small>Card reader (dev)</small></h1>
  <p class="hint">كل طلب كشك بالبطاقة بيستنى هون لحد ما تختاري: «تمت الموافقة» ← الكشك بيعرض الرقم والـQR وبيطبع، «رفض» ← الكشك بيعرض «انرفضت البطاقة».<br><small>Every kiosk card order waits here until you approve or decline it.</small></p>
  <ul id="list"></ul>
</main>
<script>
  const LABELS = { waiting: "بانتظار البطاقة · waiting", approved: "تمت الموافقة · approved", declined: "مرفوضة · declined", counter: "تحوّل للكاشير · counter", cancelled: "ملغي · cancelled" };
  const TYPES = { takeaway: "سفري", dine_in: "صالة" };
  const list = document.getElementById("list");
  let busy = false;

  function money(entry) {
    const value = Number(entry.total);
    if (!Number.isFinite(value)) return entry.total ?? "";
    try { return new Intl.NumberFormat("ar-JO", { style: "currency", currency: entry.currency_code || "JOD" }).format(value); } catch { return String(value); }
  }

  function render(rows) {
    list.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "ما في طلبات بطاقة لسا. اطلبي من الكشك واختاري «فيزا على الجهاز».";
      list.append(empty);
      return;
    }
    for (const entry of rows) {
      const li = document.createElement("li");
      const top = document.createElement("div");
      top.className = "top";
      const no = document.createElement("span");
      no.className = "no";
      no.textContent = "#" + (entry.order_no ?? "—");
      const badge = document.createElement("span");
      badge.className = "badge " + entry.decision;
      badge.textContent = LABELS[entry.decision] ?? entry.decision;
      top.append(no, badge);
      const amount = document.createElement("div");
      amount.className = "amount";
      amount.textContent = money(entry) + (entry.order_type ? " · " + (TYPES[entry.order_type] ?? entry.order_type) : "");
      li.append(top, amount);
      if (entry.decision === "waiting" || entry.decision === "counter") {
        const actions = document.createElement("div");
        actions.className = "actions";
        const ok = document.createElement("button");
        ok.className = "ok";
        ok.textContent = entry.decision === "counter" ? "الكاشير قبض · collected" : "تمت الموافقة · approve";
        ok.onclick = () => decide(entry.id, "approve");
        actions.append(ok);
        if (entry.decision === "waiting") {
          const bad = document.createElement("button");
          bad.className = "bad";
          bad.textContent = "رفض · decline";
          bad.onclick = () => decide(entry.id, "decline");
          actions.append(bad);
        }
        li.append(actions);
      }
      list.append(li);
    }
  }

  async function load() {
    if (busy) return;
    try {
      const reply = await fetch("/__mock/card/state", { cache: "no-store" });
      render(await reply.json());
    } catch {}
  }

  async function decide(id, decision) {
    busy = true;
    try { await fetch("/__mock/card/" + encodeURIComponent(id) + "/" + decision, { method: "POST" }); } finally { busy = false; }
    load();
  }

  load();
  setInterval(load, 1500);
</script>
</body>
</html>`;
