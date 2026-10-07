import type {
  ReactNode,
} from "react";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * INFO BANNER
 * ==========================================
 *
 * A calm, inline message about the current
 * item — e.g. "Account locked until 10:45",
 * "Must change password on first sign-in",
 * "This action isn't connected yet".
 *
 * Tones follow the status colors. Not a toast:
 * it stays while the condition is true.
 */
export const infoBannerVariants = cva(
  "flex items-start gap-3 rounded-input border px-4 py-3 type-body-sm",
  {
    variants: {
      tone: {
        info: "border-info/25 bg-info/10",
        warning: "border-warning/25 bg-warning/10",
        danger: "border-danger/25 bg-danger/10",
        success: "border-success/25 bg-success/10",
        neutral: "border-border bg-surface-muted",
      },
    },
    defaultVariants: {
      tone: "info",
    },
  },
);

const ICON_TONE = {
  info: "text-info",
  warning: "text-warning",
  danger: "text-danger",
  success: "text-success",
  neutral: "text-fg-muted",
} as const;

export interface InfoBannerProps
  extends VariantProps<typeof infoBannerVariants> {
  icon?: ReactNode;

  title: ReactNode;

  description?: ReactNode;

  /*
   * Optional button / link on the end side.
   */
  action?: ReactNode;

  className?: string;
}

export function InfoBanner({
  tone,
  icon,
  title,
  description,
  action,
  className,
}: InfoBannerProps) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(infoBannerVariants({ tone }), className)}
    >
      {icon && (
        <span
          aria-hidden="true"
          className={cn("mt-0.5 inline-flex shrink-0 [&>svg]:size-4", ICON_TONE[tone ?? "info"])}
        >
          {icon}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <p className="font-medium text-fg">{title}</p>
        {description && <p className="mt-0.5 text-fg-secondary">{description}</p>}
      </div>

      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
