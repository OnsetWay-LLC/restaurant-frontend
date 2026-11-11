import {
  useEffect,
  useRef,
} from "react";

import type {
  ReactNode,
} from "react";

/*
 * ==========================================
 * BOTTOM SHEET (inside the menu's frame)
 * ==========================================
 *
 * Positioned in the menu's own box, not the
 * window, so it works the same in the owner's
 * phone preview and on a guest's phone.
 * Escape and the backdrop close it; focus
 * moves in and returns.
 */
export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  footer?: ReactNode;

  /*
   * Full height (checkout) vs. as tall as the
   * content (item, cart).
   */
  tall?: boolean;
}

export function BottomSheet({ open, onClose, label, children, footer, tall = false }: BottomSheetProps) {
  const panel = useRef<HTMLDivElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    returnTo.current = document.activeElement;
    panel.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
      (returnTo.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    // Phone: a sheet from the bottom. Wide screens: a dialog in the middle.
    <div className="absolute inset-0 z-40 flex flex-col justify-end @3xl:items-center @3xl:justify-center @3xl:p-6">
      <button type="button" aria-label={label} tabIndex={-1} onClick={onClose} className="mr-fade absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`mr-sheet-in relative flex flex-col overflow-hidden rounded-t-[1.75rem] bg-(--mr-bg) shadow-[0_-12px_40px_rgba(0,0,0,0.25)] outline-none @3xl:w-full @3xl:max-w-xl @3xl:rounded-[1.75rem] ${tall ? "h-[92%] @3xl:h-[88%]" : "max-h-[90%]"}`}
      >
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-(--mr-border) @3xl:hidden" />
        <div className="mr-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="shrink-0 border-t border-(--mr-border) bg-(--mr-bg) p-4">{footer}</div>}
      </div>
    </div>
  );
}
