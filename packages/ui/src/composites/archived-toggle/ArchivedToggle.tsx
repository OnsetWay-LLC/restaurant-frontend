import {
  useId,
  type ReactNode,
} from "react";

import {
  Archive,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  Switch,
} from "../../components/switch";

export interface ArchivedToggleProps {
  checked: boolean;

  onCheckedChange: (checked: boolean) => void;

  /*
   * "Show archived".
   */
  label: ReactNode;

  /*
   * e.g. "(3)" or a "not connected" hint.
   */
  hint?: ReactNode;

  disabled?: boolean;

  className?: string;
}

/*
 * Lists hide archived records (contract A);
 * this one switch brings them back, the same
 * on every list.
 */
export function ArchivedToggle({
  checked,
  onCheckedChange,
  label,
  hint,
  disabled = false,
  className,
}: ArchivedToggleProps) {
  const id = useId();

  return (
    <div
      className={cn(
        "flex items-center gap-2.5",
        disabled && "opacity-60",
        className,
      )}
    >
      <Archive
        aria-hidden="true"
        className="size-4 shrink-0 text-fg-muted"
      />
      <label
        htmlFor={id}
        className="type-body-sm text-fg"
      >
        {label}
        {hint && (
          <span className="ms-1.5 type-caption text-fg-muted">
            {hint}
          </span>
        )}
      </label>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}
