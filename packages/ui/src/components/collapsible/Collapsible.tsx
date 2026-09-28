import {
  useId,
  useState,
  type ReactNode,
} from "react";

import {
  ChevronDown,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * COLLAPSIBLE
 * ==========================================
 *
 * A titled card that folds / unfolds, e.g.
 * one permission module ("Organization · 5").
 *
 * - header is a real button (aria-expanded,
 *   aria-controls), keyboard friendly
 * - content unmounts when closed
 * - controlled (open / onOpenChange) or not
 */
export interface CollapsibleProps {
  title: ReactNode;

  /*
   * Small counter / badges after the title.
   */
  meta?: ReactNode;

  children: ReactNode;

  open?: boolean;

  defaultOpen?: boolean;

  onOpenChange?: (open: boolean) => void;

  className?: string;
}

export function Collapsible({
  title,
  meta,
  children,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
}: CollapsibleProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);

  const isOpen = open ?? internalOpen;

  const contentId = useId();

  function toggle() {
    if (open === undefined) {
      setInternalOpen(!isOpen);
    }

    onOpenChange?.(!isOpen);
  }

  return (
    <section
      className={cn(
        "overflow-hidden rounded-card border border-border bg-surface",
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={toggle}
        className="
          flex
          w-full
          items-center
          gap-3
          px-5
          py-3.5
          text-start
          transition-colors
          hover:bg-surface-muted/60
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-inset
          focus-visible:ring-focus-ring
        "
      >
        <span className="min-w-0 flex-1 type-body font-semibold text-fg">{title}</span>

        {meta && <span className="flex shrink-0 items-center gap-2">{meta}</span>}

        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 text-fg-muted transition-transform duration-200 motion-reduce:transition-none",
            !isOpen && "-rotate-90 rtl:rotate-90",
          )}
        />
      </button>

      {isOpen && (
        <div id={contentId} className="border-t border-border">
          {children}
        </div>
      )}
    </section>
  );
}
