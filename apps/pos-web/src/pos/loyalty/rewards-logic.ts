/*
 * ==========================================
 * POS — LOYALTY REWARDS (LOY v1.0 §2, §3)
 * ==========================================
 *
 * GET /customers/:id/loyalty/rewards lists what
 * the customer can afford here; redeeming one
 * (POST /loyalty/rewards/:id/actions/redeem)
 * spends the points and answers with the
 * reward — the POS applies it: a free item
 * (added, then made free) or a discount.
 */
export type RewardType = "menu_item" | "discount_amount" | "discount_percent";

export const REWARD_TYPES: readonly RewardType[] = ["menu_item", "discount_amount", "discount_percent"];

export interface PosReward {
  id: string;
  name: string;
  description: string | null;
  points_cost: number;
  reward_type: RewardType;
  menu_item_id: string | null;
  menu_item_name: string | null;
  discount_value: string | null;
}

type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : typeof value === "number" && Number.isFinite(value) ? String(value) : null);

const whole = (value: unknown): number => {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;

  return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
};

export function toReward(raw: unknown): PosReward | null {
  const row = box(raw);
  const id = text(row.id ?? row.reward_id);
  const type = text(row.reward_type) as RewardType | null;

  if (!id || !type || !REWARD_TYPES.includes(type)) return null;

  return {
    id,
    name: text(row.name) ?? text(row.reward_name) ?? "",
    description: text(row.description),
    points_cost: whole(row.points_cost),
    reward_type: type,
    menu_item_id: text(row.menu_item_id),
    menu_item_name: text(row.menu_item_name),
    discount_value: text(row.discount_value),
  };
}

/*
 * A bare list, or { items } / { data }.
 */
export function toRewards(raw: unknown): PosReward[] {
  const outer = box(raw);
  const list = Array.isArray(raw) ? raw : Array.isArray(outer.items) ? outer.items : Array.isArray(outer.data) ? outer.data : [];

  return list.map(toReward).filter((row): row is PosReward => row !== null);
}

/*
 * Cheapest first; a reward the customer can't
 * pay for (the list is "what they can buy",
 * but the balance may have moved) is kept out.
 */
export function affordable(rewards: readonly PosReward[], balance: number | null): PosReward[] {
  return [...rewards].filter((row) => balance === null || row.points_cost <= balance).sort((a, b) => a.points_cost - b.points_cost || a.name.localeCompare(b.name));
}

export type RewardApplication =
  | { kind: "item"; itemId: string }
  | { kind: "discount"; discountKind: "amount" | "percent"; value: string }
  | null;

/*
 * What to put on the order. The redeem answer
 * wins (it may sit under `reward`); the picked
 * row fills what the answer leaves out.
 */
export function rewardApplication(answer: unknown, picked: PosReward): RewardApplication {
  const outer = box(answer);
  const inner = box(outer.reward);
  const pick = (key: keyof PosReward) => text(inner[key]) ?? text(outer[key]) ?? text(picked[key]);
  const type = (pick("reward_type") as RewardType | null) ?? picked.reward_type;

  if (type === "menu_item") {
    const itemId = pick("menu_item_id");

    return itemId ? { kind: "item", itemId } : null;
  }

  const value = pick("discount_value");

  if (!value || !(Number(value) > 0)) return null;

  return { kind: "discount", discountKind: type === "discount_percent" ? "percent" : "amount", value };
}

/*
 * The line the add created: active, this item,
 * not on the order before.
 */
export function addedLineId(before: readonly { id: string }[], after: readonly { id: string; item_id: string; status: string }[], itemId: string): string | null {
  const known = new Set(before.map((line) => line.id));
  const fresh = after.filter((line) => line.status === "active" && line.item_id === itemId && !known.has(line.id));

  return fresh.length ? (fresh[fresh.length - 1]?.id ?? null) : null;
}

export function redeemBody(input: { customerId: string; branchId: string; orderId?: string | null; pin: string; phoneLast4: string }) {
  const pin = input.pin.trim();
  const last4 = input.phoneLast4.trim();

  return {
    customer_id: input.customerId,
    branch_id: input.branchId,
    ...(input.orderId ? { order_id: input.orderId } : {}),
    ...(pin ? { pin } : {}),
    ...(last4 ? { phone_last4: last4 } : {}),
  };
}
