import {
  useMemo,
} from "react";

import {
  Controller,
  type Control,
  type FieldError,
  type FieldValues,
  type Path,
} from "react-hook-form";

import {
  countryName,
  countryOptions,
  currencyName,
  currencyOptions,
  timeZoneLabel,
  timeZoneOptions,
  useTranslation,
  withCurrentValue,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
} from "@onsetway/ui";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

/*
 * ==========================================
 * COUNTRY / CURRENCY / TIME ZONE
 * ==========================================
 *
 * Shared by the restaurant profile and the
 * branch form. The API stores ISO codes;
 * people pick names (in their language) from
 * a searchable list — typing "JOD", "Jordan"
 * or "الأردن" all work.
 */
export function LocaleFields<TValues extends FieldValues>({
  control,
  idPrefix,
  names,
  errors,
}: {
  control: Control<TValues>;
  idPrefix: string;
  names: {
    country: Path<TValues>;
    currency: Path<TValues>;
    timezone: Path<TValues>;
  };
  errors: {
    country?: FieldError;
    currency?: FieldError;
    timezone?: FieldError;
  };
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const lists =
    useMemo(
      () => ({
        countries:
          countryOptions(locale),
        currencies:
          currencyOptions(locale),
        timeZones:
          timeZoneOptions(),
      }),
      [locale],
    );

  const fields = [
    {
      key: "country",
      name: names.country,
      label: t("fields.country"),
      placeholder: t("form.countryPlaceholder"),
      options: (value: string) =>
        withCurrentValue(lists.countries, value, (code) =>
          countryName(code, locale),
        ),
      error: errors.country,
    },
    {
      key: "currency",
      name: names.currency,
      label: t("fields.currency"),
      placeholder: t("form.currencyPlaceholder"),
      options: (value: string) =>
        withCurrentValue(lists.currencies, value, (code) =>
          `${currencyName(code, locale)} (${code})`,
        ),
      error: errors.currency,
    },
    {
      key: "timezone",
      name: names.timezone,
      label: t("fields.timezone"),
      placeholder: t("form.timezonePlaceholder"),
      options: (value: string) =>
        withCurrentValue(lists.timeZones, value, timeZoneLabel),
      error: errors.timezone,
    },
  ] as const;

  return (
    <div className="grid gap-5">
      {fields.map(
        (field) => (
          <Controller
            key={field.key}
            control={control}
            name={field.name}
            render={({ field: input }) => (
              <FormField
                id={`${idPrefix}-${field.key}`}
                label={field.label}
                required
                error={fieldErrorText(
                  field.error,
                  t,
                )}
              >
                <Combobox
                  options={field.options(
                    input.value as string,
                  )}
                  value={
                    input.value as string
                  }
                  onValueChange={
                    input.onChange
                  }
                  onBlur={
                    input.onBlur
                  }
                  placeholder={
                    field.placeholder
                  }
                  emptyLabel={t(
                    "form.noMatches",
                  )}
                />
              </FormField>
            )}
          />
        ),
      )}
    </div>
  );
}
