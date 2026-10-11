import {
  cloneElement,
  type ReactElement,
  type ReactNode,
} from "react";

import {
  cn,
} from "../../lib/cn";

export interface FormControlProps {
  id?: string;

  required?: boolean;

  isInvalid?: boolean;

  "aria-invalid"?:
    | boolean
    | "true"
    | "false";

  "aria-describedby"?: string;
}

export interface FormFieldProps {
  id: string;

  label: ReactNode;

  children:
    ReactElement<FormControlProps>;

  description?: ReactNode;

  error?: ReactNode;

  required?: boolean;

  className?: string;
}

export function FormField({
  id,
  label,
  children,
  description,
  error,
  required = false,
  className,
}: FormFieldProps) {
  const descriptionId =
    `${id}-description`;

  const errorId =
    `${id}-error`;

  const hasError =
    Boolean(error);

  const describedBy = [
    children.props[
      "aria-describedby"
    ],

    description
      ? descriptionId
      : undefined,

    hasError
      ? errorId
      : undefined,
  ]
    .filter(Boolean)
    .join(" ") || undefined;

  const control =
    cloneElement(
      children,
      {
        id:
          children.props.id ??
          id,

        required:
          required ||
          children.props.required,

        isInvalid:
          hasError ||
          children.props.isInvalid,

        "aria-invalid":
          hasError
            ? true
            : children.props[
                "aria-invalid"
              ],

        "aria-describedby":
          describedBy,
      },
    );

  return (
    <div
      className={cn(
        "grid gap-2",
        className,
      )}
    >
      <label
        htmlFor={id}
        className="
          type-label
          font-medium
          text-fg
        "
      >
        {label}

        {required && (
          <span
            aria-hidden="true"
            className="
              ms-1
              text-danger
            "
          >
            *
          </span>
        )}
      </label>

      {control}

      {description && (
        <p
          id={descriptionId}
          className="
            type-caption
            text-fg-muted
          "
        >
          {description}
        </p>
      )}

      {hasError && (
        <p
          id={errorId}
          role="alert"
          className="
            type-caption
            text-danger
          "
        >
          {error}
        </p>
      )}
    </div>
  );
}