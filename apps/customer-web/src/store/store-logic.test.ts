import {
  describe,
  expect,
  it,
} from "vitest";

import {
  allergenAckNeeded,
  cartCount,
  checkoutBlockers,
  checkoutBody,
  checkoutOutcome,
  createCheckoutKeeper,
  CHECKOUT_KEY,
  defaultMethod,
  issueView,
  jsonLdText,
  lineModifiers,
  newIdempotencyKey,
  orderStep,
  canCancel,
  isFinished,
  paymentReasonKey,
  pollSeconds,
  readCart,
  readCoverage,
  readOrder,
  readReorder,
  readStoreMenu,
  readTrack,
  seoFor,
  totalsOf,
  checkoutSteps,
  currentStep,
  entryBranch,
  readyMinutes,
} from "./store-logic";

const quoteDto = {
  currency_code: "JOD",
  order_type: "delivery",
  lines: [
    { line_id: "L1", item_id: "I1", name: "Burger", names: { ar: "برغر", en: "Burger" }, quantity: 2, unit_price: "5.0000", line_total: "11.0000", modifiers: [{ group_id: "g", option_id: "o", name: "Cheese", price_delta: "0.5000" }], allergens: ["dairy"], available: true },
    { line_id: "L2", item_id: "I2", name: "Soup", quantity: 1, unit_price: "3.0000", line_total: "3.0000", available: false },
  ],
  subtotal: "14.0000",
  discount_total: "1.4000",
  delivery_fee: "1.5000",
  delivery_fee_discount: "0.0000",
  total: "14.1000",
  coupon: { code: "WELCOME10", valid: true, reason_code: null },
  delivery: { zone_name: "Abdoun", eta_minutes: 35, min_order_amount: "10.0000", below_min_order: false, amount_missing: "0" },
  needs_address: false,
  allergens: ["dairy"],
  payment_options: { cod: { available: true, reason: null, max_amount: "50" }, online: { available: false, reason: "ONLINE_DISABLED" } },
  issues: [{ code: "DRC_ITEM_UNAVAILABLE", message: "x", line_id: "L2", item_id: "I2" }],
  warnings: [],
  quote_hash: "h1",
};

const cart = readCart({ id: "cart-1", branch_code: "AB01", order_type: "delivery", address_id: null, address: { line1: "Street 1", latitude: 31.9, longitude: 35.9 }, quote: quoteDto });
const money = (value: string) => `JOD ${Number(value).toFixed(3)}`;

describe("store menu & SEO (§3)", () => {
  it("reads the branch, SEO and the allergy notice", () => {
    const menu = readStoreMenu(
      {
        restaurant_name: "Northwell",
        branch: { id: "b1", code: "AB01", name: "Abdoun", currency_code: "JOD", accepts: { delivery: true, pickup: true, dine_in: false, scheduled: true }, payment: { cod: true, cod_max_amount: "50.0000", online: true }, guest_checkout: false },
        branding: null,
        menu: { categories: [], combos: [], menu_languages: ["ar", "en"] },
        seo: { b1: { ar: { title: "نورثويل", description: "وصف" }, en: { title: "Northwell", description: "Desc", noindex: true } } },
        json_ld: { "@type": "Restaurant", name: "</script><b>" },
        allergen_disclosure: { required: true, notice: "Ask us" },
      },
      "AB01",
    );

    expect(menu.branch).toMatchObject({ code: "AB01", guestCheckout: false, accepts: { dine_in: false, scheduled: true }, payment: { codMax: "50.0000", online: true } });
    expect(seoFor(menu.seo, "b1", "en")).toEqual({ title: "Northwell", description: "Desc", noindex: true });
    expect(seoFor(menu.seo, "b1", "fr")?.title).toBe("نورثويل");
    expect(menu.allergenDisclosure).toEqual({ required: true, notice: "Ask us" });
    // the JSON-LD text can never close its script tag
    expect(jsonLdText(menu.jsonLd)).not.toContain("</script>");
    expect(JSON.parse(jsonLdText(menu.jsonLd)!)).toEqual({ "@type": "Restaurant", name: "</script><b>" });
    expect(jsonLdText("not json")).toBeNull();
  });

  it("coverage: delivered, or pickup from the nearest", () => {
    expect(readCoverage({ covered: true, branch: { code: "AB01", distance_m: 1200, delivery_fee: "1.5", eta_minutes: 30, min_order_amount: "10", zone_name: "Z" }, fallback: null, branches: [] }).branch).toMatchObject({ code: "AB01", fee: "1.5", etaMinutes: 30 });
    expect(readCoverage({ covered: false, branch: null, fallback: { type: "pickup", branch: { code: "H0001", name: "HQ" } }, branches: [] }).pickup).toMatchObject({ code: "H0001", name: "HQ" });
  });
});

describe("cart & quote → display (§4)", () => {
  it("takes every amount from the server as it is", () => {
    expect(cart.quote.total).toBe("14.1000");
    expect(cartCount(cart.quote)).toBe(3);
    expect(totalsOf(cart.quote)).toEqual([
      { key: "subtotal", amount: "14.0000", negative: false },
      { key: "discount", amount: "1.4000", negative: true },
      { key: "delivery", amount: "1.5000", negative: false },
    ]);
    expect(cart.address?.line1).toBe("Street 1");
  });

  it("no delivery row for pickup", () => {
    expect(totalsOf({ ...cart.quote, orderType: "pickup", discountTotal: "0" }).map((row) => row.key)).toEqual(["subtotal"]);
  });

  it("maps blocking issues to words, with the line's name, never the code", () => {
    const view = issueView(cart.quote.issues[0], cart.quote, money);

    expect(view).toMatchObject({ area: "line", lineId: "L2", textKey: "issue.DRC_ITEM_UNAVAILABLE", values: { name: "Soup" } });
    expect(issueView({ code: "DRC_ITEM_UNAVAILABLE", lineId: null, itemId: "nope", extra: {} }, cart.quote, money).textKey).toBe("issue.DRC_ITEM_UNAVAILABLE_any");
    expect(issueView({ code: "DRC_BELOW_MIN_ORDER", lineId: null, itemId: null, extra: { amount_missing: "2.5", min_order_amount: "10" } }, cart.quote, money)).toMatchObject({
      area: "cart",
      values: { missing: "JOD 2.500", minimum: "JOD 10.000" },
    });
    expect(issueView({ code: "DRC_ADDRESS_OUT_OF_ZONE", lineId: null, itemId: null, extra: {} }, cart.quote, money).area).toBe("address");
    expect(issueView({ code: "SOMETHING_NEW", lineId: null, itemId: null, extra: {} }, cart.quote, money).textKey).toBe("issue.general");
  });

  it("explains why a payment is off", () => {
    expect(paymentReasonKey("COD_CAP_EXCEEDED")).toBe("pay.codCap");
    expect(paymentReasonKey("COD_DISABLED")).toBe("pay.codOff");
    expect(paymentReasonKey(null)).toBe("pay.unavailable");
    expect(defaultMethod(cart.quote)).toBe("cod");
  });

  it("drops combo slot ids from added modifiers", () => {
    expect(lineModifiers([{ groupId: "g1", optionId: "o1" }, { groupId: "slot::item::g", optionId: "o2" }])).toEqual([{ group_id: "g1", option_id: "o1" }]);
  });

  it("says everything that still stops the order", () => {
    const base = { quote: cart.quote, orderType: "delivery" as const, hasAddress: true, isGuest: true, guestCheckout: true, guestName: "", guestPhone: "", allergenAckNeeded: true, allergenAck: false, method: "cod" as const };

    expect(checkoutBlockers(base)).toEqual(["block.issues", "block.contact", "block.allergens"]);
    expect(checkoutBlockers({ ...base, quote: { ...cart.quote, issues: [] }, guestName: "Ali", guestPhone: "0790000000", allergenAck: true })).toEqual([]);
    expect(checkoutBlockers({ ...base, quote: { ...cart.quote, issues: [] }, isGuest: true, guestCheckout: false, allergenAck: true })).toContain("block.signIn");
    expect(checkoutBlockers({ ...base, quote: { ...cart.quote, lines: [] } })).toEqual(["block.empty"]);
    expect(checkoutBlockers({ ...base, quote: { ...cart.quote, issues: [] }, isGuest: false, allergenAck: true, method: "online" })).toEqual(["block.payment"]);
    expect(allergenAckNeeded(false, cart.quote)).toBe(true);
    expect(allergenAckNeeded(false, { ...cart.quote, allergens: [] })).toBe(false);
  });
});

describe("checkout (§5)", () => {
  const storage = () => {
    const data: Record<string, string> = {};

    return { data, get: (key: string) => data[key] ?? null, set: (key: string, value: string | null) => (value === null ? delete data[key] : (data[key] = value)) };
  };

  it("makes valid idempotency keys", () => {
    expect(newIdempotencyKey(() => "123e4567-e89b-12d3-a456-426614174000")).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it("keeps one key across retries, a new one after the order or a cart change", () => {
    const store = storage();
    let n = 0;
    const keeper = createCheckoutKeeper(store, () => `key-000${(n += 1)}`);

    expect(keeper.key("cart-1")).toBe("key-0001");
    expect(keeper.key("cart-1")).toBe("key-0001");
    // survives a page reload (kept in storage)
    expect(createCheckoutKeeper(store, () => "other-key").key("cart-1")).toBe("key-0001");
    keeper.cartChanged();
    expect(keeper.key("cart-1")).toBe("key-0002");
    keeper.done();
    expect(store.data[CHECKOUT_KEY]).toBeUndefined();
    expect(keeper.key("cart-2")).toBe("key-0003");
  });

  it("builds the body: expected total read back, token only online, guest contact", () => {
    expect(checkoutBody({ method: "cod", paymentToken: "tok_success", key: "key-0001", quote: cart.quote, guest: { name: " Ali ", phone: "0790 000 000" }, allergenAck: true })).toEqual({
      payment_method: "cod",
      idempotency_key: "key-0001",
      expected_total: 14.1,
      guest: { name: "Ali", phone: "0790 000 000" },
      allergen_ack: true,
    });
    expect(checkoutBody({ method: "online", paymentToken: "tok_success", key: "key-0001", quote: cart.quote, guest: null, allergenAck: false })).toMatchObject({ payment_method: "online", payment_token: "tok_success" });
  });

  it("turns failures into the next step", () => {
    expect(checkoutOutcome({ response: { status: 409, data: { code: "DRC_PRICE_CHANGED", quote: { ...quoteDto, total: "15.0000" } } } })).toMatchObject({ kind: "price_changed", quote: { total: "15.0000" } });
    expect(checkoutOutcome({ response: { status: 422, data: { code: "DRC_CART_INVALID", issues: [{ code: "DRC_BELOW_MIN_ORDER" }] } } })).toMatchObject({ kind: "issues", issues: [{ code: "DRC_BELOW_MIN_ORDER" }] });
    expect(checkoutOutcome({ response: { status: 422, data: { code: "DRC_COD_CAP_EXCEEDED", max_amount: 50, total: 60 } } })).toEqual({ kind: "cod_cap", max: "50", total: "60" });
    expect(checkoutOutcome({ response: { status: 422, data: { code: "DRC_PAYMENT_DECLINED" } } }).kind).toBe("declined");
    expect(checkoutOutcome({ response: { status: 422, data: { code: "DRC_ALLERGEN_ACK_REQUIRED", allergens: ["nuts"] } } })).toEqual({ kind: "allergens", allergens: ["nuts"] });
    expect(checkoutOutcome({ response: { status: 403, data: { code: "DRC_LOGIN_REQUIRED" } } }).kind).toBe("sign_in");
    expect(checkoutOutcome({ isAxiosError: true, request: {} }).kind).toBe("network");
    expect(checkoutOutcome({ response: { status: 500, data: {} } })).toEqual({ kind: "message", code: null });
  });
});

describe("orders and tracking (§5–§6)", () => {
  it("reads an order, its steps and what may still be done", () => {
    const order = readOrder({ id: "o1", order_no: "W-101", status: "preparing", branch: { code: "AB01", name: "Abdoun" }, order_type: "delivery", total: "14.1000", delivery_address: { line1: "Street 1", city: "Amman" }, invoice: { invoice_no: "INV-1", url: "javascript:alert(1)" }, lines: [{ name: "Burger", quantity: 2, line_total: "11" }] });

    expect(order).toMatchObject({ orderNo: "W-101", status: "preparing", address: "Street 1، Amman", invoice: { number: "INV-1", url: null } });
    expect(orderStep("preparing")).toBe(2);
    expect(orderStep("awaiting_payment")).toBe(0);
    expect(canCancel("accepted")).toBe(true);
    expect(canCancel("preparing")).toBe(false);
    expect(isFinished("rejected")).toBe(true);
    expect(readOrder({ status: "weird" }).status).toBe("received");
  });

  it("polls at the server's pace, within limits", () => {
    expect(readTrack({ order_no: "W-1", status: "ready", poll_after_seconds: 15 }).pollAfterSeconds).toBe(15);
    expect(pollSeconds(1)).toBe(5);
    expect(pollSeconds(9999)).toBe(120);
    expect(pollSeconds(undefined)).toBe(15);
  });

  it("reads the reorder report", () => {
    const result = readReorder({ reorder_report: { added: ["I1"], skipped: [{ item_id: "I2", reason: "unavailable" }], price_changed: [{ item_id: "I1", name: "Burger", old_price: "5", new_price: "5.5" }] }, cart: { id: "c", quote: quoteDto } });

    expect(result.report).toEqual({ added: 1, skipped: [{ itemId: "I2", reason: "unavailable" }], priceChanged: [{ itemId: "I1", name: "Burger", oldPrice: "5", newPrice: "5.5" }] });
    expect(result.cart?.quote.total).toBe("14.1000");
  });
});

describe("/order with no branch", () => {
  it("the last branch if it still sells online, else the first; none → null", () => {
    const rows = [{ code: "A", name: "a" }, { code: "B", name: "b" }].map((row) => ({ ...row, address: null, distanceM: null, latitude: null, longitude: null }));

    expect(entryBranch(rows, "B")).toBe("B");
    expect(entryBranch(rows, "GONE")).toBe("A");
    expect(entryBranch(rows, null)).toBe("A");
    expect(entryBranch([], "B")).toBeNull();
  });
});

describe("the checkout, step by step", () => {
  it("only the steps this guest needs, in order", () => {
    // delivery: the address picks the branch, never asked
    expect(checkoutSteps({ branchCount: 3, typeCount: 2, orderType: "delivery", isGuest: true })).toEqual(["type", "address", "contact", "review"]);
    // pickup from one of several: the branch, nearest first
    expect(checkoutSteps({ branchCount: 3, typeCount: 2, orderType: "pickup", isGuest: true })).toEqual(["type", "branch", "contact", "review"]);
    expect(checkoutSteps({ branchCount: 1, typeCount: 2, orderType: "pickup", isGuest: true })).toEqual(["type", "contact", "review"]);
    expect(checkoutSteps({ branchCount: 1, typeCount: 1, orderType: "pickup", isGuest: false })).toEqual(["review"]);
    expect(checkoutSteps({ branchCount: 2, typeCount: 1, orderType: "delivery", isGuest: false })).toEqual(["address", "review"]);
  });

  it("the step asked for; one that dropped out → the next still there; none → the first", () => {
    const steps = ["type", "address", "review"] as const;

    expect(currentStep(steps, "address")).toBe("address");
    expect(currentStep(steps, "contact")).toBe("review");
    expect(currentStep(["type", "contact", "review"], "address")).toBe("contact");
    expect(currentStep(["type", "address", "review"], "branch")).toBe("address");
    expect(currentStep(steps, null)).toBe("type");
    expect(currentStep(steps, "nonsense")).toBe("type");
  });

  it("how long: the delivery zone's time as set, the branch's ready time for pickup", () => {
    // the zone's delivery time as set (40), never the preparation added on top
    expect(readyMinutes({ orderType: "delivery", prepMinutes: 30, deliveryMinutes: 40, scheduled: false })).toBe(40);
    expect(readyMinutes({ orderType: "pickup", prepMinutes: 30, deliveryMinutes: 40, scheduled: false })).toBe(30);
    expect(readyMinutes({ orderType: "delivery", prepMinutes: 30, deliveryMinutes: null, scheduled: false })).toBeNull();
    expect(readyMinutes({ orderType: "pickup", prepMinutes: 0, deliveryMinutes: null, scheduled: false })).toBeNull();
    expect(readyMinutes({ orderType: "pickup", prepMinutes: 20, deliveryMinutes: null, scheduled: true })).toBeNull();
  });
});
