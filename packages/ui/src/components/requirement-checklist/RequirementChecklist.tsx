import type {
  ReactNode,
} from "react";

import {
  CheckCircle2,
  Circle,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

export interface RequirementItem {
  key: string;

  label: ReactNode;

  passed: boolean;
}

export interface RequirementChecklistProps {
  id?: string;

  title?: ReactNode;

  items: RequirementItem[];

  className?: string;
}

/*
 * ==========================================
 * REQUIREMENT CHECKLIST
 * ==========================================
 *
 * Live rules under a field (e.g. password
 * policy): each rule turns green once met.
 * Point the field's aria-describedby at `id`.
 */
export function RequirementChecklist({
  id,
  title,
  items,
  className,
}: RequirementChecklistProps) {
  return (
    <div
      id={id}
      className={cn(
        `
          rounded-input
          border
          border-border/70
          bg-surface-muted/45
          px-4
          py-3.5
          text-start
        `,
        className,
      )}
    >
      {title && (
        <p className="mb-3 type-body-sm font-medium text-fg-secondary">
          {title}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const Icon =
            item.passed
              ? CheckCircle2
              : Circle;

          return (
            <li
              key={item.key}
              className="flex w-full items-center gap-2.5 type-caption"
            >
              <Icon
                aria-hidden="true"
                className={cn(
                  "size-4 shrink-0",
                  item.passed
                    ? "text-success"
                    : "text-fg-muted",
                )}
              />

              <span
                className={
                  item.passed
                    ? "text-fg-secondary"
                    : "text-fg-muted"
                }
              >
                {item.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
