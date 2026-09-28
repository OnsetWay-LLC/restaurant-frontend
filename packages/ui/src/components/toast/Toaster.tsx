import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  X,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  dismissToast,
  getToasts,
  subscribeToasts,
  type ToastItem,
} from "./toast-store";

const TONE = {
  success: {
    icon: CircleCheck,
    accent: "text-success",
    bar: "bg-success",
  },
  error: {
    icon: CircleAlert,
    accent: "text-danger",
    bar: "bg-danger",
  },
  warning: {
    icon: TriangleAlert,
    accent: "text-warning",
    bar: "bg-warning",
  },
  info: {
    icon: Info,
    accent: "text-brand-primary",
    bar: "bg-brand-primary",
  },
} as const;

/*
 * ==========================================
 * TOASTER
 * ==========================================
 *
 * Mount once per app. Shows toasts at the
 * top center: side sheets open at the
 * inline end with their Save / Cancel at the
 * bottom, so a toast there would cover them.
 * Screen readers announce them
 * (role="status"; errors use role="alert").
 */
export function Toaster({
  closeLabel,
}: {
  /*
   * Accessible name of each close button.
   */
  closeLabel: string;
}) {
  const items = useSyncExternalStore(subscribeToasts, getToasts, getToasts);

  return (
    <ol
      className="
        pointer-events-none
        fixed
        inset-x-4
        top-4
        z-[70]
        flex
        flex-col
        gap-2
        sm:inset-x-auto
        sm:left-1/2
        sm:top-5
        sm:w-[24rem]
        sm:-translate-x-1/2
      "
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} closeLabel={closeLabel} />
      ))}
    </ol>
  );
}

function ToastCard({
  item,
  closeLabel,
}: {
  item: ToastItem;
  closeLabel: string;
}) {
  const [paused, setPaused] = useState(false);

  const remaining = useRef(item.duration);

  /*
   * Auto-dismiss; hovering / focusing pauses
   * the countdown so the text can be read.
   */
  useEffect(() => {
    if (paused) {
      return;
    }

    const startedAt = Date.now();

    const timer = window.setTimeout(() => dismissToast(item.id), remaining.current);

    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, item.id]);

  const tone = TONE[item.tone];

  const Icon = tone.icon;

  return (
    <li
      role={item.tone === "error" ? "alert" : "status"}
      aria-live={item.tone === "error" ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="
        pointer-events-auto
        relative
        flex
        items-start
        gap-3
        overflow-hidden
        rounded-card
        border
        border-border
        bg-surface
        py-3
        pe-2
        ps-4
        shadow-lg
        animate-toast-in
        motion-reduce:animate-none
      "
    >
      <span aria-hidden="true" className={cn("absolute inset-y-0 start-0 w-1", tone.bar)} />

      <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", tone.accent)} />

      <div className="min-w-0 flex-1">
        <p className="type-body-sm font-semibold text-fg">{item.title}</p>

        {item.description && (
          <p className="mt-0.5 type-body-sm text-fg-secondary">{item.description}</p>
        )}
      </div>

      <button
        type="button"
        aria-label={closeLabel}
        onClick={() => dismissToast(item.id)}
        className="
          inline-flex
          size-8
          shrink-0
          items-center
          justify-center
          rounded-button
          text-fg-muted
          transition-colors
          hover:bg-surface-muted
          hover:text-fg
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
        "
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </li>
  );
}
