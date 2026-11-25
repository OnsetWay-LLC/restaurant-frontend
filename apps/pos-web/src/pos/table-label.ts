type Translate = (key: string, options?: Record<string, unknown>) => string;

/** The word for "table" in the 9 app languages (ar, en/fr, de, es/pt, it, tr, zh). */
const TABLE_WORDS = ["طاولة", "table", "tisch", "mesa", "tavolo", "masa", "桌"];

/** A table whose name already reads as words ("طاولة 8", "Terrace 2") is shown as is. */
export function isNamedTable(name: string): boolean {
  const clean = name.trim().toLocaleLowerCase();
  return /\s/.test(clean) || TABLE_WORDS.some((word) => clean.includes(word));
}

/**
 * Shows a table without saying "table" twice: "8" → «طاولة 8», «طاولة 8» stays «طاولة 8».
 * `key` is the translation with `{{code}}` that adds the word for table.
 */
export function tableLabel(name: string, t: Translate, key = "table"): string {
  const clean = name.trim();
  return isNamedTable(clean) ? clean : t(key, { code: clean });
}
