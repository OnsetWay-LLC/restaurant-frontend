import type {
  ReactNode,
} from "react";

/*
 * One settings card: tinted icon, title,
 * one-line hint, then its fields.
 */
export function SettingsCard({
  icon,
  title,
  description,
  action,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
      <header className="flex items-start justify-between gap-3">
        <span className="flex min-w-0 items-start gap-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary [&_svg]:size-4">
            {icon}
          </span>
          <span className="min-w-0">
            <span className="block type-body font-semibold text-fg">
              {title}
            </span>
            {description && (
              <span className="block type-body-sm text-fg-secondary">
                {description}
              </span>
            )}
          </span>
        </span>
        {action}
      </header>
      {children}
    </div>
  );
}
