import {
  forwardRef,
  type ButtonHTMLAttributes,
} from "react";

import {
  Bell,
  BellRing,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * NOTIFICATION BELL
 * ==========================================
 *
 * The bell in every top bar: a quiet ghost
 * button with the unread count in a small red
 * bubble ("99+" above 99). The accessible name
 * carries the count ("Notifications, 5
 * unread"), so the bubble itself is hidden
 * from screen readers. `ringing` swaps to the
 * ringing bell for a moment when something
 * important arrives.
 */
export interface NotificationBellProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  count: number;

  /*
   * Full accessible name, count included.
   */
  label: string;

  ringing?: boolean;

  max?: number;
}

export const NotificationBell = forwardRef<HTMLButtonElement, NotificationBellProps>(
  function NotificationBell(
    {
      count,
      label,
      ringing = false,
      max = 99,
      className,
      type = "button",
      ...props
    },
    ref,
  ) {
    const Icon = ringing ? BellRing : Bell;

    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        className={cn(
          `
            relative
            inline-flex
            size-10
            shrink-0
            items-center
            justify-center
            rounded-button
            text-fg-secondary
            transition-colors
            hover:bg-surface-muted
            hover:text-fg
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
            data-[state=open]:bg-brand-soft
            data-[state=open]:text-brand-primary
          `,
          className,
        )}
        {...props}
      >
        <Icon
          aria-hidden="true"
          className={cn("size-5", ringing && "origin-top animate-bell-ring motion-reduce:animate-none")}
        />

        {count > 0 && (
          <span
            aria-hidden="true"
            className="
              pointer-events-none
              absolute
              -end-0.5
              -top-0.5
              flex
              min-h-[1.125rem]
              min-w-[1.125rem]
              items-center
              justify-center
              rounded-chip
              border-2
              border-surface
              bg-danger
              px-1
              text-[10px]
              font-bold
              leading-none
              text-white
              tabular-nums
            "
          >
            {count > max ? `${max}+` : count}
          </span>
        )}
      </button>
    );
  },
);
