/*
 * The look of a value that comes from the
 * server (a status, a type…). A value the
 * screen doesn't know yet — the Backend added
 * one — gets the fallback instead of breaking
 * the whole page.
 */
export function styleOf<V>(map: Readonly<Record<string, V>>, key: string | null | undefined, fallback: V): V {
  return (key != null && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined) ?? fallback;
}

/*
 * Is this value one the screen knows?
 */
export function isKnown(map: Readonly<Record<string, unknown>>, key: string | null | undefined): boolean {
  return key != null && Object.prototype.hasOwnProperty.call(map, key);
}
