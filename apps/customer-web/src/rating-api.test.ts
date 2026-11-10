import { describe, expect, it } from "vitest";

import { draftProblems, ratingBody, readForm, type RatingDraft } from "./rating-api";

const empty: RatingDraft = { overall: 0, axes: {}, comment: "", name: "", phone: "", email: "", items: {}, itemComments: {} };

describe("guest rating (N4 RTG §2.1)", () => {
  it("reads the form", () => {
    const form = readForm({ order_no: "A-12", waiter_visible: false, items: [{ item_id: "i1", name: "Burger", quantity: 2 }, { item_id: "", name: "x" }], comment_max: 1000 });

    expect(form.orderNo).toBe("A-12");
    expect(form.waiterVisible).toBe(false);
    expect(form.items).toEqual([{ id: "i1", name: "Burger", quantity: 2 }]);
  });

  it("needs the overall stars and checks contact details", () => {
    expect(draftProblems(empty, { commentMax: 1000 })).toEqual(["overall"]);
    expect(draftProblems({ ...empty, overall: 4, phone: "07x", email: "nope" }, { commentMax: 1000 })).toEqual(["phone", "email"]);
    expect(draftProblems({ ...empty, overall: 4, phone: "+962 79 123 4567" }, { commentMax: 1000 })).toEqual([]);
  });

  it("sends only what was filled in; no waiter when hidden", () => {
    const body = ratingBody({ ...empty, overall: 5, axes: { food: 4, waiter: 2 }, comment: " Great ", phone: "+962 79-123-4567", items: { i1: 3, i2: 0 }, itemComments: { i1: " salty " } }, { waiterVisible: false });

    expect(body).toEqual({ overall: 5, food: 4, comment: "Great", customer_phone: "+962791234567", items: [{ item_id: "i1", rating: 3, comment: "salty" }] });
    expect(ratingBody({ ...empty, overall: 3, axes: { waiter: 2 } }, { waiterVisible: true })).toEqual({ overall: 3, waiter: 2 });
  });
});
