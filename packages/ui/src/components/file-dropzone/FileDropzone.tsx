import {
  useId,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";

import {
  FileText,
  ImageIcon,
  UploadCloud,
  X,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

/*
 * ==========================================
 * FILE DROPZONE
 * ==========================================
 *
 * One file: drop it on the box or press the
 * box to choose it. Once chosen, the box shows
 * the name, size and a remove button.
 *
 * The component never decides if a file is
 * allowed — the screen checks type and size
 * and shows its message through `error`.
 * Texts come from the screen (any language).
 */
export interface FileDropzoneProps {
  id?: string;

  file: File | null;

  onFileChange: (file: File | null) => void;

  /*
   * <input accept> — e.g. ".pdf,.jpg,.png".
   */
  accept?: string;

  /*
   * "Drop a file here or choose one"
   */
  title: ReactNode;

  /*
   * "PDF, JPG or PNG · up to 10 MB"
   */
  hint?: ReactNode;

  removeLabel: string;

  /*
   * Shown in red under the box.
   */
  error?: ReactNode;

  disabled?: boolean;

  locale?: string;

  className?: string;
}

/*
 * 14 → "14 B", 2_400 → "2.3 KB",
 * 3_250_000 → "3.1 MB".
 */
export function formatFileSize(bytes: number, locale = "en"): string {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;

  let value = Math.max(0, bytes);
  let index = 0;

  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }

  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: units[index],
    unitDisplay: "short",
    maximumFractionDigits: index === 0 ? 0 : 1,
  }).format(value);
}

export function FileDropzone({
  id,
  file,
  onFileChange,
  accept,
  title,
  hint,
  removeLabel,
  error,
  disabled = false,
  locale,
  className,
}: FileDropzoneProps) {
  const inputRef =
    useRef<HTMLInputElement>(null);

  const fallbackId =
    useId();

  const inputId =
    id ?? fallbackId;

  const errorId =
    `${inputId}-error`;

  const [
    dragging,
    setDragging,
  ] =
    useState(false);

  const pick = (next: File | null | undefined) => {
    onFileChange(next ?? null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);

    if (!disabled) {
      pick(event.dataTransfer.files[0]);
    }
  };

  const isImage =
    file?.type.startsWith("image/") ?? false;

  return (
    <div className={cn("space-y-1.5", className)}>
      {file ? (
        <div
          className={cn(
            "flex items-center gap-3 rounded-input border bg-surface px-3 py-2.5",
            error ? "border-danger" : "border-border",
          )}
        >
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-input bg-surface-muted text-fg-secondary [&>svg]:size-4"
          >
            {isImage ? <ImageIcon /> : <FileText />}
          </span>

          <div className="min-w-0 flex-1">
            <p
              dir="auto"
              className="truncate type-body-sm font-medium text-fg"
            >
              {file.name}
            </p>
            <p className="type-caption text-fg-muted tabular-nums">
              {formatFileSize(file.size, locale)}
            </p>
          </div>

          <button
            type="button"
            aria-label={removeLabel}
            title={removeLabel}
            disabled={disabled}
            onClick={() => pick(null)}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-input text-fg-muted transition-colors hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50"
          >
            <X
              aria-hidden="true"
              className="size-4"
            />
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();

            if (!disabled) {
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-input border border-dashed px-4 py-6 text-center transition-colors",
            "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring",
            dragging
              ? "border-action-primary bg-action-primary/5"
              : error
                ? "border-danger bg-danger/5"
                : "border-border bg-surface-muted/40 hover:bg-surface-muted",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <UploadCloud
            aria-hidden="true"
            className={cn(
              "size-6",
              dragging ? "text-action-primary" : "text-fg-muted",
            )}
          />
          <span className="type-body-sm font-medium text-fg">
            {title}
          </span>
          {hint && (
            <span className="type-caption text-fg-muted">
              {hint}
            </span>
          )}

          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={accept}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="sr-only"
            onChange={(event) => pick(event.target.files?.[0])}
          />
        </label>
      )}

      {error && (
        <p
          id={errorId}
          role="alert"
          className="type-caption text-danger"
        >
          {error}
        </p>
      )}
    </div>
  );
}
