import {
  menuGet,
  useMenuQuery,
  type Names,
} from "../menu-common";

/*
 * ==========================================
 * MISSING PRICES (Menu v2.0 §1.4)
 * ==========================================
 *
 * GET /menu/missing-prices — active items and
 * combos with a fixed price that have no price
 * in a currency a branch uses. Each opens on its
 * prices tab.
 */
export interface MissingPriceRow {
  id: string;
  name?: string;
  names?: Names;
  missing_currencies: string[];
}

export interface MissingPricesReply {
  base_currency: string;
  currencies: string[];
  items: MissingPriceRow[];
  combos: MissingPriceRow[];
}

export type MissingKind = "item" | "combo";

export interface MissingLine {
  kind: MissingKind;
  id: string;
  name: string;
  missing: string[];
  link: string;
}

export function pricesLink(kind: MissingKind, id: string): string {
  return `${kind === "item" ? "/menu/items" : "/menu/combos"}/${id}?tab=prices`;
}

/*
 * The currencies a row can be missing: all the
 * branches use except the restaurant's own.
 */
export function otherCurrencies(reply: Pick<MissingPricesReply, "base_currency" | "currencies">): string[] {
  return reply.currencies.filter((code) => code !== reply.base_currency);
}

/*
 * Items then combos, by name; `currency` keeps
 * only rows missing it, `search` matches the
 * shown name.
 */
export function missingLines(reply: MissingPricesReply, options: { currency?: string | null; search?: string; name: (row: MissingPriceRow) => string }): MissingLine[] {
  const text = (options.search ?? "").trim().toLowerCase();
  const build = (kind: MissingKind, rows: readonly MissingPriceRow[]) =>
    rows
      .map((row) => ({ kind, id: row.id, name: options.name(row), missing: [...row.missing_currencies].sort(), link: pricesLink(kind, row.id) }))
      .filter((line) => line.missing.length > 0)
      .filter((line) => !options.currency || line.missing.includes(options.currency))
      .filter((line) => !text || line.name.toLowerCase().includes(text))
      .sort((a, b) => a.name.localeCompare(b.name));

  return [...build("item", reply.items), ...build("combo", reply.combos)];
}

export function useMissingPrices() {
  return useMenuQuery(["missing-prices"], () => menuGet<MissingPricesReply>("/menu/missing-prices"));
}
