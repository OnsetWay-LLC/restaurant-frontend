import {
  useRef,
} from "react";

export interface MfaCodeInputProps {
  value:
    string;

  onChange:
    (
      value:
        string,
    ) => void;

  onBlur?:
    () => void;

  disabled?:
    boolean;

  hasError?:
    boolean;

  autoFocus?:
    boolean;

  ariaLabel:
    string;
}

export function MfaCodeInput({
  value,

  onChange,

  onBlur,

  disabled =
    false,

  hasError =
    false,

  autoFocus =
    false,

  ariaLabel,
}: MfaCodeInputProps) {
  const inputRef =
    useRef<HTMLInputElement>(
      null,
    );

  const digits =
    Array.from(
      {
        length:
          6,
      },

      (
        _,
        index,
      ) =>
        value[index] ??
        "",
    );

  function handleChange(
    event:
      React.ChangeEvent<HTMLInputElement>,
  ) {
    const numericValue =
      event
        .target
        .value
        .replace(
          /\D/g,
          "",
        )
        .slice(
          0,
          6,
        );

    onChange(
      numericValue,
    );
  }

  return (
    <div
      dir="ltr"
      className="
        group
        relative
        w-full
      "
    >
      {/* Real input */}
     <input
        ref={
          inputRef
        }

        type="text"

        inputMode="numeric"

        pattern="[0-9]*"

        autoComplete="one-time-code"

        maxLength={
          6
        }

        value={
          value
        }

        onChange={
          handleChange
        }

        onBlur={
          onBlur
        }

        autoFocus={
          autoFocus
        }

        disabled={
          disabled
        }

        aria-label={
          ariaLabel
        }

        className="
          absolute
          inset-0
          z-10

          h-full
          w-full

          cursor-text

          opacity-0

          disabled:cursor-not-allowed
        "
      />

      {/* Visual digits */}
      <div
        aria-hidden="true"
        className="
          grid
          grid-cols-6
          gap-2

          sm:gap-3
        "
      >
        {digits.map(
          (
            digit,
            index,
          ) => (
            <div
              key={
                index
              }
              className={`
                flex
                aspect-square
                min-h-12

                items-center
                justify-center

                rounded-input

                border

                bg-surface

                text-xl
                font-semibold
                tabular-nums

                text-fg

                shadow-[0_3px_12px_rgba(17,17,17,0.04)]

                transition

                dark:shadow-[0_3px_12px_rgba(0,0,0,0.18)]

                ${
                  hasError
                    ? `
                        border-danger/70
                      `
                    : `
                        border-border/90

                        group-focus-within:border-brand-primary/60
                        group-focus-within:ring-2
                        group-focus-within:ring-focus-ring/20
                      `
                }
              `}
            >
              {digit}
            </div>
          ),
        )}
      </div>
    </div>
  );
}