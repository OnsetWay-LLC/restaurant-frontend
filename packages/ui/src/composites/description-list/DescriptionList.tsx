import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import {
  Check,
  Copy,
} from "lucide-react";

import {
  IconTile,
} from "../../components/icon-tile";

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
 * Two layouts:
 * - "stacked" (default): label above value,
 *   in 1 or 2 columns
 * - "rows": one row per item — icon, label
 *   on the start side, value on the end
 *   side, hairline dividers (profile pages)
 *
 * The header can carry an icon tile and a
 * one-line description.
 *
 * - empty values show a muted "—" instead of
 *   a gap
 * - `dir="ltr"` keeps emails, phones and
 *   codes readable inside an RTL page
 * - one column on phones
 */
type Layout = "stacked" | "rows";

const LayoutContext = createContext<Layout>("stacked");

export interface DescriptionListProps {
  children: ReactNode;

  title?: ReactNode;

  /*
   * One line under the title.
   */
  description?: ReactNode;

  /*
   * Icon tile beside the title.
   */
  icon?: ReactNode;

  columns?: 1 | 2;

  layout?: Layout;

  className?: string;
}

export function DescriptionList({
  children,
  title,
  description,
  icon,
  columns = 2,
  layout = "stacked",
  className,
}: DescriptionListProps) {
  const rows = layout === "rows";

  return (
    <section
      className={cn(
        "rounded-card border border-border bg-surface",
        rows && "shadow-sm dark:shadow-none",
        className,
      )}
    >
      {title && (
        <header
          className={cn(
            "flex items-center gap-3.5 border-b border-border",
            icon ? "px-5 py-4" : "px-5 py-3.5",
          )}
        >
          {icon && (
            <IconTile
              icon={icon}
              size="lg"
            />
          )}

          <div className="min-w-0">
            <h2 className="type-body font-semibold text-fg">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 type-caption text-fg-secondary">
                {description}
              </p>
            )}
          </div>
        </header>
      )}

      <LayoutContext.Provider value={layout}>
        <dl
          className={cn(
            rows
              ? "divide-y divide-table-divider px-5 py-1"
              : "grid gap-x-8 gap-y-5 px-5 py-5",
            !rows && columns === 2 && "sm:grid-cols-2",
          )}
        >
          {children}
        </dl>
      </LayoutContext.Provider>
    </section>
  );
}

export interface DescriptionItemProps {
  label: ReactNode;

  value: ReactNode;

  /*
   * Small icon before the label ("rows"
   * layout).
   */
  icon?: ReactNode;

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
  icon,
  emptyLabel = "—",
  dir,
  copyValue,
  copyLabel,
  copiedLabel,
  className,
}: DescriptionItemProps) {
  const layout = useContext(LayoutContext);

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

  const content = (
    <>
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
    </>
  );

  if (layout === "rows") {
    return (
      <div
        className={cn(
          "grid min-w-0 gap-x-4 gap-y-1 py-3.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-center",
          className,
        )}
      >
        <dt className="flex min-w-0 items-center gap-3 type-body-sm text-fg-secondary">
          {icon && (
            <span
              aria-hidden="true"
              className="inline-flex shrink-0 text-fg-muted [&>svg]:size-[1.125rem]"
            >
              {icon}
            </span>
          )}
          <span className="min-w-0 truncate">{label}</span>
        </dt>

        <dd
          className={cn(
            "flex min-w-0 items-center gap-1.5 type-body font-medium text-fg",
            icon && "ps-[1.875rem] sm:ps-0",
          )}
        >
          {content}
        </dd>
      </div>
    );
  }

  return (
    <div className={cn("min-w-0", className)}>
      <dt className="type-caption font-medium text-fg-muted">{label}</dt>

      <dd className="mt-1 flex min-w-0 items-center gap-1.5 type-body text-fg">
        {content}
      </dd>
    </div>
  );
}
