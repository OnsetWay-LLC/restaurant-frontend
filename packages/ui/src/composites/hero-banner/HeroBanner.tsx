import type {
  ReactNode,
} from "react";

import {
  ChefHat,
  CookingPot,
  Soup,
  UtensilsCrossed,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * HERO BANNER
 * ==========================================
 *
 * A brand-coloured card for a warm moment
 * (welcome, a motivating line): the brand
 * gradient, soft rings and a few kitchen line
 * icons on the far side. No photos, so it is
 * light, crisp in both themes and free of
 * image rights.
 *
 * Content sits on the start side, in white.
 */
export interface HeroBannerProps {
  children: ReactNode;
  /*
   * "full": icons spread on the end side.
   * "compact": one big icon (small cards).
   */
  decoration?: "full" | "compact" | "none";
  className?: string;
}

export function HeroBanner({
  children,
  decoration = "full",
  className,
}: HeroBannerProps) {
  return (
    <section
      className={cn(
        "bg-profile relative isolate overflow-hidden rounded-[1.5rem] text-profile-fg shadow-lg shadow-brand-primary/20 dark:shadow-black/30",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -end-10 -top-16 -z-10 size-56 rounded-full border-[1.5rem] border-white/8"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 end-1/4 -z-10 size-48 rounded-full bg-white/8"
      />

      {decoration === "full" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 end-0 -z-10 hidden w-1/2 sm:block"
        >
          <ChefHat className="absolute end-[12%] top-[14%] size-20 rotate-[-10deg] text-white/20" />
          <Soup className="absolute bottom-[12%] end-[32%] size-14 rotate-6 text-white/15" />
          <UtensilsCrossed className="absolute end-[46%] top-[22%] size-10 rotate-12 text-white/12" />
          <CookingPot className="absolute bottom-[18%] end-[6%] size-12 -rotate-6 text-white/15" />
        </span>
      )}

      {decoration === "compact" && (
        <ChefHat
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 -end-4 -z-10 size-32 rotate-[-12deg] text-white/15"
        />
      )}

      {children}
    </section>
  );
}
