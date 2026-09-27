import {
  ChevronDown,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * NAV SECTION HEADER
 * ==========================================
 *
 * "ORGANIZATION  ⌄" in a dark sidebar. A
 * button that folds / unfolds its section
 * (aria-expanded + aria-controls). When the
 * sidebar is collapsed to icons, it renders
 * as a thin divider instead.
 */
export interface NavSectionHeaderProps {
  label: string;

  open: boolean;

  onToggle: () => void;

  /*
   * id of the list it controls.
   */
  controlsId: string;

  /*
   * Icon-only sidebar: divider only.
   */
  collapsed?: boolean;

  className?: string;
}

export function NavSectionHeader({
  label,
  open,
  onToggle,
  controlsId,
  collapsed = false,
  className,
}: NavSectionHeaderProps) {
  if (collapsed) {
    return (
      <div
        aria-hidden="true"
        className={cn("mx-2 my-3 h-px bg-sidebar-border", className)}
      />
    );
  }

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controlsId}
      onClick={onToggle}
      className={cn(
        "group mt-4 flex w-full items-center justify-between rounded-button px-3 py-1.5",
        "type-caption font-semibold uppercase tracking-[0.14em] text-sidebar-fg/70",
        "transition-colors hover:text-sidebar-fg-active",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
        className,
      )}
    >
      <span className="truncate">{label}</span>

      <ChevronDown
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none",
          !open && "-rotate-90 rtl:rotate-90",
        )}
      />
    </button>
  );
}
