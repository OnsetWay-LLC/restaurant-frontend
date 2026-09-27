import {
  useCallback,
  useState,
} from "react";

/*
 * ==========================================
 * FOLDED SIDEBAR SECTIONS
 * ==========================================
 *
 * Which sections the user folded, remembered
 * in this browser. Storage failures are
 * ignored (everything simply stays open).
 */
const STORAGE_KEY =
  "onsetway:restaurant:sidebar-folded";

function readFolded(): string[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "[]",
    );

    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

export function useFoldedSections() {
  const [folded, setFolded] = useState<string[]>(readFolded);

  const update = useCallback((change: (current: string[]) => string[]) => {
    setFolded((current) => {
      const next = change(current);

      if (next === current) {
        return current;
      }

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /*
         * Not remembered — still works now.
         */
      }

      return next;
    });
  }, []);

  const toggle = useCallback(
    (sectionKey: string) =>
      update((current) =>
        current.includes(sectionKey)
          ? current.filter((key) => key !== sectionKey)
          : [...current, sectionKey],
      ),
    [update],
  );

  /*
   * Re-open a section (e.g. the user just
   * navigated to a page inside it).
   */
  const unfold = useCallback(
    (sectionKey: string) =>
      update((current) =>
        current.includes(sectionKey)
          ? current.filter((key) => key !== sectionKey)
          : current,
      ),
    [update],
  );

  return {
    isFolded: (sectionKey: string) => folded.includes(sectionKey),
    toggle,
    unfold,
  };
}
