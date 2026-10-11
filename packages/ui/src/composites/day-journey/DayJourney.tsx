import type {
  ReactNode,
} from "react";

import {
  Check,
  Minus,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * DAY JOURNEY
 * ==========================================
 *
 *  ✓  Check in        08:00   Done
 *  │
 *  ◉  Start break             [ Punch ]
 *  ┆
 *  ○  End break
 *  ┆
 *  ○  Check out
 *
 * The steps of a day, top to bottom: done
 * ones in green with their time, the one due
 * now in brand colour carrying its action
 * (the punch button), the rest grey; a step
 * the day went past without is a dash.
 * Logical sides, so it mirrors in RTL.
 */
export type DayJourneyStatus = "done" | "current" | "upcoming" | "skipped";

export interface DayJourneyStep {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  status: DayJourneyStatus;
  /*
   * When it happened (done steps).
   */
  time?: ReactNode;
  /*
   * A short word under the label ("Done").
   */
  note?: ReactNode;
}

export interface DayJourneyProps {
  steps: DayJourneyStep[];
  /*
   * Shown under the current step (a button).
   */
  action?: ReactNode;
  className?: string;
}

const MARKER: Record<DayJourneyStatus, string> = {
  done: "bg-success text-white",
  current: "bg-brand-primary text-white ring-4 ring-brand-primary/20",
  upcoming: "border-2 border-border-strong bg-surface text-fg-muted",
  skipped: "border-2 border-dashed border-border-strong bg-surface text-fg-muted",
};

const LABEL: Record<DayJourneyStatus, string> = {
  done: "text-fg",
  current: "text-brand-primary",
  upcoming: "text-fg-muted",
  skipped: "text-fg-muted line-through",
};

export function DayJourney({
  steps,
  action,
  className,
}: DayJourneyProps) {
  return (
    <ol className={cn("relative", className)}>
      {steps.map((step, index) => {
        const last =
          index === steps.length - 1;

        return (
          <li
            key={step.key}
            aria-current={step.status === "current" ? "step" : undefined}
            className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3"
          >
            <span className="relative flex justify-center">
              {!last && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 top-9 w-0.5",
                    step.status === "done" ? "bg-success/50" : "border-s-2 border-dashed border-border",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative z-10 inline-flex size-9 items-center justify-center rounded-full [&>svg]:size-4",
                  MARKER[step.status],
                )}
              >
                {step.status === "done" ? (
                  <Check strokeWidth={3} />
                ) : step.status === "skipped" ? (
                  <Minus />
                ) : (
                  step.icon
                )}
              </span>
            </span>

            <div className={cn("min-w-0 pt-1.5", last ? "pb-0" : "pb-5")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className={cn("type-body-sm font-semibold", LABEL[step.status])}>
                  {step.label}
                </p>
                {step.time && (
                  <span className="type-body-sm font-semibold tabular-nums text-fg">
                    {step.time}
                  </span>
                )}
              </div>
              {step.note && (
                <p className={cn("type-caption", step.status === "done" ? "text-success" : "text-fg-muted")}>
                  {step.note}
                </p>
              )}
              {step.status === "current" && action && (
                <div className="mt-3">
                  {action}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
