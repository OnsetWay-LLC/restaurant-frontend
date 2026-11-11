import {
  toApiError,
} from "@onsetway/api-client";

import {
  menuGet,
  type Names,
} from "./menu-common";

/*
 * ==========================================
 * FIND BY BARCODE (Menu v2.0 §2.11)
 * ==========================================
 *
 * GET /menu/lookup?barcode= → { type, item,
 * combo } (one of them null). Barcodes are
 * unique across items and combos.
 */
export interface LookupTarget {
  id: string;
  name?: string;
  names?: Names;
}

export interface LookupReply {
  type: "item" | "combo";
  item: LookupTarget | null;
  combo: LookupTarget | null;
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
 * Null when no item or combo has it (404).
 */
export async function lookupBarcode(barcode: string): Promise<LookupReply | null> {
  try {
    return await menuGet<LookupReply>("/menu/lookup", { barcode });
  } catch (error) {
    if (toApiError(error).status === 404) return null;

    throw error;
  }
}
