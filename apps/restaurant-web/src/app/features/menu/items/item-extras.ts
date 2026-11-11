import {
  SALES_CHANNELS,
} from "@onsetway/menu-renderer";

import {
  menuGet,
  menuSend,
  useMenuMutation,
  useMenuQuery,
  type Names,
} from "../menu-common";

/*
 * ==========================================
 * AFTER AN ITEM EXISTS (MNU v1.1 §5–§8, v2.0)
 * ==========================================
 *
 * Prices per channel and per branch, tax per
 * channel, whether a branch is selling it now,
 * pausing it (86), and add-on options turned off
 * in one branch.
 */
export type SalesChannel = (typeof SALES_CHANNELS)[number];

export type PriceSource = "branch_override" | "channel" | "base" | "currency" | "open_price" | "missing";

export interface ChannelPrice {
  channel: SalesChannel;
  price: string | null;
  effective_price: string | null;
}

export interface BranchPrice {
  item_id: string;
  branch_id: string;
  branch_name: string;
  channel: SalesChannel;
  price: string;
  currency_code?: string;
  updated_at: string;
}

export interface ItemPrices {
  item_id: string;
  is_open_price: boolean;
  base_price: string;
  base_currency?: string;
  channels: ChannelPrice[];
  branch_overrides: BranchPrice[];
  missing_currencies?: string[];
}

export interface ItemTaxGroups {
  item_id: string;
  default_tax_group_code: string | null;
  channels: { channel: SalesChannel; tax_group_code: string | null; effective_tax_group_code: string | null }[];
}

export type UnavailableReason = "item_not_active" | "other_branch" | "suspended" | "outside_schedule" | "modifier_unavailable" | "price_missing";

export interface Suspension {
  id: string;
  item_id: string;
  branch_id: string;
  reason: string | null;
  started_at: string;
  auto_reset_at: string | null;
  ended_at?: string | null;
  end_reason?: string | null;
  source?: "manual" | "auto";
  auto_missing?: { inventory_item_id: string; item_name: string }[] | null;
  item_name?: string;
  item_names?: Names;
  branch_name?: string;
}

export interface ItemAvailability {
  item_id: string;
  branch_id: string;
  available: boolean;
  reason: UnavailableReason | null;
  local_time: string;
  local_day_of_week: number;
  suspension: Suspension | null;
  today_windows: { start_time: string; end_time: string; crosses_midnight: boolean }[];
}

const AMOUNT = /^\d+([.,]\d{1,4})?$/;

export function priceProblem(value: string): string | null {
  const text = value.trim();

  return AMOUNT.test(text) && Number(text.replace(",", ".")) > 0 ? null : "items.errors.price";
}

export function toAmount(value: string): number {
  return Number(value.trim().replace(",", "."));
}

/*
 * A date-time picked on screen (local), for the
 * server: it must be in the future.
 */
export function futureIso(local: string, now = new Date()): string | null {
  if (!local) return null;

  const at = new Date(local);

  return Number.isNaN(at.getTime()) || at <= now ? null : at.toISOString();
}

/*
 * Every channel in the contract's order, filled
 * from the reply (a channel it leaves out has no
 * price of its own).
 */
export function channelRows(prices: ItemPrices | undefined): ChannelPrice[] {
  return SALES_CHANNELS.map((channel) => prices?.channels.find((row) => row.channel === channel) ?? { channel, price: null, effective_price: prices?.base_price ?? null });
}

/*
 * Combos answer the same prices and tax
 * endpoints (v2.0 §2.11): `base` picks which.
 */
export type MenuOwner = "/menu/items" | "/menu/combos";

const path = (id: string, base: MenuOwner = "/menu/items") => `${base}/${id}`;

// ---------- prices (§6) ----------
export function useItemPrices(id: string, base: MenuOwner = "/menu/items") {
  return useMenuQuery(["item-prices", base, id], () => menuGet<ItemPrices>(`${path(id, base)}/prices`));
}

export function useChannelPrice() {
  return useMenuMutation(({ id, channel, price, base }: { id: string; channel: SalesChannel; price: number | null; base?: MenuOwner }) =>
    price === null ? menuSend<ItemPrices>("delete", `${path(id, base)}/prices/${channel}`) : menuSend<ItemPrices>("put", `${path(id, base)}/prices/${channel}`, { price }),
  );
}

export function useBranchPrice() {
  return useMenuMutation(({ id, branchId, channel, price, base }: { id: string; branchId: string; channel: SalesChannel; price: number | null; base?: MenuOwner }) =>
    price === null ? menuSend<ItemPrices>("delete", `${path(id, base)}/branch-prices/${branchId}/${channel}`) : menuSend<ItemPrices>("put", `${path(id, base)}/branch-prices/${branchId}`, { channel, price }),
  );
}

// ---------- tax per channel (§7) ----------
export function useItemTax(id: string, base: MenuOwner = "/menu/items") {
  return useMenuQuery(["item-tax", base, id], () => menuGet<ItemTaxGroups>(`${path(id, base)}/tax-groups`));
}

export function useChannelTax() {
  return useMenuMutation(({ id, channel, code, base }: { id: string; channel: SalesChannel; code: string | null; base?: MenuOwner }) =>
    code === null ? menuSend<ItemTaxGroups>("delete", `${path(id, base)}/tax-groups/${channel}`) : menuSend<ItemTaxGroups>("put", `${path(id, base)}/tax-groups/${channel}`, { tax_group_code: code }),
  );
}

// ---------- availability and 86 (§8) ----------
export function useItemAvailability(id: string, branchId: string) {
  return useMenuQuery(["item-availability", id, branchId], () => menuGet<ItemAvailability>(`${path(id)}/availability`, { branch_id: branchId }), Boolean(branchId));
}

export function useSuspend() {
  return useMenuMutation(({ id, branchId, reason, autoResetAt }: { id: string; branchId: string; reason: string; autoResetAt: string | null }) =>
    menuSend<Suspension>("post", `${path(id)}/86`, { branch_id: branchId, ...(reason.trim() ? { reason: reason.trim() } : {}), ...(autoResetAt ? { auto_reset_at: autoResetAt } : {}) }),
  );
}

export function useResume() {
  return useMenuMutation(({ id, recordId }: { id: string; recordId: string }) => menuSend<Suspension>("post", `${path(id)}/86/${recordId}/reset`));
}

export function useSuspensions(params: { branch_id?: string; item_id?: string; include_ended?: boolean }) {
  return useMenuQuery(["suspensions", params], () => menuGet<Suspension[]>("/menu/86", params));
}

// ---------- an add-on option off in one branch (§5) ----------
export function useOptionOverride() {
  return useMenuMutation(({ optionId, branchId, off, reason, expiresAt }: { optionId: string; branchId: string; off: boolean; reason?: string; expiresAt?: string | null }) =>
    off
      ? menuSend("post", `/menu/modifier-options/${optionId}/branch-overrides`, { branch_id: branchId, ...(reason?.trim() ? { reason: reason.trim() } : {}), ...(expiresAt ? { expires_at: expiresAt } : {}) })
      : menuSend("delete", `/menu/modifier-options/${optionId}/branch-overrides/${branchId}`),
  );
}
