import {
  useEffect,
} from "react";

import {
  TriangleAlert,
} from "lucide-react";

import {
  useWatch,
} from "react-hook-form";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  LocaleFields,
} from "../../components/LocaleFields";

import {
  buildRestaurantPatch,
  changesLocalization,
  restaurantFormSchema,
  restaurantFormValues,
  type RestaurantFormValues,
} from "../restaurant-form";

import {
  useUpdateRestaurantProfile,
} from "../restaurant.queries";

import type {
  RestaurantProfile,
} from "../restaurant.types";

import {
  Controller,
} from "react-hook-form";

import {
  PhoneField,
} from "../../../../lib/phone-field";

type TextField = Exclude<
  keyof RestaurantFormValues,
  "countryCode" | "currencyCode" | "timezone"
>;

const TEXT_FIELDS: {
  name: TextField;
  max: number;
  ltr?: boolean;
  type?: string;
  required?: boolean;
}[] = [
  { name: "name", max: 150, required: true },
  { name: "legalName", max: 200 },
  { name: "email", max: 255, ltr: true, type: "email" },
  { name: "phone", max: 30, ltr: true, type: "tel" },
  { name: "commercialRegistrationNumber", max: 100, ltr: true },
  { name: "taxNumber", max: 100, ltr: true },
];

/*
 * ==========================================
 * EDIT RESTAURANT PROFILE
 * ==========================================
 *
 * PATCH /organization/restaurant
 * (org.restaurant.update, tenant scope)
 *
 * - sends only what changed; Save is off
 *   until something changes (the server
 *   rejects {} with RESTAURANT_UPDATE_EMPTY)
 * - clearing an optional field sends null
 * - changing the currency or time zone shows
 *   a warning before saving: prices, reports
 *   and times depend on them
 */
export function EditRestaurantSheet({
  open,
  onOpenChange,
  restaurant,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restaurant: RestaurantProfile;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const update =
    useUpdateRestaurantProfile();

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<RestaurantFormValues>({
      schema:
        restaurantFormSchema,
      defaultValues:
        restaurantFormValues(
          restaurant,
        ),
      fieldCodes: {
        INVALID_PHONE:
          "phone",
        // ACC-FX §4: fixed after the first posted entry
        BASE_CURRENCY_LOCKED:
          "currencyCode",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  useEffect(() => {
    if (open) {
      form.reset(
        restaurantFormValues(
          restaurant,
        ),
      );
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const watched =
    useWatch({
      control:
        form.control,
    }) as RestaurantFormValues;

  const changed =
    Object.keys(
      buildRestaurantPatch(
        restaurant,
        {
          ...restaurantFormValues(
            restaurant,
          ),
          ...watched,
        },
      ),
    ).length > 0;

  const localization =
    changesLocalization(
      restaurant,
      {
        currencyCode:
          watched.currencyCode ??
          restaurant.currencyCode,
        timezone:
          watched.timezone ??
          restaurant.timezone,
      },
    );

  const onSubmit =
    submit(
      async (values) => {
        const patch =
          buildRestaurantPatch(
            restaurant,
            values,
          );

        if (
          Object.keys(patch)
            .length === 0
        ) {
          onOpenChange(false);
          return;
        }

        await update.mutateAsync(
          patch,
        );

        toast.success(
          t("restaurant.saved"),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("restaurant.editTitle")}
      description={t(
        "restaurant.editDescription",
      )}
      submitLabel={t("form.save")}
      submitDisabled={!changed}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <fieldset className="space-y-5">
        <legend className="mb-3 type-body-sm font-semibold text-fg">
          {t(
            "restaurant.sections.general",
          )}
        </legend>

        {TEXT_FIELDS.map(
          (field) => (
            <FormField
              key={field.name}
              id={`restaurant-${field.name}`}
              label={
                field.required
                  ? t(
                      `fields.${field.name}`,
                    )
                  : `${t(
                      `fields.${field.name}`,
                    )} (${t(
                      "form.optional",
                    )})`
              }
              required={
                field.required
              }
              error={fieldErrorText(
                errors[field.name],
                t,
              )}
            >
              {field.name === "phone" ? (
                <Controller
                  control={form.control}
                  name="phone"
                  render={({ field: phone }) => (
                    <PhoneField
                      id="restaurant-phone"
                      value={phone.value}
                      onChange={phone.onChange}
                      onBlur={phone.onBlur}
                      isInvalid={Boolean(
                        errors.phone,
                      )}
                    />
                  )}
                />
              ) : (
              <Input
                type={
                  field.type ??
                  "text"
                }
                dir={
                  field.ltr
                    ? "ltr"
                    : undefined
                }
                autoComplete="off"
                maxLength={
                  field.max
                }
                {...form.register(
                  field.name,
                )}
              />
              )}
            </FormField>
          ),
        )}
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-3 type-body-sm font-semibold text-fg">
          {t(
            "restaurant.sections.localization",
          )}
        </legend>

        <LocaleFields
          control={
            form.control
          }
          idPrefix="restaurant"
          names={{
            country:
              "countryCode",
            currency:
              "currencyCode",
            timezone:
              "timezone",
          }}
          errors={{
            country:
              errors.countryCode,
            currency:
              errors.currencyCode,
            timezone:
              errors.timezone,
          }}
        />

        {(localization.currency ||
          localization.timezone) && (
          <InfoBanner
            tone="warning"
            icon={
              <TriangleAlert />
            }
            title={t(
              "restaurant.localizationWarning.title",
            )}
            description={
              <ul className="list-disc space-y-1 ps-4">
                {localization.currency && (
                  <li>
                    {t(
                      "restaurant.localizationWarning.currency",
                    )}
                  </li>
                )}
                {localization.timezone && (
                  <li>
                    {t(
                      "restaurant.localizationWarning.timezone",
                    )}
                  </li>
                )}
              </ul>
            }
          />
        )}
      </fieldset>
    </FormSheet>
  );
}
