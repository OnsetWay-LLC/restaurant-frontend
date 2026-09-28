import {
  useId,
  type ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

import {
  Switch,
} from "../../components/switch";

export interface AppAccessCardProps {
  icon: ReactNode;

  title: ReactNode;

  description?: ReactNode;

  /*
   * allow = can open the app. inherited =
   * allowed through a parent role.
   */
  state: "allow" | "deny" | "none" | "inherited";

  /*
   * "Can sign in", "No access"…
   */
  statusLabel: ReactNode;

  /*
   * Edit mode: shows a switch.
   */
  onToggle?: (enabled: boolean) => void;

  disabled?: boolean;

  className?: string;
}

/*
 * ==========================================
 * APP ACCESS CARD
 * ==========================================
 *
 * "Can this user / role open the Restaurant
 * app?" — the first question an owner asks,
 * answered at a glance (rbac §47:
 * Application access). A big card per app;
 * with onToggle it gets a switch.
 */
export function AppAccessCard({
  icon,
  title,
  description,
  state,
  statusLabel,
  onToggle,
  disabled = false,
  className,
}: AppAccessCardProps) {
  const id =
    useId();

  const on =
    state === "allow" ||
    state === "inherited";

  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          `
            flex
            size-11
            shrink-0
            items-center
            justify-center
            rounded-full
            [&>svg]:size-5
          `,
          on
            ? "bg-success/15 text-success"
            : state === "deny"
              ? "bg-danger/10 text-danger"
              : "bg-surface-muted text-fg-muted",
        )}
      >
        {icon}
      </span>

      <span className="min-w-0 flex-1">
        <span
          id={`${id}-title`}
          className="block type-body font-semibold text-fg"
        >
          {title}
        </span>

        {description && (
          <span className="mt-0.5 block type-caption text-fg-secondary">
            {description}
          </span>
        )}

        <span
          id={`${id}-status`}
          className={cn(
            "mt-1 block type-caption font-medium",
            on
              ? "text-success"
              : state === "deny"
                ? "text-danger"
                : "text-fg-muted",
          )}
        >
          {statusLabel}
        </span>
      </span>
    </>
  );

  const cardClasses = cn(
    `
      flex
      items-start
      gap-3
      rounded-card
      border
      bg-surface
      p-4
      transition-colors
    `,
    on
      ? "border-success/35"
      : "border-border",
    !on &&
      state === "none" &&
      "border-dashed",
    className,
  );

  if (!onToggle) {
    return (
      <div className={cardClasses}>
        {content}
      </div>
    );
  }

  return (
    <label
      htmlFor={id}
      className={cn(
        cardClasses,
        !disabled &&
          "cursor-pointer hover:border-brand-primary/60",
      )}
    >
      {content}

      <Switch
        id={id}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-status`}
        checked={state === "allow"}
        disabled={disabled}
        onCheckedChange={onToggle}
        className="mt-1"
      />
    </label>
  );
}
