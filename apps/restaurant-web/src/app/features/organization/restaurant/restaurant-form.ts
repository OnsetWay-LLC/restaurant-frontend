import {
  z,
} from "zod";

import type {
  RestaurantProfile,
  UpdateRestaurantRequestDto,
} from "./restaurant.types";

import {
  phoneSchema,
} from "../../../lib/phone";

/*
 * ==========================================
 * RESTAURANT FORM (PATCH)
 * ==========================================
 *
 * Limits from §5. Messages are keys in
 * restaurant/organization.
 */
const optionalText = (max: number) =>
  z.string().trim().max(max, "form.errors.tooLong");

export const restaurantFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "form.errors.nameRequired")
    .max(150, "form.errors.tooLong"),
  legalName: optionalText(200),
  email: z
    .string()
    .trim()
    .max(255, "form.errors.tooLong")
    .refine(
      (value) => !value || z.string().email().safeParse(value).success,
      "form.errors.emailInvalid",
    ),
  /*
   * After-test §B: +<country code><number>.
   */
  phone: phoneSchema(30),
  commercialRegistrationNumber: optionalText(100),
  taxNumber: optionalText(100),
  countryCode: z.string().length(2, "form.errors.countryRequired"),
  currencyCode: z.string().length(3, "form.errors.currencyRequired"),
  timezone: z
    .string()
    .min(1, "form.errors.timezoneRequired")
    .max(100, "form.errors.tooLong"),
});

export type RestaurantFormValues = z.infer<typeof restaurantFormSchema>;

export function restaurantFormValues(profile: RestaurantProfile): RestaurantFormValues {
  return {
    name: profile.name,
    legalName: profile.legalName ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    commercialRegistrationNumber: profile.commercialRegistrationNumber ?? "",
    taxNumber: profile.taxNumber ?? "",
    countryCode: profile.countryCode,
    currencyCode: profile.currencyCode,
    timezone: profile.timezone,
  };
}

const FIELD_TO_DTO = {
  name: "name",
  legalName: "legal_name",
  email: "email",
  phone: "phone",
  commercialRegistrationNumber: "commercial_registration_number",
  taxNumber: "tax_number",
  countryCode: "country_code",
  currencyCode: "currency_code",
  timezone: "timezone",
} as const satisfies Record<keyof RestaurantFormValues, keyof UpdateRestaurantRequestDto>;

/*
 * Only what changed (the contract rejects
 * an empty body: RESTAURANT_UPDATE_EMPTY).
 * An optional field the user empties is sent
 * as null ("remove it").
 */
export function buildRestaurantPatch(
  profile: RestaurantProfile,
  values: RestaurantFormValues,
): UpdateRestaurantRequestDto {
  const before = restaurantFormValues(profile);
  const patch: Record<string, string | null> = {};

  for (const field of Object.keys(FIELD_TO_DTO) as (keyof RestaurantFormValues)[]) {
    const next = values[field].trim();

    if (next !== before[field].trim()) {
      patch[FIELD_TO_DTO[field]] = next === "" ? null : next;
    }
  }

  return patch as UpdateRestaurantRequestDto;
}

/*
 * Changing these affects prices, reports and
 * times shown everywhere: the form warns.
 */
export function changesLocalization(
  profile: RestaurantProfile,
  values: Pick<RestaurantFormValues, "currencyCode" | "timezone">,
): { currency: boolean; timezone: boolean } {
  return {
    currency: values.currencyCode !== profile.currencyCode,
    timezone: values.timezone !== profile.timezone,
  };
}
