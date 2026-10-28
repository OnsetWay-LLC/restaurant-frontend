import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  cn,
} from "../../lib/cn";

import {
  Combobox,
  type ComboboxOption,
} from "../combobox";

import {
  inputVariants,
} from "../input/input.variants";

import {
  CALLING_CODES,
  normalizePhone,
  splitPhone,
} from "./phone";

export interface PhoneInputProps {
  /*
   * What is saved: "+962791234567", "" when
   * empty — or an old number as it was saved
   * ("0790000000") until it is edited.
   */
  value: string;

  onChange: (value: string) => void;

  /*
   * ISO country used when the number has no
   * "+code" yet (the restaurant's country).
   */
  defaultCountry?: string;

  /*
   * ISO code → name in the reader's language.
   */
  countryName: (code: string) => string;

  countryAriaLabel: string;

  countryEmptyLabel: string;

  id?: string;

  placeholder?: string;

  isInvalid?: boolean;

  disabled?: boolean;

  onBlur?: () => void;

  "aria-describedby"?: string;

  className?: string;
}

/*
 * Country code + number, always left-to-right:
 *
 *   [ +962 ▾ ][ 79 123 4567            ]
 *
 * Typing "0791234567", "00962…" or pasting
 * "+962 79-123-4567" all give +962791234567.
 */
export function PhoneInput({
  value,
  onChange,
  defaultCountry = "JO",
  countryName,
  countryAriaLabel,
  countryEmptyLabel,
  id,
  placeholder,
  isInvalid = false,
  disabled = false,
  onBlur,
  "aria-describedby": describedBy,
  className,
}: PhoneInputProps) {
  const fallbackCountry =
    CALLING_CODES[defaultCountry.toUpperCase()]
      ? defaultCountry.toUpperCase()
      : "JO";

  const [
    country,
    setCountry,
  ] = useState(
    () =>
      splitPhone(value).country ??
      fallbackCountry,
  );

  const [
    text,
    setText,
  ] = useState(
    () => {
      const parts = splitPhone(value);

      return parts.country ? parts.national : value;
    },
  );

  /*
   * A new value from outside (reset, another
   * record): show it.
   */
  useEffect(() => {
    if (normalizePhone(text, country) === value) {
      return;
    }

    const parts = splitPhone(value);

    if (parts.country) {
      setCountry(parts.country);
      setText(parts.national);
    } else {
      setText(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const options =
    useMemo<ComboboxOption[]>(
      () =>
        Object.keys(CALLING_CODES)
          .map((code) => ({
            value: code,
            label: `+${CALLING_CODES[code]}`,
            description: countryName(code),
            keywords: [code, countryName(code)],
          }))
          .sort((a, b) =>
            (a.description ?? "").localeCompare(b.description ?? ""),
          ),
      [countryName],
    );

  function emit(nextText: string, nextCountry: string) {
    onChange(normalizePhone(nextText, nextCountry));
  }

  function onTextChange(raw: string) {
    /*
     * A full international number typed or
     * pasted: move its code to the picker.
     */
    const trimmed = raw.trim();

    if (trimmed.startsWith("+") || trimmed.startsWith("00")) {
      const normalized = normalizePhone(trimmed, country);
      const parts = splitPhone(normalized);

      if (parts.country && parts.national.length > 0) {
        setCountry(parts.country);
        setText(parts.national);
        onChange(normalized);
        return;
      }
    }

    setText(raw);
    emit(raw, country);
  }

  return (
    <div
      dir="ltr"
      className={cn(
        "flex items-stretch gap-1.5",
        className,
      )}
    >
      <Combobox
        options={options}
        value={country}
        onValueChange={(next) => {
          if (!next) {
            return;
          }

          setCountry(next);

          if (text.trim()) {
            emit(text, next);
          }
        }}
        aria-label={countryAriaLabel}
        emptyLabel={countryEmptyLabel}
        disabled={disabled}
        isInvalid={isInvalid}
        className="w-28 shrink-0"
        listClassName="right-auto w-72"
      />

      <input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        dir="ltr"
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy}
        onChange={(event) => onTextChange(event.target.value)}
        onBlur={onBlur}
        className={cn(
          inputVariants({
            invalid: isInvalid,
          }),
          "min-w-0 flex-1 tabular-nums",
        )}
      />
    </div>
  );
}
