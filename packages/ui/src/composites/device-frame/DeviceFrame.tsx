import type {
  ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * DEVICE FRAME (phone preview)
 * ==========================================
 *
 * A phone outline around a live preview (the
 * QR menu as a guest sees it). The content
 * fills the screen and scrolls inside it.
 */
export interface DeviceFrameProps {
  children: ReactNode;
  label?: string;
  className?: string;
}

export function DeviceFrame({ children, label, className }: DeviceFrameProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("relative mx-auto aspect-[9/19] w-full max-w-[22rem] rounded-[2.6rem] bg-neutral-950 p-2.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-black/40", className)}
    >
      <span aria-hidden="true" className="absolute start-1/2 top-3.5 z-20 h-5 w-24 -translate-x-1/2 rounded-full bg-neutral-950 rtl:translate-x-1/2" />
      <div className="relative size-full overflow-hidden rounded-[2rem] bg-white">{children}</div>
    </div>
  );
}
