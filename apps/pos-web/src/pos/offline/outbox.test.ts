import { describe, expect, it } from "vitest";

import { backoffMs, discardChain, enqueue, failItem, hasUnmappedLocal, mappingsFrom, nextPending, retryChain, rewriteItem, type OutboxItem } from "./outbox";

const base = (id: string, chain: string, path: string, body?: unknown): Omit<OutboxItem, "seq" | "status" | "createdAt"> => ({ id, method: "post", path, body, key: `k-${id}`, chain, label: { key: "x" } });

describe("outbox", () => {
  it("queues in order", () => {
    let queue = enqueue([], base("1", "local-o1", "/pos/orders"), 1);
    queue = enqueue(queue, base("2", "local-o1", "/pos/orders/local-o1/lines"), 2);

    expect(queue.map((row) => row.seq)).toEqual([1, 2]);
    expect(nextPending(queue)?.id).toBe("1");
  });

  it("rewrites local ids in path and body", () => {
    const [item] = enqueue([], base("2", "local-o1", "/pos/orders/local-o1/lines/local-line-9", { order: "local-o1", n: 1 }));
    const map = { "local-o1": "srv-1", "local-line-9": "srv-l" };
    const ready = rewriteItem(item, map);

    expect(ready.path).toBe("/pos/orders/srv-1/lines/srv-l");
    expect(ready.body).toEqual({ order: "srv-1", n: 1 });
    expect(ready.chain).toBe("srv-1");
    expect(hasUnmappedLocal(item, map)).toBe(false);
    expect(hasUnmappedLocal(item, {})).toBe(true);
  });

  it("maps created order and line ids from replies", () => {
    const order: OutboxItem = { ...base("1", "local-o1", "/pos/orders"), creates: { kind: "order", localId: "local-o1" }, seq: 1, status: "pending", createdAt: 0 };
    const line: OutboxItem = { ...base("2", "local-o1", "/x"), creates: { kind: "line", localId: "local-line-1", itemId: "item-a" }, seq: 2, status: "pending", createdAt: 0 };

    expect(mappingsFrom(order, { id: "srv-1" })).toEqual({ "local-o1": "srv-1" });
    expect(
      mappingsFrom(line, {
        lines: [
          { id: "l1", item_id: "item-a", line_no: 1, status: "active" },
          { id: "l2", item_id: "item-b", line_no: 2, status: "active" },
          { id: "l3", item_id: "item-a", line_no: 3, status: "active" },
        ],
      }),
    ).toEqual({ "local-line-1": "l3" });
  });

  it("a refused call blocks the rest of its order only", () => {
    let queue = enqueue([], base("1", "o1", "/a"));
    queue = enqueue(queue, base("2", "o1", "/b"));
    queue = enqueue(queue, base("3", "o2", "/c"));
    queue = failItem(queue, "1", "nope");

    expect(queue.map((row) => row.status)).toEqual(["failed", "blocked", "pending"]);
    expect(nextPending(queue)?.id).toBe("3");
    expect(retryChain(queue, "1").map((row) => row.status)).toEqual(["pending", "pending", "pending"]);
    expect(discardChain(queue, "1").map((row) => row.id)).toEqual(["3"]);
  });

  it("backs off up to two minutes", () => {
    expect(backoffMs(0)).toBe(10_000);
    expect(backoffMs(1)).toBe(20_000);
    expect(backoffMs(10)).toBe(120_000);
  });

  it("a queued duplicate maps to the line the server names", () => {
    const item = { id: "q", seq: 1, method: "post", path: "/x", key: "k", chain: "o", creates: { kind: "line", localId: "local-line-1", itemId: "i" }, label: { key: "x" }, status: "pending", createdAt: 0 } as OutboxItem;
    const reply = {
      duplicate: { new_line_id: "srv-7" },
      lines: [
        { id: "srv-9", item_id: "i", line_no: 9, status: "active" },
        { id: "srv-7", item_id: "i", line_no: 7, status: "active" },
      ],
    };

    expect(mappingsFrom(item, reply)).toEqual({ "local-line-1": "srv-7" });
  });
});
