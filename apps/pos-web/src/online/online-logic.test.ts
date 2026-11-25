import {
  describe,
  expect,
  it,
} from "vitest";

import {
  groupOf,
  isNewOnline,
  posNoteFor,
  readOnlineOrders,
  sortOnline,
  waitedMinutes,
} from "./online-logic";

const raw = (patch: Record<string, unknown> = {}) => ({
  id: "d-1",
  order_no: "W2611241708",
  status: "received",
  order_type: "delivery",
  total: "21.2500",
  delivery_fee: "2.0000",
  currency_code: "JOD",
  payment_method: "cod",
  payment_status: "cod_due",
  guest_name: "نادين",
  guest_phone: "+962799342463",
  delivery_address: { line1: "شارع الحضارة", line2: "1", building: "12", area: "حي ام نوارة", city: "عمان", notes: "الطابق الأول" },
  created_at: "2026-11-24T10:00:00Z",
  pos_order_id: null,
  lines: [{ item_id: "i-1", name: "حمص", names: { ar: "حمص", en: "Hummus" }, quantity: "2.000", line_total: "4.5", modifiers: [{ group_id: "g", option_id: "o", name: "زيت" }, { name: "broken" }] }],
  ...patch,
});

describe("online orders at the POS", () => {
  it("reads the server's rows (list or one page), lines with their modifiers", () => {
    const [order] = readOnlineOrders({ items: [raw(), { nope: true }] });

    expect(order).toMatchObject({ orderNo: "W2611241708", orderType: "delivery", guestName: "نادين", address: "شارع الحضارة، 1، 12، حي ام نوارة، عمان", addressNotes: "الطابق الأول", posOrderId: null });
    expect(order.lines?.[0]).toMatchObject({ itemId: "i-1", quantity: 2, modifiers: [{ groupId: "g", optionId: "o", name: "زيت" }] });
    expect(readOnlineOrders([raw({ order_type: "pickup" })])[0].address).toBeNull();
  });

  it("new = placed and not on a POS yet; groups and order on the screen", () => {
    const [fresh, taken, ready, done, older] = readOnlineOrders([
      raw({ id: "a", created_at: "2026-11-24T10:05:00Z" }),
      raw({ id: "b", status: "preparing", pos_order_id: "p" }),
      raw({ id: "c", status: "ready", pos_order_id: "p2" }),
      raw({ id: "d", status: "cancelled" }),
      raw({ id: "e", created_at: "2026-11-24T10:01:00Z" }),
    ]);

    expect(isNewOnline(fresh)).toBe(true);
    expect(isNewOnline(taken)).toBe(false);
    expect([fresh, taken, ready, done].map(groupOf)).toEqual(["new", "kitchen", "ready", "done"]);
    expect(sortOnline([done, taken, fresh, ready, older]).map((row) => row.id)).toEqual(["e", "a", "c", "b", "d"]);
  });

  it("the POS order's note: the online number, who and where", () => {
    const [order] = readOnlineOrders([raw()]);

    expect(posNoteFor(order, { web: "WEB", delivery: "توصيل", pickup: "استلام" })).toBe("WEB W2611241708 | نادين +962799342463 | توصيل: شارع الحضارة، 1، 12، حي ام نوارة، عمان (الطابق الأول)");
    expect(waitedMinutes("2026-11-24T10:00:00Z", Date.parse("2026-11-24T10:07:30Z"))).toBe(7);
  });
});
