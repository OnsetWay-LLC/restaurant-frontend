/*
 * Random tail for hidden technical codes
 * (role / branch). No look-alike characters
 * (0/O, 1/I).
 */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));

  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

/*
 * A hidden code made from a name (units,
 * unit categories…):
 *
 *   "25 Kg Bag"  → 25_KG_BAG
 *   "كيس"        → UNIT_7K2M9Q (random)
 *   attempt > 0  → 25_KG_BAG_4F7K (taken)
 */
export function codeFromName(
  name: string,
  {
    prefix,
    attempt = 0,
    max = 30,
  }: {
    prefix: string;
    attempt?: number;
    max?: number;
  },
): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, max)
    .replace(/_+$/g, "");

  if (base.length < 2) {
    return `${prefix}_${randomCode(6)}`;
  }

  return attempt === 0 ? base : `${base.slice(0, max - 5).replace(/_+$/g, "")}_${randomCode(4)}`;
}
