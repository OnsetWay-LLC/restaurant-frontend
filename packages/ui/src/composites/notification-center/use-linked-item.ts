import {
  useCallback,
  useRef,
} from "react";

/*
 * The row a notification pointed to (?open=<id>)
 * on a list without a detail panel: scrolled to
 * the middle once and softly highlighted, so
 * the eye lands on it.
 */
export const LINKED_ITEM_CLASS =
  "bg-brand-soft/40 ring-2 ring-inset ring-brand-primary/40 transition-colors";

export function useLinkedItem(active: boolean): {
  ref: (node: HTMLElement | null) => void;
  className: string;
} {
  const shown =
    useRef(false);

  const ref = useCallback(
    (node: HTMLElement | null) => {
      if (!node || !active || shown.current) return;

      shown.current = true;
      node.scrollIntoView?.({ block: "center", behavior: "smooth" });
    },
    [active],
  );

  return {
    ref,
    className: active ? LINKED_ITEM_CLASS : "",
  };
}
