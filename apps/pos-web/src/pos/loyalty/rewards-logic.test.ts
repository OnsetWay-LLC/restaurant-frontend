import { describe, expect, it } from "vitest";

import { addedLineId, affordable, redeemBody, rewardApplication, toReward, toRewards, type PosReward } from "./rewards-logic";

const item: PosReward = { id: "r1", name: "Free coffee", description: null, points_cost: 300, reward_type: "menu_item", menu_item_id: "m1", menu_item_name: "Coffee", discount_value: null };
const off: PosReward = { id: "r2", name: "5 off", description: null, points_cost: 500, reward_type: "discount_amount", menu_item_id: null, menu_item_name: null, discount_value: "5.0000" };

describe("pos loyalty rewards", () => {
  it("reads rewards from a list or a page and drops broken rows", () => {
    expect(toRewards([{ id: "a", name: "A", points_cost: "200", reward_type: "discount_percent", discount_value: "10" }, { id: "b", reward_type: "nope" }])).toHaveLength(1);
    expect(toRewards({ items: [{ id: "a", name: "A", points_cost: 1, reward_type: "menu_item", menu_item_id: "m" }] })[0]?.menu_item_id).toBe("m");
    expect(toRewards(null)).toEqual([]);
    expect(toReward({ id: "x", reward_type: "menu_item", points_cost: -4 })?.points_cost).toBe(0);
  });

  it("keeps what the balance can pay for, cheapest first", () => {
    expect(affordable([off, item], 400).map((row) => row.id)).toEqual(["r1"]);
    expect(affordable([off, item], null).map((row) => row.id)).toEqual(["r1", "r2"]);
  });

  it("turns the redeem answer into what goes on the order", () => {
    expect(rewardApplication({ reward: { reward_type: "menu_item", menu_item_id: "m9" } }, item)).toEqual({ kind: "item", itemId: "m9" });
    expect(rewardApplication({}, item)).toEqual({ kind: "item", itemId: "m1" });
    expect(rewardApplication({ discount_value: "7.5" }, off)).toEqual({ kind: "discount", discountKind: "amount", value: "7.5" });
    expect(rewardApplication({ reward: { reward_type: "discount_percent", discount_value: "10" } }, off)).toEqual({ kind: "discount", discountKind: "percent", value: "10" });
    expect(rewardApplication({}, { ...off, discount_value: "0" })).toBeNull();
    expect(rewardApplication({}, { ...item, menu_item_id: null })).toBeNull();
  });

  it("finds the line the add created", () => {
    const before = [{ id: "l1" }];
    const after = [
      { id: "l1", item_id: "m1", status: "active" },
      { id: "l2", item_id: "m1", status: "active" },
      { id: "l3", item_id: "m2", status: "active" },
    ];

    expect(addedLineId(before, after, "m1")).toBe("l2");
    expect(addedLineId(after, after, "m1")).toBeNull();
  });

  it("sends identity only when typed", () => {
    expect(redeemBody({ customerId: "c", branchId: "b", orderId: "o", pin: " ", phoneLast4: "" })).toEqual({ customer_id: "c", branch_id: "b", order_id: "o" });
    expect(redeemBody({ customerId: "c", branchId: "b", pin: "1234", phoneLast4: "5678" })).toEqual({ customer_id: "c", branch_id: "b", pin: "1234", phone_last4: "5678" });
  });
});
