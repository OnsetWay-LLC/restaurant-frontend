import type {
  ReactNode,
} from "react";

import {
  Check,
  CircleAlert,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * STEP NAV (wizard steps)
 * ==========================================
 *
 * A column of steps on wide screens, a row
 * you swipe on phones. Any step can be
 * opened (the owner jumps around), each says
 * whether it is done or needs a look.
 */
export type StepState = "todo" | "done" | "attention";

export interface StepNavItem {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  icon: ReactNode;
  state?: StepState;
}

export interface StepNavProps {
  steps: StepNavItem[];
  value: string;
  onValueChange: (id: string) => void;
  label: string;

  /*
   * responsive: a row on phones, a column
   * from lg. row: always a row (a page with a
   * side panel of its own).
   */
  orientation?: "responsive" | "row";
  className?: string;
}

export function StepNav({ steps, value, onValueChange, label, orientation = "responsive", className }: StepNavProps) {
  const column = orientation === "responsive";

  return (
    <nav aria-label={label} className={className}>
      <ol className={cn("flex gap-2 overflow-x-auto pb-1", column && "lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0")}>
        {steps.map((step, index) => {
          const current = step.id === value;

          return (
            <li key={step.id} className={cn("shrink-0", column && "lg:shrink")}>
              <button
                type="button"
                aria-current={current ? "step" : undefined}
                onClick={() => onValueChange(step.id)}
                className={cn(
                  "group relative flex w-full items-center gap-3 rounded-card border px-3 py-2.5 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  current
                    ? "border-brand-primary/40 bg-brand-soft shadow-xs"
                    : "border-transparent hover:border-border hover:bg-surface-muted",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative flex size-9 shrink-0 items-center justify-center rounded-full transition-colors [&>svg]:size-[1.1rem]",
                    current ? "bg-brand-primary text-white shadow-sm" : "bg-surface-muted text-fg-secondary group-hover:text-fg",
                  )}
                >
                  {step.icon}
                  {step.state === "done" && !current && (
                    <span className="absolute -end-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-success text-white ring-2 ring-surface">
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                  )}
                  {step.state === "attention" && (
                    <span className="absolute -end-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-warning text-white ring-2 ring-surface">
                      <CircleAlert className="size-2.5" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block type-caption text-fg-muted">{index + 1}</span>
                  <span className={cn("block whitespace-nowrap type-label font-semibold", current ? "text-brand-primary" : "text-fg")}>{step.label}</span>
                  {step.description && column && <span className="hidden type-caption text-fg-muted lg:block">{step.description}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
