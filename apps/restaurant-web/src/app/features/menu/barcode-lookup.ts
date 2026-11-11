import {
  toApiError,
} from "@onsetway/api-client";

import {
  menuGet,
  type Names,
} from "./menu-common";

/*
 * ==========================================
 * FIND BY BARCODE (Menu v2.0 §2.11 + X4 §1)
 * ==========================================
 *
 * GET /menu/lookup?barcode=&branch_id=&channel=
 * → { type, item, combo, scan } (item or combo
 * null). Barcodes are unique across items and
 * combos. `scan` is the cashier's view of what
 * was scanned: without a branch it has no
 * channels and no availability; without a
 * channel it lists every channel it sells on.
 */
export interface LookupTarget {
  id: string;
  name?: string;
  names?: Names;
}

export type TaxTreatment = "standard" | "zero_rated" | "exempt";

export interface ScanChannel {
  channel: string;
  price: string | null;
  price_source: string | null;
  currency_code: string | null;
  tax_group_code: string | null;
  tax_treatment?: TaxTreatment | null;
  tax_rate_percent?: string | null;
}

export interface ScanAvailability {
  available: boolean;
  reason: string | null;
  suspension?: unknown;
}

export interface ScanResult {
  kind: "item" | "combo";
  id: string;
  sku?: string | null;
  name?: string | null;
  names?: Names | null;
  category?: { id: string; name?: string | null; names?: Names | null } | null;
  image_url?: string | null;
  allergens?: string[] | null;
  status?: string | null;
  base_price?: string | null;
  is_open_price?: boolean;
  branch_id?: string | null;
  branch_currency?: string | null;
  channels?: ScanChannel[] | null;
  availability?: ScanAvailability | null;
  is_86?: boolean;
  modifier_group_count?: number | null;
}

export interface LookupReply {
  type: "item" | "combo";
  item: LookupTarget | null;
  combo: LookupTarget | null;
  scan?: ScanResult | null;
}

/*
 * The price sources and tax treatments this
 * screen has words for; anything else shows
 * nothing rather than a raw code.
 */
export const PRICE_SOURCES = ["branch", "channel", "base", "open_price", "currency"] as const;
export const TAX_TREATMENTS = ["standard", "zero_rated", "exempt"] as const;

export function knownPriceSource(source: string | null | undefined): (typeof PRICE_SOURCES)[number] | null {
  return (PRICE_SOURCES as readonly string[]).includes(source ?? "") ? (source as (typeof PRICE_SOURCES)[number]) : null;
}

export function knownTaxTreatment(value: string | null | undefined): TaxTreatment | null {
  return (TAX_TREATMENTS as readonly string[]).includes(value ?? "") ? (value as TaxTreatment) : null;
}

/*
 * "16.0000" → "16", "7.5000" → "7.5"; null when
 * no rate is in force.
 */
export function taxRateText(percent: string | null | undefined): string | null {
  if (percent === null || percent === undefined || percent.trim() === "") return null;

  const value = Number(percent);

  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : null;
}

/*
 * The header's branch only when exactly one is
 * picked ("all branches" and none send nothing).
 */
export function scanBranch(selectedBranchId: string | null, allBranches: string): string | undefined {
  return selectedBranchId && selectedBranchId !== allBranches ? selectedBranchId : undefined;
}

export function lookupParams(barcode: string, branchId?: string, channel?: string): Record<string, string> {
  const params: Record<string, string> = { barcode };

  if (branchId) params.branch_id = branchId;
  if (branchId && channel) params.channel = channel;

  return params;
}

export const BARCODE_MAX = 60;

export function cleanBarcode(text: string): string {
  return text.trim().slice(0, BARCODE_MAX);
}

/*
 * The page that opens for a found barcode, or
 * null when the reply names nothing.
 */
export function lookupPath(reply: LookupReply | null): string | null {
  if (!reply) return null;
  if (reply.type === "combo") return reply.combo?.id ? `/menu/combos/${reply.combo.id}` : null;

  return reply.item?.id ? `/menu/items/${reply.item.id}` : null;
}

/*
 * Null when no item or combo has it (404
 * BARCODE_NOT_FOUND). A missing branch (404
 * BRANCH_NOT_FOUND) or a bad channel is an
 * error for the caller to show.
 */
export function isBarcodeMissing(error: unknown): boolean {
  const apiError = toApiError(error);

  return apiError.status === 404 && (!apiError.code || apiError.code === "BARCODE_NOT_FOUND");
}

export async function lookupBarcode(barcode: string, branchId?: string, channel?: string): Promise<LookupReply | null> {
  try {
    return await menuGet<LookupReply>("/menu/lookup", lookupParams(barcode, branchId, channel));
  } catch (error) {
    if (isBarcodeMissing(error)) return null;

    throw error;
  }
}
