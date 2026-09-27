import {
  useState,
  type ReactNode,
} from "react";

import {
  Check,
  Copy,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * DESCRIPTION LIST
 * ==========================================
 *
 * "Label: value" pairs, e.g. a user's email,
 * phone, default branch.
 *
 * <DescriptionList title="Contact" columns={2}>
 *   <DescriptionItem label="Email" value={email} dir="ltr" copyLabel="Copy" />
 *   <DescriptionItem label="Phone" value={null} emptyLabel="—" />
 * </DescriptionList>
 *
 * - empty values show a muted "—" instead of
 *   a gap
 * - `dir="ltr"` keeps emails, phones and
 *   codes readable inside an RTL page
 * - one column on phones
 */
export interface DescriptionListProps {
  children: ReactNode;

  title?: ReactNode;

  columns?: 1 | 2;

  className?: string;
}

export function DescriptionList({
  children,
  title,
  columns = 2,
  className,
}: DescriptionListProps) {
  return (
    <section
      className={cn(
        "rounded-card border border-border bg-surface",
        className,
      )}
    >
      {title && (
        <h2
          className="
            border-b
            border-border
            px-5
            py-3.5
            type-body
            font-semibold
            text-fg
          "
        >
          {title}
        </h2>
      )}

      <dl
        className={cn(
          "grid gap-x-8 gap-y-5 px-5 py-5",
          columns === 2 && "sm:grid-cols-2",
        )}
      >
        {children}
      </dl>
    </section>
  );
}

export interface DescriptionItemProps {
  label: ReactNode;

  value: ReactNode;

  /*
   * Shown when value is null / undefined / "".
   */
  emptyLabel?: ReactNode;

  /*
   * Direction of the value (e.g. "ltr" for
   * email, phone, codes).
   */
  dir?: "ltr" | "rtl" | "auto";

  /*
   * Plain text to copy; enables the copy
   * button (with copyLabel / copiedLabel).
   */
  copyValue?: string;

  copyLabel?: string;

  copiedLabel?: string;

  className?: string;
}

export function DescriptionItem({
  label,
  value,
  emptyLabel = "—",
  dir,
  copyValue,
  copyLabel,
  copiedLabel,
  className,
}: DescriptionItemProps) {
  const [copied, setCopied] = useState(false);

  const isEmpty = value === null || value === undefined || value === "";

  async function copy() {
    if (!copyValue) {
      return;
    }

    try {
      await navigator.clipboard.writeText(copyValue);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /*
       * Clipboard blocked: the value stays
       * visible and selectable.
       */
    }
  }

  return (
    <div className={cn("min-w-0", className)}>
      <dt className="type-caption font-medium text-fg-muted">{label}</dt>

      <dd className="mt-1 flex min-w-0 items-center gap-1.5 type-body text-fg">
        {isEmpty ? (
          <span className="text-fg-muted">{emptyLabel}</span>
        ) : (
          <span dir={dir} className="min-w-0 break-words">
            {value}
          </span>
        )}

        {!isEmpty && copyValue && copyLabel && (
          <button
            type="button"
            onClick={() => {
              void copy();
            }}
            aria-label={copied ? (copiedLabel ?? copyLabel) : copyLabel}
            title={copied ? (copiedLabel ?? copyLabel) : copyLabel}
            className="
              inline-flex
              size-7
              shrink-0
              items-center
              justify-center
              rounded-button
              text-fg-muted
              transition-colors
              hover:bg-surface-muted
              hover:text-fg
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring
            "
          >
            {copied ? (
              <Check aria-hidden="true" className="size-3.5 text-success" />
            ) : (
              <Copy aria-hidden="true" className="size-3.5" />
            )}
          </button>
        )}
      </dd>
    </div>
  );
}
