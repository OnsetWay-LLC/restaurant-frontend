import type {
  ComponentType,
  ReactNode,
} from "react";

import {
  ArrowRight,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * APP LAUNCH CARD
 * ==========================================
 *
 *  ┌──────────────────────────────┐
 *  │ ▔▔▔▔▔ brand accent line      │
 *  │  [■]                         │
 *  │                              │
 *  │  Point of Sale               │
 *  │  Handle sales, orders…    ◢  │ ← icon watermark
 *  │ ──────────────────────────── │
 *  │  Open Point of Sale      (→) │
 *  └──────────────────────────────┘
 *
 * One application on the launcher. The
 * whole card is the button. Warm brand
 * surface (never flat), lifts and glows
 * on hover / keyboard focus.
 */
/*
 * ==========================================
 * APP LAUNCH GRID
 * ==========================================
 *
 * Lays the cards out by how many there are,
 * always centred (an odd last card sits in
 * the middle, never stuck to one side):
 *
 *   2 apps → 1 col (phone) · 2 wide cols
 *   3 apps → 1 · 2 (+1 centred) · 3 cols
 *   4+     → 1 · 2 · 3 · 4 cols
 */
export interface AppLaunchGridProps {
  count: number;

  children: ReactNode;

  className?: string;

  "aria-label"?: string;
}

export function AppLaunchGrid({
  count,
  children,
  className,
  "aria-label": ariaLabel,
}: AppLaunchGridProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        `
          mx-auto
          flex
          w-full
          flex-wrap
          justify-center
          gap-5
          *:min-h-[19rem]
          *:basis-full
          sm:*:min-h-[21rem]
          sm:*:basis-[calc((100%-1.25rem)/2)]
        `,
        count <= 2 &&
          "max-w-4xl",
        count === 3 &&
          "max-w-6xl lg:*:basis-[calc((100%-2.5rem)/3)]",
        count >= 4 &&
          "max-w-7xl lg:*:basis-[calc((100%-2.5rem)/3)] xl:*:basis-[calc((100%-3.75rem)/4)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export interface AppLaunchCardProps {
  icon: ComponentType<{
    className?: string;
    "aria-hidden"?: boolean | "true" | "false";
  }>;

  title: ReactNode;

  description: ReactNode;

  /*
   * Footer call to action, also the
   * button's accessible name.
   */
  actionLabel: string;

  onOpen: () => void;

  className?: string;
}

export function AppLaunchCard({
  icon: Icon,
  title,
  description,
  actionLabel,
  onOpen,
  className,
}: AppLaunchCardProps) {
  return (
    <button
      type="button"
      aria-label={actionLabel}
      onClick={onOpen}
      className={cn(
        `
          group
          relative
          isolate
          flex
          w-full
          flex-col
          overflow-hidden
          rounded-[1.5rem]
          border
          border-brand-primary/20
          bg-gradient-to-br
          from-surface
          via-surface
          to-brand-soft
          p-6
          text-start
          shadow-sm
          transition-[transform,border-color,box-shadow]
          duration-300
          ease-out

          hover:-translate-y-1.5
          hover:border-brand-primary/60
          hover:shadow-xl
          hover:shadow-brand-primary/15

          focus-visible:-translate-y-1.5
          focus-visible:border-brand-primary
          focus-visible:outline-none
          focus-visible:ring-2
          focus-visible:ring-focus-ring
          focus-visible:ring-offset-2
          focus-visible:ring-offset-app-bg

          motion-reduce:transition-none
          motion-reduce:hover:translate-y-0

          sm:p-7

          dark:border-brand-primary/25
          dark:from-surface
          dark:via-surface
          dark:to-brand-soft
          dark:hover:shadow-brand-primary/10
        `,
        className,
      )}
    >
      {/* Accent line: soft at rest, full on hover */}
      <span
        aria-hidden="true"
        className="
          absolute
          inset-x-0
          top-0
          h-1
          bg-gradient-to-r
          from-brand-primary
          via-brand-primary
          to-brand-secondary
          opacity-50
          transition-opacity
          duration-300
          group-hover:opacity-100
          group-focus-visible:opacity-100
        "
      />

      {/* Corner glow */}
      <span
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          -end-16
          -top-16
          -z-10
          size-48
          rounded-full
          bg-brand-primary/10
          blur-3xl
          transition-[opacity,transform]
          duration-500
          group-hover:scale-125
          group-hover:bg-brand-primary/20
          dark:bg-brand-primary/15
          dark:group-hover:bg-brand-primary/25
        "
      />

      {/* Icon watermark */}
      <Icon
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          -bottom-6
          -end-6
          -z-10
          size-36
          -rotate-12
          text-brand-primary
          opacity-[0.07]
          transition-[opacity,transform]
          duration-500
          group-hover:-rotate-6
          group-hover:scale-110
          group-hover:opacity-[0.12]
          rtl:rotate-12
          rtl:group-hover:rotate-6
        "
      />

      {/* Icon tile */}
      <span
        className="
          flex
          size-14
          shrink-0
          items-center
          justify-center
          rounded-2xl
          bg-gradient-to-br
          from-brand-primary
          to-brand-secondary
          text-action-primary-fg
          shadow-lg
          shadow-brand-primary/30
          ring-4
          ring-brand-primary/10
          transition-transform
          duration-300
          group-hover:scale-105
          group-hover:-rotate-3
          sm:size-16
        "
      >
        <Icon
          aria-hidden="true"
          className="size-7"
        />
      </span>

      {/* Text */}
      <span className="mb-7 mt-6 block">
        <span
          className="
            block
            font-serif
            text-[1.5rem]
            font-semibold
            leading-[1.1]
            tracking-[-0.02em]
            text-fg
            sm:text-[1.7rem]
          "
        >
          {title}
        </span>

        <span
          className="
            mt-3
            block
            type-body
            leading-6
            text-fg-secondary
          "
        >
          {description}
        </span>
      </span>

      {/* Footer */}
      <span
        className="
          mt-auto
          flex
          items-center
          justify-between
          gap-3
          border-t
          border-brand-primary/15
          pt-5
        "
      >
        <span
          className="
            type-body-sm
            font-semibold
            text-brand-primary
          "
        >
          {actionLabel}
        </span>

        <span
          className="
            flex
            size-10
            shrink-0
            items-center
            justify-center
            rounded-full
            border
            border-brand-primary/40
            text-brand-primary
            transition-[transform,background-color,color,border-color]
            duration-300
            group-hover:border-brand-primary
            group-hover:bg-brand-primary
            group-hover:text-action-primary-fg
            ltr:group-hover:translate-x-1
            rtl:group-hover:-translate-x-1
          "
        >
          <ArrowRight
            aria-hidden="true"
            className="size-5 rtl:rotate-180"
          />
        </span>
      </span>
    </button>
  );
}
